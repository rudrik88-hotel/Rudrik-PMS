"use server";

// ============================================================
// STAYHUB KITCHEN DISPLAY SYSTEM (KDS) SERVER ACTIONS (Phase 13)
// ============================================================

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { KitchenPriority, type DeliveryStaffOption } from "./types";

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Fire or create a kitchen ticket from a POS order
 */
export async function createOrFireTicketAction(
  propertyId: string,
  orderId: string,
  priority: KitchenPriority = "NORMAL"
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("create_or_fire_kitchen_ticket", {
      p_order_id: orderId,
      p_property_id: propertyId,
      p_priority: priority,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/kds");
    revalidatePath("/kitchen");
    revalidatePath("/restaurant/orders");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    revalidatePath("/restaurant/orders");
    revalidatePath(`/restaurant/orders/${orderId}`);
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to fire kitchen ticket",
    };
  }
}

/**
 * Start preparation for an item (QUEUED -> IN_PROGRESS)
 */
export async function startTicketItemAction(
  propertyId: string,
  ticketItemId: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("start_kitchen_ticket_item", {
      p_ticket_item_id: ticketItemId,
      p_property_id: propertyId,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/kds");
    revalidatePath("/kitchen");
    revalidatePath("/restaurant/orders");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to start ticket item",
    };
  }
}

/**
 * Mark item as READY for service (IN_PROGRESS -> READY)
 */
export async function readyTicketItemAction(
  propertyId: string,
  ticketItemId: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("ready_kitchen_ticket_item", {
      p_ticket_item_id: ticketItemId,
      p_property_id: propertyId,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/kds");
    revalidatePath("/kitchen");
    revalidatePath("/restaurant/orders");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to mark item ready",
    };
  }
}

/**
 * Complete item preparation/service (READY -> COMPLETED)
 */
export async function completeTicketItemAction(
  propertyId: string,
  ticketItemId: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("complete_kitchen_ticket_item", {
      p_ticket_item_id: ticketItemId,
      p_property_id: propertyId,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/kds");
    revalidatePath("/kitchen");
    revalidatePath("/restaurant/orders");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to complete item",
    };
  }
}

/**
 * Requeue an in-progress item back to waiting queue
 */
export async function requeueTicketItemAction(
  propertyId: string,
  ticketItemId: string,
  notes?: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("requeue_kitchen_ticket_item", {
      p_ticket_item_id: ticketItemId,
      p_property_id: propertyId,
      p_notes: notes || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/kds");
    revalidatePath("/kitchen");
    revalidatePath("/restaurant/orders");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to requeue item",
    };
  }
}

/**
 * Remake / Re-fire an item with justification
 */
