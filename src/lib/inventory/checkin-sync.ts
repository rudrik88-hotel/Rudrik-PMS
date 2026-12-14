import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeRequiredKitQuantity,
  resolveEffectiveCheckInRules,
  type InventoryAllocationBasis,
} from "./checkin-kit";
import type { InventoryTrackingMode } from "./types";

export interface CheckInInventoryResult {
  issuedSummary: string[];
  shortageWarnings: string[];
}

export interface CheckOutLaundryResult {
  movedToLaundryCount: number;
  movedSummary: string[];
}

async function resolveFallbackLocationId(
  supabase: SupabaseClient,
  propertyId: string
): Promise<string | null> {
  const { data } = await supabase
    .from("inventory_locations")
    .select("id")
    .eq("property_id", propertyId)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  return data?.id || null;
}

/**
 * Applies configured Check-In Room Kit rules to a newly checked-in stay.
 * - Never blocks guest Check-In even if inventory stock is zero or low.
 * - Deducts whatever stock is available (up to needed qty).
 * - Records remaining shortfall in `inventory_checkin_shortages` so Inventory staff get alerted.
 * - Idempotent per (stay_id, inventory_item_id) to prevent double-deduction.
 */
export async function applyCheckInInventoryKitsForStay(
  supabase: SupabaseClient,
  input: {
    propertyId: string;
    stayId: string;
    roomId?: string | null;
    guestId?: string | null;
    roomTypeId?: string | null;
    adults?: number | null;
    children?: number | null;
    performedBy?: string | null;
  }
): Promise<CheckInInventoryResult> {
  const issuedSummary: string[] = [];
  const shortageWarnings: string[] = [];

  try {
    let resolvedRoomId = input.roomId || null;
    let resolvedGuestId = input.guestId || null;
    let resolvedRoomTypeId = input.roomTypeId || null;
    let adults = input.adults ?? 1;
    let children = input.children ?? 0;

    if (!resolvedRoomId || !resolvedGuestId || !resolvedRoomTypeId) {
      const { data: stayRow } = await supabase
        .from("stays")
        .select("room_id, guest_id, adults, children, room:rooms(room_type_id)")
        .eq("id", input.stayId)
        .eq("property_id", input.propertyId)
        .maybeSingle();

      if (stayRow) {
        resolvedRoomId = resolvedRoomId || stayRow.room_id;
        resolvedGuestId = resolvedGuestId || stayRow.guest_id;
        adults = input.adults ?? stayRow.adults ?? 1;
        children = input.children ?? stayRow.children ?? 0;
        const roomObj = stayRow.room as unknown as { room_type_id?: string | null } | null;
        resolvedRoomTypeId = resolvedRoomTypeId || roomObj?.room_type_id || null;
      }
    }

    const { data: kitRows, error: kitErr } = await supabase
      .from("inventory_checkin_kits")
      .select(
        `
        id,
        inventory_item_id,
        room_type_id,
        quantity,
        allocation_basis,
        is_active,
        item:inventory_items!inner (
          id,
          name,
          tracking_mode,
          unit_of_measure,
          is_active
        )
      `
      )
      .eq("property_id", input.propertyId)
      .eq("is_active", true);

    if (kitErr || !kitRows || kitRows.length === 0) {
      return { issuedSummary, shortageWarnings };
    }

    type KitRuleJoined = {
      id: string;
      inventory_item_id: string;
      room_type_id: string | null;
      quantity: number;
      allocation_basis: InventoryAllocationBasis;
      is_active: boolean;
      item: {
        id: string;
        name: string;
        tracking_mode: InventoryTrackingMode;
        unit_of_measure: string;
        is_active: boolean;
      };
    };

    const activeRules = (kitRows as unknown as KitRuleJoined[]).filter(
      (r) => r.item?.is_active !== false
    );
    const effectiveRules = resolveEffectiveCheckInRules(activeRules, resolvedRoomTypeId);
    if (effectiveRules.length === 0) {
      return { issuedSummary, shortageWarnings };
    }

    // Idempotency check: skip items already issued to this stay
    const { data: existingAllocs } = await supabase
      .from("inventory_room_allocations")
      .select("inventory_item_id")
      .eq("property_id", input.propertyId)
      .eq("stay_id", input.stayId);

    const alreadyAllocatedItems = new Set(
      (existingAllocs || []).map((a) => a.inventory_item_id)
    );

    const fallbackLocId = await resolveFallbackLocationId(supabase, input.propertyId);

    for (const rule of effectiveRules) {
      if (alreadyAllocatedItems.has(rule.inventory_item_id)) {
        continue;
      }

      const neededQty = computeRequiredKitQuantity(
        Number(rule.quantity),
        rule.allocation_basis,
        { adults, children }
      );
      if (neededQty <= 0) continue;

      const { data: stockRows } = await supabase
        .from("inventory_stock")
        .select("id, location_id, quantity")
        .eq("property_id", input.propertyId)
        .eq("inventory_item_id", rule.inventory_item_id)
        .order("quantity", { ascending: false });

      const totalAvailable = (stockRows || []).reduce(
        (sum, row) => sum + Math.max(0, Number(row.quantity || 0)),
        0
      );

      const issuedQty = Number(Math.min(totalAvailable, neededQty).toFixed(2));
      const shortageQty = Number((neededQty - issuedQty).toFixed(2));

      if (issuedQty > 0) {
        let remaining = issuedQty;
        let primaryLocId = stockRows?.[0]?.location_id || fallbackLocId;

        for (const s of stockRows || []) {
          if (remaining <= 0) break;
          const rowQty = Math.max(0, Number(s.quantity || 0));
          if (rowQty <= 0) continue;
          const deduct = Math.min(rowQty, remaining);
          const nextQty = Number((rowQty - deduct).toFixed(2));
          await supabase
            .from("inventory_stock")
            .update({
              quantity: nextQty,
              available_quantity: nextQty,
              last_movement_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("id", s.id);
          primaryLocId = s.location_id;
          remaining = Number((remaining - deduct).toFixed(2));
        }

        if (primaryLocId) {
          const mode: InventoryTrackingMode =
            rule.item.tracking_mode === "RETURNABLE" ? "RETURNABLE" : "CONSUMABLE";
          const allocStatus = mode === "RETURNABLE" ? "WITH_GUEST" : "CONSUMED";

          await supabase.from("inventory_room_allocations").insert({
            property_id: input.propertyId,
            inventory_item_id: rule.inventory_item_id,
            location_id: primaryLocId,
            stay_id: input.stayId,
            room_id: resolvedRoomId,
            guest_id: resolvedGuestId,
            quantity: issuedQty,
            tracking_mode: mode,
            status: allocStatus,
            notes: `Auto-issued at check-in (${rule.allocation_basis.replace("_", " ").toLowerCase()})`,
            issued_at: new Date().toISOString(),
            issued_by: input.performedBy || null,
          });

          await supabase.from("inventory_stock_movements").insert({
            property_id: input.propertyId,
            inventory_item_id: rule.inventory_item_id,
            location_id: primaryLocId,
            movement_type: "ISSUE_TO_GUEST",
            quantity: -issuedQty,
            reference_type: "STAY",
            reference_id: input.stayId,
            reason:
              mode === "RETURNABLE"
                ? `Auto-issued ${issuedQty} × ${rule.item.name} at check-in (returnable)`
                : `Auto-consumed ${issuedQty} × ${rule.item.name} at check-in`,
            performed_by: input.performedBy || null,
          });
        }

        issuedSummary.push(`${issuedQty} × ${rule.item.name}`);
      }

      if (shortageQty > 0) {
        await supabase.from("inventory_checkin_shortages").insert({
          property_id: input.propertyId,
          stay_id: input.stayId,
          room_id: resolvedRoomId,
          inventory_item_id: rule.inventory_item_id,
          required_quantity: neededQty,
          issued_quantity: issuedQty,
          shortage_quantity: shortageQty,
          status: "OPEN",
          notes: `Needed ${neededQty} ${rule.item.unit_of_measure} at check-in, only ${issuedQty} available in store.`,
        });

        shortageWarnings.push(
          `${rule.item.name}: needed ${neededQty}, issued ${issuedQty} (${shortageQty} short)`
        );
      }
    }
  } catch (err) {
    console.warn("Non-blocking check-in inventory kit sync notice:", err);
  }

  return { issuedSummary, shortageWarnings };
}

/**
 * Automatically moves all WITH_GUEST returnable allocations (towels, bedsheets, etc.)
 * into IN_LAUNDRY upon guest check-out and stamps checked_out_at.
 */
export async function moveStayReturnablesToLaundryOnCheckout(
  supabase: SupabaseClient,
  input: {
    propertyId: string;
    stayId: string;
    performedBy?: string | null;
  }
): Promise<CheckOutLaundryResult> {
  const movedSummary: string[] = [];

  try {
    const { data: withGuestRows, error: fetchErr } = await supabase
      .from("inventory_room_allocations")
      .select("id, inventory_item_id, location_id, quantity, item:inventory_items(name)")
      .eq("property_id", input.propertyId)
      .eq("stay_id", input.stayId)
      .eq("tracking_mode", "RETURNABLE")
      .eq("status", "WITH_GUEST");

    if (fetchErr || !withGuestRows || withGuestRows.length === 0) {
      return { movedToLaundryCount: 0, movedSummary };
    }

    const nowIso = new Date().toISOString();
    const ids = withGuestRows.map((r) => r.id);

    const { error: updErr } = await supabase
      .from("inventory_room_allocations")
      .update({
        status: "IN_LAUNDRY",
        checked_out_at: nowIso,
        updated_at: nowIso,
      })
      .in("id", ids)
      .eq("property_id", input.propertyId);

    if (updErr) {
      console.warn("Checkout laundry move update notice:", updErr);
      return { movedToLaundryCount: 0, movedSummary };
    }

    const movementRows = withGuestRows.map((row) => {
      const itemObj = row.item as unknown as { name?: string } | null;
      const itemName = itemObj?.name || "Returnable Item";
      const qty = Number(row.quantity || 0);
      movedSummary.push(`${qty} × ${itemName}`);

      return {
        property_id: input.propertyId,
        inventory_item_id: row.inventory_item_id,
        location_id: row.location_id,
        movement_type: "COLLECTED_TO_LAUNDRY",
        quantity: qty,
        reference_type: "ALLOCATION",
        reference_id: row.id,
        reason: "Auto-moved to Laundry queue upon guest check-out",
        performed_by: input.performedBy || null,
      };
    });

    await supabase.from("inventory_stock_movements").insert(movementRows);

    return {
      movedToLaundryCount: withGuestRows.length,
      movedSummary,
    };
  } catch (err) {
    console.warn("Non-blocking checkout laundry transition notice:", err);
    return { movedToLaundryCount: 0, movedSummary: [] };
  }
}
