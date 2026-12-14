"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/permissions";
import type {
  ActiveStayOption,
  InventoryAllocationBasis,
  InventoryAllocationStatus,
  InventoryCategory,
  InventoryCheckInKitRule,
  InventoryCheckInShortage,
  InventoryItemSummary,
  InventoryLocation,
  InventoryRoomAllocation,
  InventoryStockHealth,
  InventoryStockMovement,
  InventoryTrackingMode,
  InventoryWorkspaceData,
  RoomTypeOption,
} from "./types";

async function ensureDefaultLocation(
  supabase: Awaited<ReturnType<typeof createClient>>,
  propertyId: string
): Promise<string> {
  const { data: existing } = await supabase
    .from("inventory_locations")
    .select("id")
    .eq("property_id", propertyId)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existing?.id) return existing.id;

  const { data: created, error } = await supabase
    .from("inventory_locations")
    .insert({
      property_id: propertyId,
      name: "Main Housekeeping & Linen Store",
      location_type: "LINEN_ROOM",
      description: "Primary store for towels, linens, and room consumables",
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !created?.id) {
    throw new Error(error?.message || "Failed to initialize inventory storage location.");
  }
  return created.id;
}

function computeStockHealth(available: number, reorderLevel: number): InventoryStockHealth {
  if (available <= 0) return "OUT_OF_STOCK";
  if (reorderLevel > 0 && available <= reorderLevel) return "LOW_STOCK";
  return "HEALTHY";
}