export async function remakeTicketItemAction(
  propertyId: string,
  ticketItemId: string,
  reason: string
): Promise<ActionResult> {
  try {
    if (!reason || !reason.trim()) {
      return { success: false, error: "A remake reason is required." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("remake_kitchen_ticket_item", {
      p_ticket_item_id: ticketItemId,
      p_property_id: propertyId,
      p_reason: reason.trim(),
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/kds");
    revalidatePath("/kitchen");
    revalidatePath("/restaurant/orders");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to request remake",
    };
  }
}

/**
 * Update ticket priority
 */
export async function updateTicketPriorityAction(
  propertyId: string,
  ticketId: string,
  priority: KitchenPriority
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("update_kitchen_ticket_priority", {
      p_ticket_id: ticketId,
      p_property_id: propertyId,
      p_priority: priority,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/kds");
    revalidatePath("/kitchen");
    revalidatePath("/restaurant/orders");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update ticket priority",
    };
  }
}

/**
 * Create Kitchen Station
 */
export async function createKitchenStationAction(
  restaurantId: string,
  name: string,
  code: string,
  description?: string,
  displayOrder = 0
): Promise<ActionResult> {
  try {
    if (!name || !name.trim()) return { success: false, error: "Station name is required" };
    if (!code || !code.trim()) return { success: false, error: "Station code is required" };

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("kitchen_stations")
      .insert({
        restaurant_id: restaurantId,
        name: name.trim(),
        code: code.trim().toUpperCase().replace(/\s+/g, "_"),
        description: description?.trim() || null,
        display_order: displayOrder,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/kitchen/stations");
    revalidatePath("/restaurant/kds");
    revalidatePath("/kitchen");
    revalidatePath("/restaurant/orders");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create kitchen station",
    };
  }
}

/**
 * Update Kitchen Station
 */
export async function updateKitchenStationAction(
  stationId: string,
  name: string,
  code: string,
  description?: string,
  displayOrder = 0,
  isActive = true
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("kitchen_stations")
      .update({
        name: name.trim(),
        code: code.trim().toUpperCase().replace(/\s+/g, "_"),
        description: description?.trim() || null,
        display_order: displayOrder,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      })
      .eq("id", stationId)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/kitchen/stations");
    revalidatePath("/restaurant/kds");
    revalidatePath("/kitchen");
    revalidatePath("/restaurant/orders");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update kitchen station",
    };
  }
}

/**
 * Configure Menu Item Station Routing
 */
export async function saveMenuItemRoutingAction(
  menuItemId: string,
  kitchenStationId: string,
  isPrimary = true
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Check if routing already exists for this pair
    const { data: existing } = await supabase
      .from("menu_item_kitchen_stations")
      .select("id")
      .eq("menu_item_id", menuItemId)
      .eq("kitchen_station_id", kitchenStationId)
      .single();

    if (existing) {
      const { data, error } = await supabase
        .from("menu_item_kitchen_stations")
        .update({
          is_primary: isPrimary,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select()
        .single();

      if (error) return { success: false, error: error.message };
      revalidatePath("/restaurant/menu");
      return { success: true, data };
    }

    const { data, error } = await supabase
      .from("menu_item_kitchen_stations")
      .insert({
        menu_item_id: menuItemId,
        kitchen_station_id: kitchenStationId,
        is_primary: isPrimary,
      })
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/menu");
    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save station routing",
    };
  }
}

/**
 * Remove Menu Item Station Routing
 */
export async function removeMenuItemRoutingAction(
  routingId: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("menu_item_kitchen_stations")
      .delete()
      .eq("id", routingId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/restaurant/menu");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to remove station routing",
    };
  }
}

/**
 * Fetch active hotel staff members with PMS profiles who can deliver food orders
 */
export async function getAssignableDeliveryStaffAction(
  propertyId: string
): Promise<ActionResult<DeliveryStaffOption[]>> {
  try {
    if (!propertyId) {
      return { success: false, error: "Property ID is required" };
    }

    const supabase = await createClient();

    const [{ data: memberships }, { data: staffDir }] = await Promise.all([
      supabase
        .from("property_memberships")
        .select("user_id, status, roles:role_id (code)")
        .eq("property_id", propertyId)
        .eq("status", "active"),
      supabase
        .from("staff_members")
        .select(
          "id, profile_id, first_name, last_name, display_name, email, designation, department:staff_departments(name, department_code)"
        )
        .eq("property_id", propertyId)
        .eq("is_active", true)
        .limit(150),
    ]);

    const EXCLUDED_DELIVERY_ROLES = new Set(["SUPER_ADMIN", "HOTEL_OWNER"]);
    const userIds = [
      ...new Set((memberships || []).map((m) => m.user_id).filter(Boolean)),
    ];
    const excludedUserIds = new Set<string>();
    const roleByUserId = new Map<string, string>();
    for (const m of memberships || []) {
      const code = ((m.roles as unknown as { code?: string } | null)?.code || "STAFF").toUpperCase();
      if (EXCLUDED_DELIVERY_ROLES.has(code)) {
        excludedUserIds.add(m.user_id);
      } else if (!roleByUserId.has(m.user_id)) {
        roleByUserId.set(m.user_id, code);
      }
    }

    const profileIdsFromStaff = [
      ...new Set(
        (staffDir || [])
          .map((s) => s.profile_id)
          .filter((id): id is string => Boolean(id))
      ),
    ];

    const profilesMap = new Map<
      string,
      {
        id: string;
        auth_user_id: string | null;
        full_name: string | null;
        email: string | null;
        is_platform_admin?: boolean | null;
      }
    >();

    if (userIds.length > 0) {
      const { data: memberProfiles } = await supabase
        .from("profiles")
        .select("id, auth_user_id, full_name, email, is_platform_admin")
        .in("auth_user_id", userIds);
      for (const p of memberProfiles || []) {
        profilesMap.set(p.id, p);
      }
    }

    if (profileIdsFromStaff.length > 0) {
      const { data: staffProfiles } = await supabase
        .from("profiles")
        .select("id, auth_user_id, full_name, email, is_platform_admin")
        .in("id", profileIdsFromStaff);
      for (const p of staffProfiles || []) {
        profilesMap.set(p.id, p);
      }
    }

    type StaffDirRow = {
      id: string;
      profile_id?: string | null;
      first_name?: string | null;
      last_name?: string | null;
      display_name?: string | null;
      email?: string | null;
      designation?: string | null;
      department?: { name?: string; department_code?: string } | null;
    };

    const dirByProfileId = new Map<string, StaffDirRow>();
    const dirByEmail = new Map<string, StaffDirRow>();
    for (const s of (staffDir || []) as StaffDirRow[]) {
      if (s.profile_id) dirByProfileId.set(s.profile_id, s);
      if (s.email) dirByEmail.set(s.email.toLowerCase(), s);
    }

    const isTestAccount = (name: string, email: string) => {
      const n = name.toLowerCase();
      const e = email.toLowerCase();
      return (
        n.startsWith("billing-") ||
        n.startsWith("test-") ||
        e.startsWith("billing-") ||
        e.startsWith("test-")
      );
    };

    const options: DeliveryStaffOption[] = [];
    for (const p of profilesMap.values()) {
      // Exclude platform admins and hotel owners from food delivery assignment
      if (p.is_platform_admin) continue;
      if (p.auth_user_id && excludedUserIds.has(p.auth_user_id)) continue;

      const dir =
        dirByProfileId.get(p.id) ||
        (p.email ? dirByEmail.get(p.email.toLowerCase()) : undefined);
      const designationNorm = (dir?.designation || "").trim().toLowerCase();
      if (
        designationNorm === "hotel owner" ||
        designationNorm === "platform super administrator"
      ) {
        continue;
      }

      const fullName =
        dir?.display_name ||
        `${dir?.first_name || ""} ${dir?.last_name || ""}`.trim() ||
        p.full_name ||
        p.email ||
        "Staff Member";
      const email = p.email || dir?.email || "";
      if (isTestAccount(fullName, email)) continue;

      const resolvedRole =
        (p.auth_user_id ? roleByUserId.get(p.auth_user_id) : undefined) || "STAFF";
      if (EXCLUDED_DELIVERY_ROLES.has(resolvedRole)) continue;

      options.push({
        id: p.id,
        fullName,
        email,
        role: resolvedRole,
        departmentCode: dir?.department?.department_code,
        departmentName: dir?.department?.name,
        designation: dir?.designation || undefined,
      });
    }

    options.sort((a, b) => a.fullName.localeCompare(b.fullName));
    return { success: true, data: options };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load delivery staff",
    };
  }
}

