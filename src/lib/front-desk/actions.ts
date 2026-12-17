// ============================================================
// STAYHUB FRONT DESK & STAY LIFECYCLE SERVER ACTIONS (Phase 8)
// ============================================================

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hasFrontDeskPermission, FrontDeskPermission } from "./permissions";
import { CheckInInput, CheckOutInput, NoShowInput } from "./types";
import {
  normalizeGuestIdNumber,
  validateOccupantsForCheckIn,
  type StayOccupantDraft,
} from "./guest-ids";
import { syncAiosellInventoryNonBlocking } from "@/lib/integrations/aiosell/sync";
import { addDaysIST, getTodayIST } from "@/lib/utils/ist-date";
import {
  fetchEffectiveRatesForDate,
  getLocalTodayDateStr,
  resolveNightlyRateForDate,
} from "@/lib/rooms/pricing";
import {
  applyCheckInInventoryKitsForStay,
  moveStayReturnablesToLaundryOnCheckout,
} from "@/lib/inventory/checkin-sync";

interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

interface SessionAuthResult {
  userId: string;
  profileId: string;
  roleCode: string;
}

/**
 * Internal helper to authenticate and verify user membership and role in the property
 */
async function authenticateFrontDeskSession(
  propertyId: string,
  requiredPermission?: FrontDeskPermission
): Promise<{ auth?: SessionAuthResult; error?: string }> {
  if (!propertyId) {
    return { error: "Property context is required." };
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Authentication required to perform front desk operations." };
  }

  // Verify membership and get role code
  const { data: membership, error: memberError } = await supabase
    .from("property_memberships")
    .select(`
      id,
      status,
      roles:role_id (
        code
      )
    `)
    .eq("user_id", user.id)
    .eq("property_id", propertyId)
    .eq("status", "active")
    .maybeSingle();

  if (memberError || !membership) {
    return { error: "Access denied. You do not have an active membership for this property." };
  }

  const roleObj = membership.roles as unknown as { code?: string } | null;
  const roleCode = roleObj?.code || "RECEPTIONIST";

  if (requiredPermission && !hasFrontDeskPermission([roleCode], requiredPermission)) {
    return {
      error: `Access denied. Your role (${roleCode}) lacks the ${requiredPermission} permission.`,
    };
  }

  // Resolve profile ID
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
    .maybeSingle();

  return {
    auth: {
      userId: user.id,
      profileId: profile?.id || user.id,
      roleCode
    }
  };
}

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

async function syncStayOccupants(
  supabase: ServerSupabase,
  params: {
    propertyId: string;
    stayId: string;
    primaryGuestId: string;
    occupants: StayOccupantDraft[];
    userId: string;
  }
) {
  const { propertyId, stayId, primaryGuestId, occupants, userId } = params;
  const nowIso = new Date().toISOString();

  await supabase.from("stay_guests").delete().eq("stay_id", stayId).eq("property_id", propertyId);

  const rowsToInsert = occupants.map((occ, idx) => {
    const isPrimary = occ.guestRole === "PRIMARY" || idx === 0;
    const normalizedNum = normalizeGuestIdNumber(occ.idDocumentType, occ.idDocumentNumber);
    return {
      property_id: propertyId,
      stay_id: stayId,
      guest_id: isPrimary ? primaryGuestId : occ.guestId || null,
      full_name: occ.fullName.trim(),
      guest_role: isPrimary ? "PRIMARY" : occ.guestRole || "COMPANION",
      phone: occ.phone?.trim() || null,
      id_document_type: normalizedNum ? occ.idDocumentType || "AADHAAR" : occ.idDocumentType || null,
      id_document_number: normalizedNum || null,
      verified_at: normalizedNum ? nowIso : null,
      created_by: userId,
      updated_by: userId,
    };
  });

  if (rowsToInsert.length > 0) {
    const { error: insertErr } = await supabase.from("stay_guests").insert(rowsToInsert);
    if (insertErr) {
      throw new Error(`Failed to save stay guest IDs: ${insertErr.message}`);
    }
  }

  const primaryEntry = rowsToInsert.find((r) => r.guest_role === "PRIMARY");
  if (primaryEntry?.id_document_number && primaryGuestId) {
    await supabase
      .from("guests")
      .update({
        id_document_type: primaryEntry.id_document_type || "AADHAAR",
        id_document_number: primaryEntry.id_document_number,
        updated_at: nowIso,
        updated_by: userId,
      })
      .eq("id", primaryGuestId)
      .eq("property_id", propertyId);
  }
}