export async function getInventoryWorkspaceDataAction(
  propertyId: string
): Promise<{ success: boolean; data?: InventoryWorkspaceData; error?: string }> {
  const auth = await requirePermission(propertyId, "inventory.view");
  if (!auth.authorized) {
    return { success: false, error: auth.error };
  }

  const supabase = await createClient();

  try {
    const [catRes, locRes, itemsRes, stockRes, allocRes, movRes, staysRes, rtRes, kitsRes, shortageRes] = await Promise.all([
      supabase
        .from("inventory_categories")
        .select("id, property_id, name, description, is_active")
        .eq("property_id", propertyId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("inventory_locations")
        .select("id, property_id, name, location_type, description, is_active")
        .eq("property_id", propertyId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("inventory_items")
        .select(
          "id, property_id, category_id, sku, name, description, item_type, tracking_mode, unit_of_measure, reorder_level, reorder_quantity, par_level, unit_cost, is_active, updated_at"
        )
        .eq("property_id", propertyId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("inventory_stock")
        .select("id, inventory_item_id, location_id, quantity, available_quantity")
        .eq("property_id", propertyId),
      supabase
        .from("inventory_room_allocations")
        .select(
          `
          id, property_id, inventory_item_id, location_id, stay_id, room_id, guest_id, guest_request_id,
          quantity, tracking_mode, status, notes, issued_at, checked_out_at, cleaned_at,
          item:inventory_items(name, sku, unit_of_measure),
          room:rooms(room_number),
          guest:guests(first_name, last_name)
        `
        )
        .eq("property_id", propertyId)
        .order("issued_at", { ascending: false })
        .limit(200),
      supabase
        .from("inventory_stock_movements")
        .select(
          `
          id, property_id, inventory_item_id, location_id, movement_type, quantity, unit_cost,
          reference_type, reference_id, reason, created_at,
          item:inventory_items(name, unit_of_measure),
          location:inventory_locations(name)
        `
        )
        .eq("property_id", propertyId)
        .order("created_at", { ascending: false })
        .limit(150),
      supabase
        .from("stays")
        .select(
          `
          id, room_id, guest_id,
          room:rooms(room_number),
          guest:guests(first_name, last_name)
        `
        )
        .eq("property_id", propertyId)
        .eq("status", "CHECKED_IN")
        .order("actual_check_in_at", { ascending: false }),
      supabase
        .from("room_types")
        .select("id, name, code")
        .eq("property_id", propertyId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("inventory_checkin_kits")
        .select(
          `
          id, property_id, room_type_id, inventory_item_id, quantity, allocation_basis, is_active, notes,
          room_type:room_types(name),
          item:inventory_items(name, unit_of_measure, tracking_mode)
        `
        )
        .eq("property_id", propertyId)
        .order("created_at", { ascending: true }),
      supabase
        .from("inventory_checkin_shortages")
        .select(
          `
          id, property_id, stay_id, room_id, inventory_item_id,
          required_quantity, issued_quantity, shortage_quantity, status, notes, created_at,
          room:rooms(room_number),
          item:inventory_items(name, unit_of_measure)
        `
        )
        .eq("property_id", propertyId)
        .eq("status", "OPEN")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    const categories = (catRes.data || []) as InventoryCategory[];
    const locations = (locRes.data || []) as InventoryLocation[];
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const locMap = new Map(locations.map((l) => [l.id, l.name]));

    const stockByItem = new Map<
      string,
      { total: number; primaryLocId: string | null }
    >();
    for (const s of stockRes.data || []) {
      const prev = stockByItem.get(s.inventory_item_id) || {
        total: 0,
        primaryLocId: s.location_id,
      };
      stockByItem.set(s.inventory_item_id, {
        total: prev.total + Number(s.quantity || 0),
        primaryLocId: prev.primaryLocId || s.location_id,
      });
    }

    const withGuestsByItem = new Map<string, number>();
    const inLaundryByItem = new Map<string, number>();

    const allocations: InventoryRoomAllocation[] = (allocRes.data || []).map((row) => {
      const itemObj = row.item as unknown as {
        name?: string;
        sku?: string | null;
        unit_of_measure?: string;
      } | null;
      const roomObj = row.room as unknown as { room_number?: string } | null;
      const guestObj = row.guest as unknown as {
        first_name?: string;
        last_name?: string;
      } | null;
      const qty = Number(row.quantity || 0);

      if (row.status === "WITH_GUEST") {
        withGuestsByItem.set(
          row.inventory_item_id,
          (withGuestsByItem.get(row.inventory_item_id) || 0) + qty
        );
      } else if (row.status === "IN_LAUNDRY") {
        inLaundryByItem.set(
          row.inventory_item_id,
          (inLaundryByItem.get(row.inventory_item_id) || 0) + qty
        );
      }

      return {
        id: row.id,
        property_id: row.property_id,
        inventory_item_id: row.inventory_item_id,
        item_name: itemObj?.name || "Inventory Item",
        item_sku: itemObj?.sku || null,
        unit_of_measure: itemObj?.unit_of_measure || "PIECES",
        location_id: row.location_id,
        stay_id: row.stay_id,
        room_id: row.room_id,
        room_number: roomObj?.room_number || null,
        guest_id: row.guest_id,
        guest_name: guestObj
          ? `${guestObj.first_name || ""} ${guestObj.last_name || ""}`.trim()
          : null,
        guest_request_id: row.guest_request_id,
        quantity: qty,
        tracking_mode: (row.tracking_mode as InventoryTrackingMode) || "CONSUMABLE",
        status: row.status as InventoryAllocationStatus,
        notes: row.notes,
        issued_at: row.issued_at,
        checked_out_at: row.checked_out_at,
        cleaned_at: row.cleaned_at,
      };
    });

    const items: InventoryItemSummary[] = (itemsRes.data || []).map((row) => {
      const stockInfo = stockByItem.get(row.id) || { total: 0, primaryLocId: null };
      const available = Number(stockInfo.total.toFixed(2));
      const withGuests = Number((withGuestsByItem.get(row.id) || 0).toFixed(2));
      const inLaundry = Number((inLaundryByItem.get(row.id) || 0).toFixed(2));
      const trackingMode = (row.tracking_mode as InventoryTrackingMode) || "CONSUMABLE";
      const reorderLevel = Number(row.reorder_level || 0);
      const totalOwned =
        trackingMode === "RETURNABLE"
          ? Number((available + withGuests + inLaundry).toFixed(2))
          : available;

      return {
        id: row.id,
        property_id: row.property_id,
        category_id: row.category_id,
        category_name: (row.category_id && catMap.get(row.category_id)) || "Uncategorized",
        sku: row.sku,
        name: row.name,
        description: row.description,
        item_type: row.item_type,
        tracking_mode: trackingMode,
        unit_of_measure: row.unit_of_measure,
        reorder_level: reorderLevel,
        reorder_quantity: Number(row.reorder_quantity || 0),
        par_level: Number(row.par_level || 0),
        unit_cost: Number(row.unit_cost || 0),
        is_active: row.is_active !== false,
        available_quantity: available,
        with_guests_quantity: withGuests,
        in_laundry_quantity: inLaundry,
        total_owned_quantity: totalOwned,
        stock_health: computeStockHealth(available, reorderLevel),
        primary_location_id: stockInfo.primaryLocId || locations[0]?.id || null,
        primary_location_name:
          (stockInfo.primaryLocId && locMap.get(stockInfo.primaryLocId)) ||
          locations[0]?.name ||
          null,
        updated_at: row.updated_at,
      };
    });

    const movements: InventoryStockMovement[] = (movRes.data || []).map((m) => {
      const itemObj = m.item as unknown as {
        name?: string;
        unit_of_measure?: string;
      } | null;
      const locObj = m.location as unknown as { name?: string } | null;

      return {
        id: m.id,
        property_id: m.property_id,
        inventory_item_id: m.inventory_item_id,
        item_name: itemObj?.name || "Inventory Item",
        unit_of_measure: itemObj?.unit_of_measure || "PIECES",
        location_id: m.location_id,
        location_name: locObj?.name || "Main Store",
        movement_type: m.movement_type,
        quantity: Number(m.quantity || 0),
        unit_cost: m.unit_cost != null ? Number(m.unit_cost) : null,
        reference_type: m.reference_type,
        reference_id: m.reference_id,
        reason: m.reason,
        created_at: m.created_at,
      };
    });

    const activeStays: ActiveStayOption[] = (staysRes.data || []).map((s) => {
      const roomObj = s.room as unknown as { room_number?: string } | null;
      const guestObj = s.guest as unknown as {
        first_name?: string;
        last_name?: string;
      } | null;
      return {
        stay_id: s.id,
        room_id: s.room_id,
        room_number: roomObj?.room_number || "Room",
        guest_id: s.guest_id,
        guest_name: guestObj
          ? `${guestObj.first_name || ""} ${guestObj.last_name || ""}`.trim()
          : "In-House Guest",
      };
    });

    const roomTypes: RoomTypeOption[] = (rtRes.data || []).map((rt) => ({
      id: rt.id,
      name: rt.name,
      code: rt.code || "",
    }));

    const kitRules: InventoryCheckInKitRule[] = (kitsRes.data || []).map((k) => {
      const rtObj = k.room_type as unknown as { name?: string } | null;
      const itemObj = k.item as unknown as {
        name?: string;
        unit_of_measure?: string;
        tracking_mode?: InventoryTrackingMode;
      } | null;

      return {
        id: k.id,
        property_id: k.property_id,
        room_type_id: k.room_type_id || null,
        room_type_name: k.room_type_id
          ? rtObj?.name || "Room Category"
          : "All Room Types (Default)",
        inventory_item_id: k.inventory_item_id,
        item_name: itemObj?.name || "Inventory Item",
        unit_of_measure: itemObj?.unit_of_measure || "PIECES",
        tracking_mode: (itemObj?.tracking_mode as InventoryTrackingMode) || "CONSUMABLE",
        quantity: Number(k.quantity || 1),
        allocation_basis: (k.allocation_basis as InventoryAllocationBasis) || "PER_ROOM",
        is_active: k.is_active !== false,
        notes: k.notes || null,
      };
    });

    const shortages: InventoryCheckInShortage[] = (shortageRes.data || []).map((sh) => {
      const roomObj = sh.room as unknown as { room_number?: string } | null;
      const itemObj = sh.item as unknown as {
        name?: string;
        unit_of_measure?: string;
      } | null;

      return {
        id: sh.id,
        property_id: sh.property_id,
        stay_id: sh.stay_id || null,
        room_id: sh.room_id || null,
        room_number: roomObj?.room_number || null,
        inventory_item_id: sh.inventory_item_id,
        item_name: itemObj?.name || "Inventory Item",
        unit_of_measure: itemObj?.unit_of_measure || "PIECES",
        required_quantity: Number(sh.required_quantity || 0),
        issued_quantity: Number(sh.issued_quantity || 0),
        shortage_quantity: Number(sh.shortage_quantity || 0),
        status: (sh.status as "OPEN" | "RESOLVED") || "OPEN",
        notes: sh.notes || null,
        created_at: sh.created_at,
      };
    });

    return {
      success: true,
      data: {
        categories,
        locations,
        items,
        allocations,
        movements,
        activeStays,
        roomTypes,
        kitRules,
        shortages,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load inventory workspace.",
    };
  }
}

export async function createInventoryCategoryAction(
  propertyId: string,
  name: string,
  description?: string
): Promise<{ success: boolean; data?: InventoryCategory; error?: string }> {
  const auth = await requirePermission(propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const trimmed = name.trim();
  if (!trimmed) return { success: false, error: "Category name is required." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inventory_categories")
    .insert({
      property_id: propertyId,
      name: trimmed,
      description: description?.trim() || null,
      is_active: true,
    })
    .select("id, property_id, name, description, is_active")
    .single();

  if (error) return { success: false, error: error.message };

  revalidatePath("/inventory");
  return { success: true, data: data as InventoryCategory };
}

export interface CreateInventoryItemInput {
  propertyId: string;
  name: string;
  sku?: string;
  categoryId?: string | null;
  itemType: string;
  trackingMode: InventoryTrackingMode;
  unitOfMeasure: string;
  initialQuantity: number;
  reorderLevel: number;
  parLevel?: number;
  unitCost?: number;
  locationId?: string | null;
  description?: string;
}

export async function createInventoryItemAction(
  input: CreateInventoryItemInput
): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(input.propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  if (!input.name.trim()) return { success: false, error: "Item name is required." };
  if (input.initialQuantity < 0) return { success: false, error: "Initial stock cannot be negative." };

  const supabase = await createClient();
  try {
    const locationId =
      input.locationId || (await ensureDefaultLocation(supabase, input.propertyId));

    const sku =
      input.sku?.trim() ||
      `SKU-${input.name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "-")
        .slice(0, 14)}-${Date.now().toString().slice(-4)}`;

    const { data: created, error: itemErr } = await supabase
      .from("inventory_items")
      .insert({
        property_id: input.propertyId,
        category_id: input.categoryId || null,
        sku,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        item_type: input.itemType || "OPERATING_SUPPLY",
        tracking_mode: input.trackingMode,
        unit_of_measure: input.unitOfMeasure.trim() || "PIECES",
        reorder_level: Math.max(0, Number(input.reorderLevel || 0)),
        reorder_quantity: Math.max(0, Number(input.reorderLevel || 0) * 2),
        par_level: Math.max(0, Number(input.parLevel || input.initialQuantity || 0)),
        unit_cost: Math.max(0, Number(input.unitCost || 0)),
        is_active: true,
        created_by: auth.userId || null,
        updated_by: auth.userId || null,
      })
      .select("id")
      .single();

    if (itemErr || !created?.id) {
      return { success: false, error: itemErr?.message || "Failed to create item." };
    }

    const qty = Math.max(0, Number(input.initialQuantity || 0));
    const cost = Math.max(0, Number(input.unitCost || 0));

    const { error: stockErr } = await supabase.from("inventory_stock").insert({
      property_id: input.propertyId,
      inventory_item_id: created.id,
      location_id: locationId,
      quantity: qty,
      reserved_quantity: 0,
      available_quantity: qty,
      average_unit_cost: cost,
      last_received_at: qty > 0 ? new Date().toISOString() : null,
      last_movement_at: new Date().toISOString(),
    });

    if (stockErr) {
      return { success: false, error: stockErr.message };
    }

    if (qty > 0) {
      await supabase.from("inventory_stock_movements").insert({
        property_id: input.propertyId,
        inventory_item_id: created.id,
        location_id: locationId,
        movement_type: "OPENING_STOCK",
        quantity: qty,
        unit_cost: cost,
        reference_type: "MANUAL_CREATE",
        reason: `Initial stock added for ${input.name.trim()}`,
        performed_by: auth.userId || null,
      });
    }

    revalidatePath("/inventory");
    revalidatePath("/reports/inventory");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create inventory item.",
    };
  }
}

export interface UpdateInventoryItemInput {
  propertyId: string;
  itemId: string;
  name: string;
  sku?: string | null;
  categoryId?: string | null;
  itemType: string;
  trackingMode: InventoryTrackingMode;
  unitOfMeasure: string;
  reorderLevel: number;
  parLevel: number;
  unitCost: number;
  description?: string | null;
  newAvailableQuantity?: number;
  adjustmentReason?: string;
}

export async function updateInventoryItemAction(
  input: UpdateInventoryItemInput
): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(input.propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  if (!input.name.trim()) return { success: false, error: "Item name is required." };

  const supabase = await createClient();
  const { error: updateErr } = await supabase
    .from("inventory_items")
    .update({
      name: input.name.trim(),
      sku: input.sku?.trim() || null,
      category_id: input.categoryId || null,
      item_type: input.itemType,
      tracking_mode: input.trackingMode,
      unit_of_measure: input.unitOfMeasure.trim() || "PIECES",
      reorder_level: Math.max(0, Number(input.reorderLevel || 0)),
      par_level: Math.max(0, Number(input.parLevel || 0)),
      unit_cost: Math.max(0, Number(input.unitCost || 0)),
      description: input.description?.trim() || null,
      updated_by: auth.userId || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.itemId)
    .eq("property_id", input.propertyId);

  if (updateErr) return { success: false, error: updateErr.message };

  if (
    typeof input.newAvailableQuantity === "number" &&
    !Number.isNaN(input.newAvailableQuantity) &&
    input.newAvailableQuantity >= 0
  ) {
    const locId = await ensureDefaultLocation(supabase, input.propertyId);
    const { data: stocks } = await supabase
      .from("inventory_stock")
      .select("id, location_id, quantity")
      .eq("property_id", input.propertyId)
      .eq("inventory_item_id", input.itemId)
      .order("created_at", { ascending: true });

    const currentTotal = (stocks || []).reduce((acc, s) => acc + Number(s.quantity || 0), 0);
    const targetTotal = Number(input.newAvailableQuantity);
    const delta = Number((targetTotal - currentTotal).toFixed(2));

    if (delta !== 0) {
      const targetRow = stocks?.[0];
      const targetLocId = targetRow?.location_id || locId;

      if (targetRow) {
        const nextRowQty = Math.max(0, Number(targetRow.quantity || 0) + delta);
        await supabase
          .from("inventory_stock")
          .update({
            quantity: nextRowQty,
            available_quantity: nextRowQty,
            last_movement_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", targetRow.id);
      } else {
        await supabase.from("inventory_stock").insert({
          property_id: input.propertyId,
          inventory_item_id: input.itemId,
          location_id: targetLocId,
          quantity: targetTotal,
          reserved_quantity: 0,
          available_quantity: targetTotal,
          last_movement_at: new Date().toISOString(),
        });
      }

      await supabase.from("inventory_stock_movements").insert({
        property_id: input.propertyId,
        inventory_item_id: input.itemId,
        location_id: targetLocId,
        movement_type: "MANUAL_ADJUSTMENT",
        quantity: delta,
        reference_type: "ITEM_EDIT",
        reason:
          input.adjustmentReason?.trim() ||
          `Stock edited from ${currentTotal} to ${targetTotal}`,
        performed_by: auth.userId || null,
      });
    }
  }

  revalidatePath("/inventory");
  revalidatePath("/reports/inventory");
  return { success: true };
}

export async function restockInventoryItemAction(input: {
  propertyId: string;
  itemId: string;
  quantity: number;
  unitCost?: number;
  reason?: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(input.propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const qty = Number(input.quantity || 0);
  if (qty <= 0) return { success: false, error: "Restock quantity must be greater than zero." };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("inventory_stock")
    .select("id, location_id, quantity, available_quantity")
    .eq("property_id", input.propertyId)
    .eq("inventory_item_id", input.itemId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const locId = existing?.location_id || (await ensureDefaultLocation(supabase, input.propertyId));

  if (existing) {
    const nextQty = Number((Number(existing.quantity || 0) + qty).toFixed(2));
    const { error } = await supabase
      .from("inventory_stock")
      .update({
        quantity: nextQty,
        available_quantity: nextQty,
        average_unit_cost:
          typeof input.unitCost === "number" && input.unitCost > 0
            ? input.unitCost
            : undefined,
        last_received_at: new Date().toISOString(),
        last_movement_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase.from("inventory_stock").insert({
      property_id: input.propertyId,
      inventory_item_id: input.itemId,
      location_id: locId,
      quantity: qty,
      reserved_quantity: 0,
      available_quantity: qty,
      average_unit_cost: Number(input.unitCost || 0),
      last_received_at: new Date().toISOString(),
      last_movement_at: new Date().toISOString(),
    });
    if (error) return { success: false, error: error.message };
  }

  await supabase.from("inventory_stock_movements").insert({
    property_id: input.propertyId,
    inventory_item_id: input.itemId,
    location_id: locId,
    movement_type: "RESTOCK",
    quantity: qty,
    unit_cost: typeof input.unitCost === "number" ? input.unitCost : null,
    reference_type: "RESTOCK",
    reason: input.reason?.trim() || `Restocked +${qty} units`,
    performed_by: auth.userId || null,
  });

  revalidatePath("/inventory");
  revalidatePath("/reports/inventory");
  return { success: true };
}

export async function deactivateInventoryItemAction(
  propertyId: string,
  itemId: string
): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("inventory_items")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", itemId)
    .eq("property_id", propertyId);

  if (error) return { success: false, error: error.message };

  revalidatePath("/inventory");
  return { success: true };
}

export interface IssueInventoryItemEntry {
  itemId: string;
  quantity: number;
}

export async function issueInventoryItemsAction(input: {
  propertyId: string;
  items: IssueInventoryItemEntry[];
  stayId?: string | null;
  roomId?: string | null;
  guestId?: string | null;
  guestRequestId?: string | null;
  notes?: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(input.propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const validItems = input.items.filter((i) => i.itemId && Number(i.quantity) > 0);
  if (validItems.length === 0) {
    return { success: false, error: "Select at least one item and a positive quantity." };
  }

  const supabase = await createClient();

  try {
    // Resolve room_id & guest_id from stay if only stayId is provided
    let resolvedRoomId = input.roomId || null;
    let resolvedGuestId = input.guestId || null;
    if (input.stayId && (!resolvedRoomId || !resolvedGuestId)) {
      const { data: stayRow } = await supabase
        .from("stays")
        .select("room_id, guest_id")
        .eq("id", input.stayId)
        .eq("property_id", input.propertyId)
        .maybeSingle();
      if (stayRow) {
        resolvedRoomId = resolvedRoomId || stayRow.room_id;
        resolvedGuestId = resolvedGuestId || stayRow.guest_id;
      }
    }

    const defaultLocId = await ensureDefaultLocation(supabase, input.propertyId);

    for (const entry of validItems) {
      const qty = Number(entry.quantity);

      const { data: itemRow, error: itemErr } = await supabase
        .from("inventory_items")
        .select("id, name, tracking_mode")
        .eq("id", entry.itemId)
        .eq("property_id", input.propertyId)
        .single();

      if (itemErr || !itemRow) {
        return { success: false, error: "Inventory item not found." };
      }

      const { data: stockRows } = await supabase
        .from("inventory_stock")
        .select("id, location_id, quantity, available_quantity")
        .eq("property_id", input.propertyId)
        .eq("inventory_item_id", entry.itemId)
        .order("quantity", { ascending: false });

      const totalAvailable = (stockRows || []).reduce(
        (acc, r) => acc + Number(r.quantity || 0),
        0
      );

      if (totalAvailable < qty) {
        return {
          success: false,
          error: `Insufficient stock for "${itemRow.name}": only ${totalAvailable} available in store.`,
        };
      }

      // Deduct across stock rows
      let remaining = qty;
      let primaryLocId = stockRows?.[0]?.location_id || defaultLocId;
      for (const s of stockRows || []) {
        if (remaining <= 0) break;
        const rowQty = Number(s.quantity || 0);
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

      const trackingMode = (itemRow.tracking_mode as InventoryTrackingMode) || "CONSUMABLE";
      const allocStatus: InventoryAllocationStatus =
        trackingMode === "RETURNABLE" ? "WITH_GUEST" : "CONSUMED";

      const { error: allocErr } = await supabase.from("inventory_room_allocations").insert({
        property_id: input.propertyId,
        inventory_item_id: itemRow.id,
        location_id: primaryLocId,
        stay_id: input.stayId || null,
        room_id: resolvedRoomId,
        guest_id: resolvedGuestId,
        guest_request_id: input.guestRequestId || null,
        quantity: qty,
        tracking_mode: trackingMode,
        status: allocStatus,
        notes: input.notes?.trim() || null,
        issued_at: new Date().toISOString(),
        issued_by: auth.userId || null,
      });

      if (allocErr) {
        return { success: false, error: allocErr.message };
      }

      await supabase.from("inventory_stock_movements").insert({
        property_id: input.propertyId,
        inventory_item_id: itemRow.id,
        location_id: primaryLocId,
        movement_type: "ISSUE_TO_GUEST",
        quantity: -qty,
        reference_type: input.guestRequestId ? "GUEST_REQUEST" : "STAY",
        reference_id: input.guestRequestId || input.stayId || null,
        reason:
          input.notes?.trim() ||
          (trackingMode === "RETURNABLE"
            ? `Issued ${qty} × ${itemRow.name} to guest/room (returnable)`
            : `Consumed ${qty} × ${itemRow.name} for guest/room`),
        performed_by: auth.userId || null,
      });
    }

    revalidatePath("/inventory");
    revalidatePath("/guest-requests");
    revalidatePath("/reports/inventory");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to issue inventory items.",
    };
  }
}

export async function collectAllocationToLaundryAction(
  propertyId: string,
  allocationId: string,
  notes?: string
): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data: alloc, error: fetchErr } = await supabase
    .from("inventory_room_allocations")
    .select("id, inventory_item_id, location_id, quantity, status, tracking_mode")
    .eq("id", allocationId)
    .eq("property_id", propertyId)
    .single();

  if (fetchErr || !alloc) return { success: false, error: "Allocation not found." };
  if (alloc.status !== "WITH_GUEST") {
    return { success: false, error: "Only items currently with a guest can be collected to laundry." };
  }

  const { error } = await supabase
    .from("inventory_room_allocations")
    .update({
      status: "IN_LAUNDRY",
      notes: notes?.trim() || undefined,
      updated_at: new Date().toISOString(),
    })
    .eq("id", allocationId)
    .eq("property_id", propertyId);

  if (error) return { success: false, error: error.message };

  await supabase.from("inventory_stock_movements").insert({
    property_id: propertyId,
    inventory_item_id: alloc.inventory_item_id,
    location_id: alloc.location_id,
    movement_type: "COLLECTED_TO_LAUNDRY",
    quantity: Number(alloc.quantity),
    reference_type: "ALLOCATION",
    reference_id: alloc.id,
    reason: notes?.trim() || "Collected from room for cleaning/laundry",
    performed_by: auth.userId || null,
  });

  revalidatePath("/inventory");
  return { success: true };
}

export async function resolveReturnableAllocationAction(input: {
  propertyId: string;
  allocationId: string;
  resolution: "RETURNED" | "DAMAGED_LOST";
  notes?: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(input.propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data: alloc, error: fetchErr } = await supabase
    .from("inventory_room_allocations")
    .select("id, inventory_item_id, location_id, quantity, status")
    .eq("id", input.allocationId)
    .eq("property_id", input.propertyId)
    .single();

  if (fetchErr || !alloc) return { success: false, error: "Allocation not found." };
  if (alloc.status !== "IN_LAUNDRY" && alloc.status !== "WITH_GUEST") {
    return { success: false, error: "This item has already been resolved." };
  }

  const qty = Number(alloc.quantity);

  const { error: updErr } = await supabase
    .from("inventory_room_allocations")
    .update({
      status: input.resolution,
      cleaned_at: new Date().toISOString(),
      cleaned_by: auth.userId || null,
      notes: input.notes?.trim() || undefined,
      updated_at: new Date().toISOString(),
    })
    .eq("id", alloc.id)
    .eq("property_id", input.propertyId);

  if (updErr) return { success: false, error: updErr.message };

  if (input.resolution === "RETURNED") {
    const { data: stockRow } = await supabase
      .from("inventory_stock")
      .select("id, quantity")
      .eq("property_id", input.propertyId)
      .eq("inventory_item_id", alloc.inventory_item_id)
      .eq("location_id", alloc.location_id)
      .maybeSingle();

    if (stockRow) {
      const nextQty = Number((Number(stockRow.quantity || 0) + qty).toFixed(2));
      await supabase
        .from("inventory_stock")
        .update({
          quantity: nextQty,
          available_quantity: nextQty,
          last_movement_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", stockRow.id);
    } else {
      await supabase.from("inventory_stock").insert({
        property_id: input.propertyId,
        inventory_item_id: alloc.inventory_item_id,
        location_id: alloc.location_id,
        quantity: qty,
        reserved_quantity: 0,
        available_quantity: qty,
        last_movement_at: new Date().toISOString(),
      });
    }

    await supabase.from("inventory_stock_movements").insert({
      property_id: input.propertyId,
      inventory_item_id: alloc.inventory_item_id,
      location_id: alloc.location_id,
      movement_type: "LAUNDRY_RETURN",
      quantity: qty,
      reference_type: "ALLOCATION",
      reference_id: alloc.id,
      reason: input.notes?.trim() || "Cleaned and returned back to available inventory",
      performed_by: auth.userId || null,
    });
  } else {
    await supabase.from("inventory_stock_movements").insert({
      property_id: input.propertyId,
      inventory_item_id: alloc.inventory_item_id,
      location_id: alloc.location_id,
      movement_type: "DAMAGED_LOST",
      quantity: -qty,
      reference_type: "ALLOCATION",
      reference_id: alloc.id,
      reason: input.notes?.trim() || "Marked damaged or lost — retired from stock",
      performed_by: auth.userId || null,
    });
  }

  revalidatePath("/inventory");
  revalidatePath("/reports/inventory");
  return { success: true };
}

export async function bulkCleanLaundryAction(
  propertyId: string,
  allocationIds?: string[]
): Promise<{ success: boolean; count?: number; error?: string }> {
  const auth = await requirePermission(propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const supabase = await createClient();
  let query = supabase
    .from("inventory_room_allocations")
    .select("id")
    .eq("property_id", propertyId)
    .eq("status", "IN_LAUNDRY");

  if (allocationIds && allocationIds.length > 0) {
    query = query.in("id", allocationIds);
  }

  const { data: rows, error } = await query;
  if (error) return { success: false, error: error.message };

  let restored = 0;
  for (const row of rows || []) {
    const res = await resolveReturnableAllocationAction({
      propertyId,
      allocationId: row.id,
      resolution: "RETURNED",
      notes: "Bulk cleaned and returned to stock",
    });
    if (res.success) restored++;
  }

  return { success: true, count: restored };
}

export async function upsertCheckInKitRuleAction(input: {
  propertyId: string;
  id?: string;
  roomTypeId?: string | null;
  inventoryItemId: string;
  quantity: number;
  allocationBasis: InventoryAllocationBasis;
  isActive?: boolean;
  notes?: string;
}): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(input.propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const qty = Number(input.quantity);
  if (!input.inventoryItemId) {
    return { success: false, error: "Please select an inventory item." };
  }
  if (!Number.isFinite(qty) || qty <= 0) {
    return { success: false, error: "Quantity must be greater than zero." };
  }

  const supabase = await createClient();
  const normalizedRoomTypeId = input.roomTypeId?.trim() ? input.roomTypeId.trim() : null;

  try {
    if (input.id) {
      const { error } = await supabase
        .from("inventory_checkin_kits")
        .update({
          room_type_id: normalizedRoomTypeId,
          inventory_item_id: input.inventoryItemId,
          quantity: qty,
          allocation_basis: input.allocationBasis,
          is_active: input.isActive !== false,
          notes: input.notes?.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.id)
        .eq("property_id", input.propertyId);

      if (error) return { success: false, error: error.message };
    } else {
      // Check if a rule for same (property, room_type, item) already exists and update cleanly
      let matchQuery = supabase
        .from("inventory_checkin_kits")
        .select("id")
        .eq("property_id", input.propertyId)
        .eq("inventory_item_id", input.inventoryItemId);

      if (normalizedRoomTypeId) {
        matchQuery = matchQuery.eq("room_type_id", normalizedRoomTypeId);
      } else {
        matchQuery = matchQuery.is("room_type_id", null);
      }

      const { data: existing } = await matchQuery.maybeSingle();

      if (existing?.id) {
        const { error } = await supabase
          .from("inventory_checkin_kits")
          .update({
            quantity: qty,
            allocation_basis: input.allocationBasis,
            is_active: input.isActive !== false,
            notes: input.notes?.trim() || null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id);

        if (error) return { success: false, error: error.message };
      } else {
        const { error } = await supabase.from("inventory_checkin_kits").insert({
          property_id: input.propertyId,
          room_type_id: normalizedRoomTypeId,
          inventory_item_id: input.inventoryItemId,
          quantity: qty,
          allocation_basis: input.allocationBasis,
          is_active: input.isActive !== false,
          notes: input.notes?.trim() || null,
          created_by: auth.userId || null,
        });

        if (error) return { success: false, error: error.message };
      }
    }

    revalidatePath("/inventory");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save check-in kit rule.",
    };
  }
}

export async function toggleCheckInKitRuleAction(
  propertyId: string,
  ruleId: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("inventory_checkin_kits")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", ruleId)
    .eq("property_id", propertyId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/inventory");
  return { success: true };
}

export async function deleteCheckInKitRuleAction(
  propertyId: string,
  ruleId: string
): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("inventory_checkin_kits")
    .delete()
    .eq("id", ruleId)
    .eq("property_id", propertyId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/inventory");
  return { success: true };
}

export async function resolveCheckInShortageAction(
  propertyId: string,
  shortageId: string
): Promise<{ success: boolean; error?: string }> {
  const auth = await requirePermission(propertyId, "inventory.manage");
  if (!auth.authorized) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("inventory_checkin_shortages")
    .update({
      status: "RESOLVED",
      resolved_by: auth.userId || null,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", shortageId)
    .eq("property_id", propertyId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/inventory");
  return { success: true };
}