/**
 * Assign or clear delivery runner staff for an active restaurant order / kitchen ticket
 */
export async function assignFoodDeliveryStaffAction(
  propertyId: string,
  orderId: string,
  assignedToProfileId: string | null,
  notes?: string
): Promise<ActionResult<{ assigned_to?: string | null; assigned_to_name?: string | null }>> {
  try {
    if (!propertyId || !orderId) {
      return { success: false, error: "Property and order ID are required." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("assign_food_delivery_staff", {
      p_property_id: propertyId,
      p_order_id: orderId,
      p_assigned_to: assignedToProfileId || null,
      p_notes: notes?.trim() || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/kitchen");
    revalidatePath("/restaurant/kds");
    revalidatePath("/restaurant/orders");
    revalidatePath(`/restaurant/orders/${orderId}`);
    revalidatePath("/staff/my-work");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    revalidatePath(`/guest/orders/${orderId}`);

    return {
      success: true,
      data: {
        assigned_to: data?.assigned_to ?? null,
        assigned_to_name: data?.assigned_to_name ?? null,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to assign delivery staff",
    };
  }
}

/**
 * Mark an order as Delivered / Served (usable by assigned staff in My Work or Kitchen/POS staff)
 */
export async function deliverFoodOrderAction(
  propertyId: string,
  orderId: string,
  notes?: string
): Promise<ActionResult<{ order_id: string; status: string }>> {
  try {
    if (!propertyId || !orderId) {
      return { success: false, error: "Property and order ID are required." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("deliver_food_order", {
      p_property_id: propertyId,
      p_order_id: orderId,
      p_notes: notes?.trim() || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/kitchen");
    revalidatePath("/restaurant/kds");
    revalidatePath("/restaurant/orders");
    revalidatePath(`/restaurant/orders/${orderId}`);
    revalidatePath("/restaurant/tables");
    revalidatePath("/staff/my-work");
    revalidatePath("/guest-requests");
    revalidatePath("/guest/orders");
    revalidatePath(`/guest/orders/${orderId}`);
    revalidatePath("/billing");
    revalidatePath("/billing/folios");
    revalidatePath("/front-desk");

    return {
      success: true,
      data: {
        order_id: data?.order_id || orderId,
        status: data?.status || "COMPLETED",
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to mark order delivered",
    };
  }
}