/**
 * Check In a guest into an assigned room
 */
export async function checkInStayAction(
  input: CheckInInput
): Promise<
  ActionResponse<{
    stayId: string;
    inventoryIssued?: string[];
    inventoryShortages?: string[];
  }>
> {
  const authRes = await authenticateFrontDeskSession(input.propertyId, "CHECK_IN");
  if (authRes.error) {
    return { success: false, error: authRes.error };
  }

  const supabase = await createClient();

  try {
    let normalizedOccupants: StayOccupantDraft[] | null = null;

    if (Array.isArray(input.occupants) && input.occupants.length > 0) {
      const validation = validateOccupantsForCheckIn(input.occupants, {
        requireMinimumOneId: true,
      });
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }
      normalizedOccupants = validation.normalizedOccupants;
    } else {
      // Require saved ID on primary guest if caller omitted occupants payload
      const { data: resRoom } = await supabase
        .from("reservation_rooms")
        .select("reservation:reservations(primary_guest_id, primary_guest:guests(id, first_name, last_name, id_document_type, id_document_number))")
        .eq("id", input.reservationRoomId)
        .eq("property_id", input.propertyId)
        .maybeSingle();

      const reservation = resRoom?.reservation as unknown as {
        primary_guest_id?: string;
        primary_guest?: {
          id: string;
          first_name: string;
          last_name: string;
          id_document_type?: string | null;
          id_document_number?: string | null;
        } | null;
      } | null;

      const pg = reservation?.primary_guest;
      if (!pg?.id_document_number?.trim()) {
        return {
          success: false,
          error: "Minimum one guest Aadhaar or Gov ID is required before completing check-in.",
        };
      }
      normalizedOccupants = [
        {
          guestId: pg.id,
          fullName: `${pg.first_name || ""} ${pg.last_name || ""}`.trim() || "Primary Guest",
          guestRole: "PRIMARY",
          idDocumentType: (pg.id_document_type as StayOccupantDraft["idDocumentType"]) || "AADHAAR",
          idDocumentNumber: pg.id_document_number,
        },
      ];
    }

    const { data, error } = await supabase.rpc("check_in_reservation_room", {
      p_reservation_room_id: input.reservationRoomId,
      p_room_id: input.roomId,
      p_property_id: input.propertyId,
      p_adults: input.adults || null,
      p_children: input.children || null,
      p_notes: input.notes || null,
      p_is_early: input.isEarly || false,
      p_performed_by: authRes.auth?.userId || null,
    });

    if (error) {
      console.error("check_in_reservation_room RPC error:", error);
      return { success: false, error: error.message };
    }

    const stayRecord = data as { id?: string; guest_id?: string } | null;

    if (stayRecord?.id && normalizedOccupants && normalizedOccupants.length > 0) {
      await syncStayOccupants(supabase, {
        propertyId: input.propertyId,
        stayId: stayRecord.id,
        primaryGuestId: stayRecord.guest_id || "",
        occupants: normalizedOccupants,
        userId: authRes.auth!.userId,
      });
    }

    const invResult = stayRecord?.id
      ? await applyCheckInInventoryKitsForStay(supabase, {
        propertyId: input.propertyId,
        stayId: stayRecord.id,
        roomId: input.roomId,
        guestId: stayRecord.guest_id || null,
        adults: input.adults,
        children: input.children,
        performedBy: authRes.auth?.userId || null,
      })
      : { issuedSummary: [], shortageWarnings: [] };

    revalidatePath("/front-desk");
    revalidatePath("/bookings");
    revalidatePath("/dashboard");
    revalidatePath("/rooms");
    revalidatePath("/inventory");
    revalidatePath("/guests");

    return {
      success: true,
      data: {
        stayId: stayRecord?.id || "",
        inventoryIssued: invResult.issuedSummary,
        inventoryShortages: invResult.shortageWarnings,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to process check-in";
    return { success: false, error: msg };
  }
}

/**
 * Check Out a stay, transitioning room to DIRTY
 */
export async function checkOutStayAction(
  input: CheckOutInput
): Promise<
  ActionResponse<{
    stayId: string;
    movedToLaundryCount?: number;
    movedToLaundrySummary?: string[];
  }>
> {
  const authRes = await authenticateFrontDeskSession(input.propertyId, "CHECK_OUT");
  if (authRes.error) {
    return { success: false, error: authRes.error };
  }

  const supabase = await createClient();

  try {
    const { data, error } = await supabase.rpc("check_out_stay", {
      p_stay_id: input.stayId,
      p_property_id: input.propertyId,
      p_allow_unpaid_override: input.allowUnpaidOverride || false,
      p_performed_by: authRes.auth?.userId || null,
    });

    if (error) {
      console.error("check_out_stay RPC error:", error);
      return { success: false, error: error.message };
    }

    const stayRecord = data as { id?: string } | null;
    const resolvedStayId = stayRecord?.id || input.stayId;

    const laundryResult = await moveStayReturnablesToLaundryOnCheckout(supabase, {
      propertyId: input.propertyId,
      stayId: resolvedStayId,
      performedBy: authRes.auth?.userId || null,
    });

    revalidatePath("/front-desk");
    revalidatePath("/bookings");
    revalidatePath("/dashboard");
    revalidatePath("/rooms");
    revalidatePath("/inventory");
    revalidatePath("/reports/inventory");

    const today = getTodayIST();
    const nextWeek = addDaysIST(7, today);
    void syncAiosellInventoryNonBlocking(input.propertyId, today, nextWeek);

    return {
      success: true,
      data: {
        stayId: resolvedStayId,
        movedToLaundryCount: laundryResult.movedToLaundryCount,
        movedToLaundrySummary: laundryResult.movedSummary,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to process check-out";
    return { success: false, error: msg };
  }
}

/**
 * Mark a reservation as NO_SHOW and release room inventory
 */
export async function markNoShowAction(
  input: NoShowInput
): Promise<ActionResponse> {
  const authRes = await authenticateFrontDeskSession(input.propertyId, "NO_SHOW");
  if (authRes.error || !authRes.auth) {
    return { success: false, error: authRes.error || "Unauthorized" };
  }

  const settlement = input.advanceSettlement;
  const wantsRefund =
    Boolean(settlement) &&
    (settlement?.action === "REFUND_FULL" ||
      settlement?.action === "PARTIAL_REFUND" ||
      (settlement?.refundAmount ?? 0) > 0);

  if (
    wantsRefund &&
    !["SUPER_ADMIN", "HOTEL_OWNER", "GENERAL_MANAGER"].includes(authRes.auth.roleCode)
  ) {
    return {
      success: false,
      error: "Permission denied. Only Manager, Hotel Owner, or Super Admin can approve or issue advance refunds.",
    };
  }

  const supabase = await createClient();

  try {
    const { error } = await supabase.rpc("mark_reservation_no_show", {
      p_reservation_id: input.reservationId,
      p_property_id: input.propertyId,
      p_reason: input.reason || null,
    });

    if (error) {
      console.error("mark_reservation_no_show RPC error:", error);
      return { success: false, error: error.message };
    }

    if (settlement && settlement.action !== "KEEP_HELD") {
      const { error: settleErr } = await supabase.rpc("settle_reservation_advance", {
        p_property_id: input.propertyId,
        p_reservation_id: input.reservationId,
        p_settlement_action: settlement.action,
        p_refund_amount: Number(settlement.refundAmount ?? 0),
        p_refund_method: settlement.refundMethod || "CASH",
        p_reason: settlement.reason?.trim() || input.reason?.trim() || "Marked No-Show at Front Desk",
      });

      if (settleErr) {
        revalidatePath("/front-desk");
        revalidatePath("/bookings");
        revalidatePath(`/bookings/${input.reservationId}`);
        return {
          success: false,
          error: `Reservation marked No-Show and room released, but advance settlement failed: ${settleErr.message}`,
        };
      }
    }

    revalidatePath("/front-desk");
    revalidatePath("/bookings");
    revalidatePath(`/bookings/${input.reservationId}`);
    revalidatePath("/dashboard");
    revalidatePath("/rooms");
    revalidatePath("/inventory");
    revalidatePath("/billing");
    revalidatePath("/billing/payments");
    revalidatePath("/reports/revenue");

    const { data: resDates } = await supabase
      .from("reservations")
      .select("check_in_date, check_out_date")
      .eq("id", input.reservationId)
      .maybeSingle();

    if (resDates?.check_in_date && resDates?.check_out_date) {
      void syncAiosellInventoryNonBlocking(
        input.propertyId,
        resDates.check_in_date,
        resDates.check_out_date
      );
    }

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to record no-show";
    return { success: false, error: msg };
  }
}

/**
 * Reassign an in-house stay to another physical room
 */
export async function reassignStayRoomAction(
  stayId: string,
  propertyId: string,
  newRoomId: string
): Promise<ActionResponse> {
  const authRes = await authenticateFrontDeskSession(propertyId, "ROOM_REASSIGN");
  if (authRes.error) {
    return { success: false, error: authRes.error };
  }

  const supabase = await createClient();

  try {
    // 1. Fetch current stay
    const { data: stay, error: stayErr } = await supabase
      .from("stays")
      .select("id, room_id, reservation_room_id, status")
      .eq("id", stayId)
      .eq("property_id", propertyId)
      .single();

    if (stayErr || !stay) {
      return { success: false, error: "Stay not found." };
    }

    if (stay.status !== "CHECKED_IN") {
      return { success: false, error: "Can only reassign rooms for active checked-in stays." };
    }

    if (stay.room_id === newRoomId) {
      return { success: true }; // already in this room
    }

    // 2. Validate new room
    const { data: newRoom, error: roomErr } = await supabase
      .from("rooms")
      .select("id, room_number, status, is_active")
      .eq("id", newRoomId)
      .eq("property_id", propertyId)
      .single();

    if (roomErr || !newRoom) {
      return { success: false, error: "Selected room does not exist in this property." };
    }

    if (!newRoom.is_active || newRoom.status === "OCCUPIED" || newRoom.status === "OUT_OF_ORDER" || newRoom.status === "OUT_OF_SERVICE") {
      return { success: false, error: `Room ${newRoom.room_number} is currently ${newRoom.status} and cannot be assigned.` };
    }

    const oldRoomId = stay.room_id;

    // 3. Atomically perform reassignment
    // Update old room to DIRTY (needs cleaning after guest left)
    await supabase.from("rooms").update({ status: "DIRTY", housekeeping_status: "DIRTY" }).eq("id", oldRoomId);

    // Update stay room_id
    const { error: updateStayErr } = await supabase
      .from("stays")
      .update({ room_id: newRoomId, updated_at: new Date().toISOString() })
      .eq("id", stayId);

    if (updateStayErr) {
      // Revert old room status
      await supabase.from("rooms").update({ status: "OCCUPIED" }).eq("id", oldRoomId);
      return { success: false, error: `Failed to update stay: ${updateStayErr.message}` };
    }

    // Update reservation_rooms if applicable
    if (stay.reservation_room_id) {
      await supabase.from("reservation_rooms").update({ room_id: newRoomId }).eq("id", stay.reservation_room_id);
    }

    // Update new room to OCCUPIED
    await supabase.from("rooms").update({ status: "OCCUPIED" }).eq("id", newRoomId);

    revalidatePath("/front-desk");
    revalidatePath("/bookings");
    revalidatePath("/rooms");

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to reassign room";
    return { success: false, error: msg };
  }
}

export interface DirectRoomAssignmentInput {
  propertyId: string;
  roomId: string;
  guestId?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
  idDocumentType?: string | null;
  idDocumentNumber?: string | null;
  checkInDate?: string;
  checkOutDate?: string;
  ratePerNight?: number;
  adults?: number;
  children?: number;
  notes?: string | null;
  occupants?: StayOccupantDraft[];
}

/**
 * Direct Room Assignment & Check-In for Existing or New Guest
 */
export async function assignRoomAndCheckInGuestAction(
  input: DirectRoomAssignmentInput
): Promise<ActionResponse<{
  stay_id: string;
  guest_id: string;
  guest_name: string;
  room_id: string;
  room_number: string;
  confirmation_number: string;
  folio_id: string;
  folio_number: string;
  check_in_date: string;
  check_out_date: string;
  rate_per_night: number;
  total_amount: number;
}>> {
  const authRes = await authenticateFrontDeskSession(input.propertyId, "CHECK_IN");
  if (authRes.error) {
    return { success: false, error: authRes.error };
  }

  const supabase = await createClient();

  try {
    let normalizedOccupants: StayOccupantDraft[] = [];
    if (Array.isArray(input.occupants) && input.occupants.length > 0) {
      const validation = validateOccupantsForCheckIn(input.occupants, {
        requireMinimumOneId: true,
      });
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }
      normalizedOccupants = validation.normalizedOccupants;
    } else {
      let existingIdNum = normalizeGuestIdNumber(input.idDocumentType, input.idDocumentNumber || "");
      let existingIdType = input.idDocumentType || "AADHAAR";
      let resolvedName = `${input.firstName || ""} ${input.lastName || ""}`.trim();

      if (!existingIdNum && input.guestId) {
        const { data: gRow } = await supabase
          .from("guests")
          .select("first_name, last_name, id_document_type, id_document_number")
          .eq("id", input.guestId)
          .eq("property_id", input.propertyId)
          .maybeSingle();
        if (gRow) {
          resolvedName = resolvedName || `${gRow.first_name} ${gRow.last_name || ""}`.trim();
          existingIdType = gRow.id_document_type || "AADHAAR";
          existingIdNum = gRow.id_document_number || "";
        }
      }

      const fallbackValidation = validateOccupantsForCheckIn(
        [
          {
            guestId: input.guestId || undefined,
            fullName: resolvedName || "Primary Guest",
            guestRole: "PRIMARY",
            phone: input.phone || undefined,
            idDocumentType: existingIdType as StayOccupantDraft["idDocumentType"],
            idDocumentNumber: existingIdNum,
          },
        ],
        { requireMinimumOneId: true }
      );
      if (!fallbackValidation.valid) {
        return { success: false, error: fallbackValidation.error };
      }
      normalizedOccupants = fallbackValidation.normalizedOccupants;
    }

    const primaryOcc =
      normalizedOccupants.find((o) => o.guestRole === "PRIMARY") || normalizedOccupants[0];
    const primaryIdType = primaryOcc?.idDocumentNumber ? primaryOcc.idDocumentType : input.idDocumentType || null;
    const primaryIdNumber = primaryOcc?.idDocumentNumber || normalizeGuestIdNumber(input.idDocumentType, input.idDocumentNumber || "") || null;

    const { data, error } = await supabase.rpc("assign_room_and_check_in_guest", {
      p_property_id: input.propertyId,
      p_room_id: input.roomId,
      p_guest_id: input.guestId || null,
      p_first_name: input.firstName || null,
      p_last_name: input.lastName || null,
      p_phone: input.phone || null,
      p_email: input.email || null,
      p_id_document_type: primaryIdType,
      p_id_document_number: primaryIdNumber,
      p_check_in_date: input.checkInDate || getTodayIST(),
      p_check_out_date: input.checkOutDate || undefined,
      p_rate_per_night: input.ratePerNight || 0,
      p_adults: input.adults || 1,
      p_children: input.children || 0,
      p_notes: input.notes || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data?.success) {
      return { success: false, error: data?.message || "Failed to assign room and check in guest." };
    }

    if (data.stay_id && normalizedOccupants.length > 0) {
      await syncStayOccupants(supabase, {
        propertyId: input.propertyId,
        stayId: data.stay_id,
        primaryGuestId: data.guest_id,
        occupants: normalizedOccupants,
        userId: authRes.auth!.userId,
      });
    }

    const invResult = data.stay_id
      ? await applyCheckInInventoryKitsForStay(supabase, {
        propertyId: input.propertyId,
        stayId: data.stay_id,
        roomId: input.roomId,
        guestId: data.guest_id || null,
        adults: input.adults || 1,
        children: input.children || 0,
        performedBy: authRes.auth?.userId || null,
      })
      : { issuedSummary: [], shortageWarnings: [] };

    directAssignmentOptionsCache.delete(input.propertyId);

    revalidatePath("/front-desk");
    revalidatePath("/dashboard");
    revalidatePath("/bookings");
    revalidatePath("/rooms");
    revalidatePath("/guests");
    revalidatePath("/inventory");
    revalidatePath("/billing/folios");

    if (data.check_in_date && data.check_out_date) {
      void syncAiosellInventoryNonBlocking(
        input.propertyId,
        data.check_in_date,
        data.check_out_date
      );
    }

    return {
      success: true,
      data: {
        ...data,
        inventory_issued: invResult.issuedSummary,
        inventory_shortages: invResult.shortageWarnings,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to assign room and check in guest";
    return { success: false, error: msg };
  }
}

export async function updateStayOccupantsAction(params: {
  propertyId: string;
  stayId: string;
  occupants: StayOccupantDraft[];
}): Promise<ActionResponse<{ verifiedCount: number; occupantCount: number }>> {
  const authRes = await authenticateFrontDeskSession(params.propertyId, "CHECK_IN");
  if (authRes.error) {
    return { success: false, error: authRes.error };
  }

  const supabase = await createClient();

  try {
    const { data: stay, error: stayErr } = await supabase
      .from("stays")
      .select("id, guest_id, status")
      .eq("id", params.stayId)
      .eq("property_id", params.propertyId)
      .maybeSingle();

    if (stayErr || !stay) {
      return { success: false, error: "Stay record not found." };
    }

    const validation = validateOccupantsForCheckIn(params.occupants, {
      requireMinimumOneId: stay.status === "CHECKED_IN",
    });

    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    await syncStayOccupants(supabase, {
      propertyId: params.propertyId,
      stayId: params.stayId,
      primaryGuestId: stay.guest_id,
      occupants: validation.normalizedOccupants,
      userId: authRes.auth!.userId,
    });

    directAssignmentOptionsCache.delete(params.propertyId);
    revalidatePath(`/front-desk/stays/${params.stayId}`);
    revalidatePath("/front-desk");
    revalidatePath("/guests");

    return {
      success: true,
      data: {
        verifiedCount: validation.verifiedCount,
        occupantCount: validation.normalizedOccupants.length,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to save guest IDs";
    return { success: false, error: msg };
  }
}

export interface DirectAssignmentRoomOption {
  id: string;
  room_number: string;
  room_name?: string | null;
  status: string;
  housekeeping_status: string;
  is_active: boolean;
  is_occupied: boolean;
  active_guest_name?: string | null;
  room_type?: {
    id: string;
    name: string;
    code: string;
    base_rate: number;
    max_occupancy?: number;
  } | null;
}

export interface DirectAssignmentGuestOption {
  id: string;
  first_name: string;
  last_name?: string | null;
  phone?: string | null;
  email?: string | null;
  id_document_type?: string | null;
  id_document_number?: string | null;
}

const directAssignmentOptionsCache = new Map<
  string,
  { data: { rooms: DirectAssignmentRoomOption[]; guests: DirectAssignmentGuestOption[] }; timestamp: number }
>();

/**
 * Fetch available rooms and recent guests for direct room assignment
 */
export async function getDirectAssignmentOptionsAction(
  propertyId: string,
  skipCache = false
): Promise<ActionResponse<{
  rooms: DirectAssignmentRoomOption[];
  guests: DirectAssignmentGuestOption[];
}>> {
  if (!propertyId) {
    return { success: false, error: "Property context is required." };
  }

  const cached = directAssignmentOptionsCache.get(propertyId);
  if (!skipCache && cached && Date.now() - cached.timestamp < 15000) {
    return { success: true, data: cached.data };
  }

  const supabase = await createClient();

  try {
    // Parallelize lean single-purpose indexed queries
    const todayStr = getLocalTodayDateStr();
    const [roomsRes, activeStaysRes, guestsRes, todayOverrides] = await Promise.all([
      supabase
        .from("rooms")
        .select(`
          id,
          room_number,
          room_name,
          status,
          housekeeping_status,
          is_active,
          room_types:room_type_id (
            id,
            name,
            code,
            base_rate,
            max_occupancy
          )
        `)
        .eq("property_id", propertyId)
        .eq("is_active", true)
        .order("room_number", { ascending: true }),

      supabase
        .from("stays")
        .select("room_id, status, guests:guest_id(first_name, last_name)")
        .eq("property_id", propertyId)
        .eq("status", "CHECKED_IN"),

      supabase
        .from("guests")
        .select("id, first_name, last_name, phone, email, id_document_type, id_document_number")
        .eq("property_id", propertyId)
        .order("created_at", { ascending: false })
        .limit(100),

      fetchEffectiveRatesForDate(supabase, propertyId, todayStr),
    ]);

    if (roomsRes.error) {
      console.error("getDirectAssignmentOptionsAction rooms error:", roomsRes.error);
      return { success: false, error: roomsRes.error.message };
    }

    const activeStaysByRoom = new Map<string, string>();
    ((activeStaysRes.data as unknown as Array<{ room_id?: string; guests?: { first_name?: string; last_name?: string } }>) || []).forEach((s) => {
      if (s.room_id) {
        const g = s.guests;
        const name = g ? `${g.first_name || ""} ${g.last_name || ""}`.trim() : "Guest in-house";
        activeStaysByRoom.set(s.room_id, name || "Guest in-house");
      }
    });

    const rooms: DirectAssignmentRoomOption[] = ((roomsRes.data as unknown as Array<{
      id: string;
      room_number: string;
      room_name?: string | null;
      status: string;
      housekeeping_status?: string | null;
      is_active: boolean;
      room_types?: { id: string; name: string; code: string; base_rate: number; max_occupancy?: number } | null;
    }>) || []).map((r) => {
      const activeGuestName = activeStaysByRoom.get(r.id) || null;
      const isOccupied = !!activeGuestName || r.status === "OCCUPIED";
      const rt = r.room_types;
      const resolvedToday = rt
        ? resolveNightlyRateForDate(Number(rt.base_rate) || 0, todayOverrides, rt.id, todayStr, r.id)
        : null;

      return {
        id: r.id,
        room_number: r.room_number,
        room_name: r.room_name,
        status: r.status,
        housekeeping_status: r.housekeeping_status || "CLEAN",
        is_active: r.is_active,
        is_occupied: isOccupied,
        active_guest_name: activeGuestName,
        room_type: rt
          ? {
            id: rt.id,
            name: rt.name,
            code: rt.code,
            base_rate: resolvedToday ? resolvedToday.rate : Number(rt.base_rate) || 0,
            max_occupancy: rt.max_occupancy,
          }
          : null,
      };
    });

    const guests: DirectAssignmentGuestOption[] = ((guestsRes.data as unknown as Array<{
      id: string;
      first_name: string;
      last_name?: string | null;
      phone?: string | null;
      email?: string | null;
      id_document_type?: string | null;
      id_document_number?: string | null;
    }>) || []).map((g) => ({
      id: g.id,
      first_name: g.first_name,
      last_name: g.last_name,
      phone: g.phone,
      email: g.email,
      id_document_type: g.id_document_type,
      id_document_number: g.id_document_number,
    }));

    const resultData = { rooms, guests };
    directAssignmentOptionsCache.set(propertyId, { data: resultData, timestamp: Date.now() });

    return {
      success: true,
      data: resultData,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load assignment options";
    return { success: false, error: msg };
  }
}
