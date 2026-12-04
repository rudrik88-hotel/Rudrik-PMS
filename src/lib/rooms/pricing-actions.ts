"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hasRoomPermission } from "./permissions";
import { enumerateDateRange, type RoomRateOverride } from "./pricing";

export type PricingAdjustMode =
  | "FIXED"
  | "AMOUNT_DELTA"
  | "PERCENT_DELTA";

interface AuthCheckResult {
  userId: string;
  roleCode: string;
}

async function authorizePricingWrite(
  propertyId: string
): Promise<{ auth?: AuthCheckResult; error?: string }> {
  if (!propertyId) {
    return { error: "Property context is required." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Authentication required to update room pricing." };
  }

  const { data: membership } = await supabase
    .from("property_memberships")
    .select("status, roles:role_id(code)")
    .eq("user_id", user.id)
    .eq("property_id", propertyId)
    .in("status", ["active", "ACTIVE"])
    .maybeSingle();

  let roleCode = (membership?.roles as unknown as { code: string } | null)?.code || "";

  if (!roleCode) {
    const { data: globalMemberships } = await supabase
      .from("property_memberships")
      .select("roles:role_id(code)")
      .eq("user_id", user.id)
      .in("status", ["active", "ACTIVE"])
      .limit(10);

    const isOwner = globalMemberships?.some((m) => {
      const r = m.roles as unknown as { code: string } | null;
      return r?.code === "SUPER_ADMIN" || r?.code === "HOTEL_OWNER";
    });
    if (isOwner) {
      roleCode = "HOTEL_OWNER";
    }
  }

  if (!roleCode || !hasRoomPermission(roleCode, "ROOM_TYPE_MANAGE")) {
    return {
      error: "Only Hotel Owners or General Managers can modify room pricing schedules.",
    };
  }

  return { auth: { userId: user.id, roleCode } };
}

function revalidatePricingPaths() {
  revalidatePath("/rooms/pricing");
  revalidatePath("/rooms");
  revalidatePath("/rooms/types");
  revalidatePath("/bookings/new");
  revalidatePath("/front-desk");
}

function computeAdjustedRate(
  baseRate: number,
  mode: PricingAdjustMode,
  value: number
): number {
  let result = baseRate;
  if (mode === "FIXED") {
    result = value;
  } else if (mode === "AMOUNT_DELTA") {
    result = baseRate + value;
  } else if (mode === "PERCENT_DELTA") {
    result = baseRate * (1 + value / 100);
  }
  return Math.max(0, Math.round(result * 100) / 100);
}

/**
 * Apply pricing across a future/current date range (e.g. Dec 10 - Dec 25 configured in Sept),
 * optionally scoped to a room category or specific physical room, and optional weekdays.
 */
export async function upsertRoomRateRangeAction(input: {
  propertyId: string;
  roomTypeId: string;
  roomId?: string | null;
  startDate: string;
  endDate: string;
  mode: PricingAdjustMode;
  value: number;
  daysOfWeek?: number[];
  label?: string;
  notes?: string;
}): Promise<{
  success: boolean;
  updatedCount?: number;
  overrides?: RoomRateOverride[];
  error?: string;
}> {
  const { auth, error: authErr } = await authorizePricingWrite(input.propertyId);
  if (authErr || !auth) {
    return { success: false, error: authErr || "Unauthorized" };
  }

  const dates = enumerateDateRange(input.startDate, input.endDate, input.daysOfWeek);
  if (dates.length === 0) {
    return {
      success: false,
      error: "Please choose a valid date range with at least one matching day (max 366 days per batch).",
    };
  }

  if (!Number.isFinite(input.value)) {
    return { success: false, error: "Please enter a valid price or adjustment amount." };
  }

  if (input.mode === "FIXED" && input.value < 0) {
    return { success: false, error: "Nightly rate cannot be negative." };
  }

  const supabase = await createClient();

  const { data: roomType, error: rtErr } = await supabase
    .from("room_types")
    .select("id, base_rate")
    .eq("id", input.roomTypeId)
    .eq("property_id", input.propertyId)
    .maybeSingle();

  if (rtErr || !roomType) {
    return { success: false, error: "Selected room category was not found for this property." };
  }

  const targetNightlyRate = computeAdjustedRate(
    Number(roomType.base_rate || 0),
    input.mode,
    input.value
  );

  const cleanRoomId = input.roomId || null;

  // Delete existing overrides in scope for those exact dates, then insert cleanly
  // (Handles partial unique/COALESCE index cleanly across category vs room scopes)
  let delQuery = supabase
    .from("room_rate_overrides")
    .delete()
    .eq("property_id", input.propertyId)
    .eq("room_type_id", input.roomTypeId)
    .in("rate_date", dates);

  delQuery = cleanRoomId
    ? delQuery.eq("room_id", cleanRoomId)
    : delQuery.is("room_id", null);

  const { error: delErr } = await delQuery;
  if (delErr) {
    return { success: false, error: delErr.message };
  }

  const rows = dates.map((d) => ({
    property_id: input.propertyId,
    room_type_id: input.roomTypeId,
    room_id: cleanRoomId,
    rate_date: d,
    nightly_rate: targetNightlyRate,
    label: input.label?.trim() || null,
    notes: input.notes?.trim() || null,
    created_by: auth.userId,
    updated_by: auth.userId,
  }));

  const { data: inserted, error: insErr } = await supabase
    .from("room_rate_overrides")
    .insert(rows)
    .select(
      "id, property_id, room_type_id, room_id, rate_date, nightly_rate, label, notes, created_at, updated_at"
    );

  if (insErr) {
    return { success: false, error: insErr.message };
  }

  revalidatePricingPaths();

  return {
    success: true,
    updatedCount: inserted?.length || rows.length,
    overrides: (inserted || []).map((r) => ({
      ...r,
      nightly_rate: Number(r.nightly_rate || 0),
    })) as RoomRateOverride[],
  };
}

/**
 * Set or update price for a single specific date (e.g. 10 Dec different from 15 Dec).
 */
export async function upsertSingleDateRateAction(input: {
  propertyId: string;
  roomTypeId: string;
  roomId?: string | null;
  rateDate: string;
  nightlyRate: number;
  label?: string;
  notes?: string;
}) {
  return upsertRoomRateRangeAction({
    propertyId: input.propertyId,
    roomTypeId: input.roomTypeId,
    roomId: input.roomId,
    startDate: input.rateDate,
    endDate: input.rateDate,
    mode: "FIXED",
    value: input.nightlyRate,
    label: input.label,
    notes: input.notes,
  });
}

/**
 * Remove overrides across a date range (reverts those dates back to Room Category Base Rate).
 */
export async function clearRoomRateRangeAction(input: {
  propertyId: string;
  roomTypeId: string;
  roomId?: string | null;
  startDate: string;
  endDate: string;
  daysOfWeek?: number[];
}): Promise<{ success: boolean; deletedCount?: number; error?: string }> {
  const { auth, error: authErr } = await authorizePricingWrite(input.propertyId);
  if (authErr || !auth) {
    return { success: false, error: authErr || "Unauthorized" };
  }

  const dates = enumerateDateRange(input.startDate, input.endDate, input.daysOfWeek);
  if (dates.length === 0) {
    return { success: false, error: "Please select a valid date range." };
  }

  const supabase = await createClient();
  let query = supabase
    .from("room_rate_overrides")
    .delete({ count: "exact" })
    .eq("property_id", input.propertyId)
    .eq("room_type_id", input.roomTypeId)
    .in("rate_date", dates);

  query = input.roomId ? query.eq("room_id", input.roomId) : query.is("room_id", null);

  const { count, error } = await query;
  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePricingPaths();
  return { success: true, deletedCount: count || 0 };
}

/**
 * Delete a single override rule by ID.
 */
export async function deleteRoomRateOverrideAction(
  propertyId: string,
  overrideId: string
): Promise<{ success: boolean; error?: string }> {
  const { auth, error: authErr } = await authorizePricingWrite(propertyId);
  if (authErr || !auth) {
    return { success: false, error: authErr || "Unauthorized" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("room_rate_overrides")
    .delete()
    .eq("id", overrideId)
    .eq("property_id", propertyId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePricingPaths();
  return { success: true };
}
