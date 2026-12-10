"use server";

import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { hashToken } from "@/lib/guest-portal/types";
import {
  ServiceRequestCategory,
  ServiceRequestPriority,
} from "./types";
import {
  hasGuestRequestPermission,
  GuestRequestPermission,
} from "./permissions";
import {
  issueInventoryItemsAction,
  type IssueInventoryItemEntry,
} from "@/lib/inventory/actions";

const GUEST_SESSION_COOKIE_NAME = "stayhub_guest_session";

/**
 * Server-side authorization check for staff operations on guest service requests
 */
async function checkStaffAuth(
  propertyId: string,
  requiredPermission?: GuestRequestPermission
): Promise<{ error?: string; userId?: string; userEmail?: string; roleCode?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Authentication required. Please sign in." };
  }

  const { data: membership } = await supabase
    .from("property_memberships")
    .select("role:roles(code), status")
    .eq("property_id", propertyId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .single();

  if (!membership || !membership.role) {
    return { error: "Access denied: No active membership for this property." };
  }

  const roleCode = (membership.role as unknown as { code: string })?.code;

  if (requiredPermission && !hasGuestRequestPermission(roleCode, requiredPermission)) {
    return {
      error: `Access denied. Your role (${roleCode}) lacks '${requiredPermission}' permission.`,
    };
  }

  return { userId: user.id, userEmail: user.email, roleCode };
}

// ------------------------------------------------------------
// GUEST ACTIONS
// ------------------------------------------------------------

export interface CreateGuestServiceRequestInput {
  category: ServiceRequestCategory;
  requestType: string;
  title: string;
  description?: string;
  priority?: ServiceRequestPriority;
}

/**
 * Submit service request from verified guest portal session
 */
export async function createGuestServiceRequestAction(
  input: CreateGuestServiceRequestInput
) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(GUEST_SESSION_COOKIE_NAME);

  if (!sessionCookie || !sessionCookie.value) {
    return {
      success: false,
      error: "No active guest session found. Please scan your room QR code.",
    };
  }

  const supabase = await createClient();
  const sessionTokenHash = hashToken(sessionCookie.value);

  const { data, error } = await supabase.rpc("create_guest_service_request", {
    p_session_token_hash: sessionTokenHash,
    p_category: input.category,
    p_request_type: input.requestType,
    p_title: input.title,
    p_description: input.description || null,
    p_priority: input.priority || "MEDIUM",
  });

  if (error || !data?.success) {
    return {
      success: false,
      error: error?.message || data?.error || "Failed to submit request.",
    };
  }

  revalidatePath("/guest/requests");
  revalidatePath("/guest/services");
  revalidatePath("/guest-requests");

  return {
    success: true,
    requestId: data.request_id,
    propertyId: data.property_id,
    roomNumber: data.room_number,
    guestName: data.guest_name,
    title: data.title,
    status: data.status,
    category: data.category,
    description: data.description,
    priority: data.priority,
  };
}

/**
 * Cancel own service request from guest portal
 */
export async function cancelGuestServiceRequestAction(
  requestId: string,
  reason?: string
) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(GUEST_SESSION_COOKIE_NAME);

  if (!sessionCookie || !sessionCookie.value) {
    return {
      success: false,
      error: "No active guest session found.",
    };
  }

  const supabase = await createClient();
  const sessionTokenHash = hashToken(sessionCookie.value);

  const { data, error } = await supabase.rpc("cancel_guest_service_request", {
    p_session_token_hash: sessionTokenHash,
    p_request_id: requestId,
    p_reason: reason || null,
  });

  if (error || !data?.success) {
    return {
      success: false,
      error: error?.message || data?.error || "Failed to cancel request.",
    };
  }

  revalidatePath("/guest/requests");
  revalidatePath(`/guest/requests/${requestId}`);
  revalidatePath("/guest-requests");
  revalidatePath(`/guest-requests/${requestId}`);
  return { success: true };
}

/**
 * Add a follow-up message / note from guest portal
 */
export async function addGuestServiceRequestFollowUpAction(
  requestId: string,
  note: string
) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(GUEST_SESSION_COOKIE_NAME);

  if (!sessionCookie || !sessionCookie.value) {
    return {
      success: false,
      error: "No active guest session found.",
    };
  }

  if (!note || !note.trim()) {
    return {
      success: false,
      error: "Note cannot be empty.",
    };
  }

  const supabase = await createClient();
  const sessionTokenHash = hashToken(sessionCookie.value);

  const { data, error } = await supabase.rpc("add_guest_service_request_follow_up", {
    p_session_token_hash: sessionTokenHash,
    p_request_id: requestId,
    p_note: note.trim(),
  });

  if (error || !data?.success) {
    return {
      success: false,
      error: error?.message || data?.error || "Failed to send follow-up note.",
    };
  }

  revalidatePath(`/guest/requests/${requestId}`);
  revalidatePath("/guest/requests");
  revalidatePath("/guest-requests");
  revalidatePath(`/guest-requests/${requestId}`);
  revalidatePath("/housekeeping");
  revalidatePath("/maintenance");
  revalidatePath("/dashboard");

  return { success: true, eventId: data.event_id };
}

// ------------------------------------------------------------
// GUEST LIVE POLLING (secure — reads httpOnly session cookie server-side)
// Direct realtime on guest_service_requests is RLS-blocked for anon guests,
// so the guest UI polls this action. Returns only guest-safe fields.
// ------------------------------------------------------------
export async function getGuestRequestLiveStatusAction(requestId: string) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(GUEST_SESSION_COOKIE_NAME);
  if (!sessionCookie?.value) return { success: false as const, error: "No guest session." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_guest_service_request_detail", {
    p_session_token_hash: hashToken(sessionCookie.value),
    p_request_id: requestId,
  });

  if (error || !data?.success || !data.request) {
    return { success: false as const, error: error?.message || data?.error || "Not found." };
  }

  const r = data.request as {
    status: string;
    guest_visible_notes?: string | null;
    assigned_staff_name?: string | null;
    assigned_department?: string | null;
    events?: {
      id?: string;
      event_type?: string;
      from_status?: string | null;
      to_status?: string;
      actor_type?: string;
      actor_name?: string | null;
      event_note?: string | null;
      created_at?: string;
    }[];
  };
  return {
    success: true as const,
    status: r.status,
    guest_visible_notes: r.guest_visible_notes ?? null,
    assigned_staff_name: r.assigned_staff_name ?? null,
    assigned_department: r.assigned_department ?? null,
    eventCount: r.events?.length ?? 0,
    lastEvent: r.events?.[r.events.length - 1]?.to_status ?? null,
    events: r.events ?? [],
  };
}

// ------------------------------------------------------------
// STAFF ACTIONS
// ------------------------------------------------------------

export async function staffAcknowledgeGuestRequestAction(
  propertyId: string,
  requestId: string,
  notes?: string
) {
  const auth = await checkStaffAuth(propertyId, "GUEST_REQUEST_UPDATE");
  if (auth.error) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "staff_acknowledge_guest_request",
    {
      p_property_id: propertyId,
      p_request_id: requestId,
      p_notes: notes || null,
    }
  );

  if (error || !data?.success) {
    // Direct database update fallback
    const { error: updateError } = await supabase
      .from("guest_service_requests")
      .update({
        status: "ACKNOWLEDGED",
        acknowledged_at: new Date().toISOString(),
        staff_notes: notes || undefined,
        updated_at: new Date().toISOString(),
      })
      .eq("id", requestId)
      .eq("property_id", propertyId);

    if (updateError) {
      return {
        success: false,
        error: error?.message || data?.error || updateError.message || "Failed to accept request.",
      };
    }
  }

  revalidatePath("/guest-requests");
  revalidatePath(`/guest-requests/${requestId}`);
  revalidatePath("/housekeeping");
  revalidatePath("/maintenance");
  revalidatePath("/dashboard");
  return { success: true };
}

export const staffAcceptGuestRequestAction = staffAcknowledgeGuestRequestAction;

/**
 * Universal Accept action for both Food Orders and Service Requests
 */
export async function staffAcceptOperationalAlertAction(
  propertyId: string,
  alertId: string,
  alertType?: "SERVICE_REQUEST" | "FOOD_ORDER"
) {
  const supabase = await createClient();

  // Check if this ID belongs to a restaurant_order directly
  const { data: orderRow } = await supabase
    .from("restaurant_orders")
    .select("id, order_number, status")
    .eq("id", alertId)
    .eq("property_id", propertyId)
    .maybeSingle();

  if (alertType === "FOOD_ORDER" || orderRow) {
    try {
      const { data, error } = await supabase.rpc("create_or_fire_kitchen_ticket", {
        p_order_id: alertId,
        p_property_id: propertyId,
        p_priority: "NORMAL",
      });

      if (error) {
        console.error("KDS firing error on accept:", error);
      }

      // Acknowledge any companion Food Order service request so it stops alerting
      if (orderRow?.order_number) {
        await supabase
          .from("guest_service_requests")
          .update({
            status: "ACKNOWLEDGED",
            acknowledged_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("property_id", propertyId)
          .eq("category", "ROOM_SERVICE")
          .eq("status", "SUBMITTED")
          .ilike("title", `Food Order #${orderRow.order_number}%`);
      }

      revalidatePath("/kitchen");
      revalidatePath("/restaurant/kds");
      revalidatePath("/restaurant/orders");
      revalidatePath(`/restaurant/orders/${alertId}`);
      revalidatePath("/guest-requests");
      revalidatePath("/guest/orders");
      revalidatePath("/pos");
      return { success: true, data };
    } catch (err) {
      console.error("Failed to accept food order:", err);
      return { success: false, error: err instanceof Error ? err.message : "Failed to accept food order." };
    }
  }

  // Otherwise handle as guest_service_requests record
  const ackRes = await staffAcknowledgeGuestRequestAction(propertyId, alertId);

  // If this service request is a companion Food Order notification, ensure its KDS ticket is fired too
  const { data: reqRow } = await supabase
    .from("guest_service_requests")
    .select("category, title")
    .eq("id", alertId)
    .eq("property_id", propertyId)
    .maybeSingle();

  if (reqRow?.category === "ROOM_SERVICE" && reqRow.title?.startsWith("Food Order #")) {
    const orderNumMatch = reqRow.title.match(/Food Order #([^\s(]+)/i);
    if (orderNumMatch?.[1]) {
      const { data: linkedOrder } = await supabase
        .from("restaurant_orders")
        .select("id")
        .eq("property_id", propertyId)
        .eq("order_number", orderNumMatch[1])
        .maybeSingle();

      if (linkedOrder?.id) {
        await supabase.rpc("create_or_fire_kitchen_ticket", {
          p_order_id: linkedOrder.id,
          p_property_id: propertyId,
          p_priority: "NORMAL",
        });
        revalidatePath("/kitchen");
        revalidatePath("/restaurant/kds");
      }
    }
  }

  return ackRes;
}

export async function staffAssignGuestRequestAction(
  propertyId: string,
  requestId: string,
  assignedTo?: string,
  assignedDepartment?: string,
  notes?: string
) {
  const auth = await checkStaffAuth(propertyId, "GUEST_REQUEST_ASSIGN");
  if (auth.error) return { success: false, error: auth.error };

  const supabase = await createClient();

  if (assignedTo) {
    // 1. Check if staff member exists in staff_members directory for this property
    const { data: staffMember } = await supabase
      .from("staff_members")
      .select("id")
      .eq("property_id", propertyId)
      .or(`id.eq.${assignedTo},profile_id.eq.${assignedTo}`)
      .eq("is_active", true)
      .maybeSingle();

    if (!staffMember) {
      // 2. Check direct property membership
      const { data: targetMem } = await supabase
        .from("property_memberships")
        .select("id")
        .eq("property_id", propertyId)
        .eq("user_id", assignedTo)
        .eq("status", "active")
        .maybeSingle();

      if (!targetMem) {
        // 3. Check profile auth_user_id membership
        const { data: profile } = await supabase
          .from("profiles")
          .select("auth_user_id")
          .eq("id", assignedTo)
          .maybeSingle();

        if (profile) {
          const { data: mem } = await supabase
            .from("property_memberships")
            .select("id")
            .eq("property_id", propertyId)
            .eq("user_id", profile.auth_user_id)
            .eq("status", "active")
            .maybeSingle();

          if (!mem) {
            return {
              success: false,
              error: "Cannot assign request: Target staff member does not have active membership or staff record for this property.",
            };
          }
        }
      }
    }
  }

  const { data, error } = await supabase.rpc("staff_assign_guest_request", {
    p_property_id: propertyId,
    p_request_id: requestId,
    p_assigned_to: assignedTo || null,
    p_assigned_department: assignedDepartment || null,
    p_notes: notes || null,
  });

  if (error || !data?.success) {
    return {
      success: false,
      error: error?.message || data?.error || "Failed to assign request.",
    };
  }

  revalidatePath("/guest-requests");
  revalidatePath(`/guest-requests/${requestId}`);
  return { success: true };
}

async function isRequestAssignedToUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
  propertyId: string,
  assignedTo: string | null | undefined,
  userId: string,
  userEmail?: string,
  roleCode?: string
): Promise<boolean> {
  const isManager = ["SUPER_ADMIN", "HOTEL_OWNER", "GENERAL_MANAGER", "FRONT_DESK", "RECEPTIONIST"].includes(
    roleCode || ""
  );
  if (isManager) return true;
  if (!assignedTo) return true;
  if (assignedTo === userId) return true;

  const effectiveEmail = (userEmail || "").toLowerCase().trim();

  // Run initial queries in parallel in a single round trip
  const [profRes, targetStaffRes, targetProfileRes] = await Promise.all([
    supabase.from("profiles").select("id, email").eq("auth_user_id", userId).maybeSingle(),
    supabase.from("staff_members").select("id, profile_id, email").eq("id", assignedTo).maybeSingle(),
    supabase.from("profiles").select("id, auth_user_id, email").eq("id", assignedTo).maybeSingle(),
  ]);

  const profileId = profRes.data?.id;
  const userProfileEmail = (profRes.data?.email || effectiveEmail).toLowerCase().trim();

  if (profileId && assignedTo === profileId) return true;

  const targetStaff = targetStaffRes.data;
  if (targetStaff) {
    if (targetStaff.profile_id && (targetStaff.profile_id === profileId || targetStaff.profile_id === userId)) {
      return true;
    }
    if (userProfileEmail && targetStaff.email && targetStaff.email.toLowerCase().trim() === userProfileEmail) {
      return true;
    }
  }

  const targetProfile = targetProfileRes.data;
  if (targetProfile) {
    if (targetProfile.auth_user_id && targetProfile.auth_user_id === userId) {
      return true;
    }
    if (userProfileEmail && targetProfile.email && targetProfile.email.toLowerCase().trim() === userProfileEmail) {
      return true;
    }
  }

  // Fallback check on staff_members for this user
  if (profileId || userProfileEmail) {
    const orConditions: string[] = [`profile_id.eq.${userId}`, `id.eq.${userId}`];
    if (profileId) orConditions.push(`profile_id.eq.${profileId}`);
    if (userProfileEmail) orConditions.push(`email.eq.${userProfileEmail}`);

    const { data: myStaffRecords } = await supabase
      .from("staff_members")
      .select("id")
      .eq("property_id", propertyId)
      .or(orConditions.join(","));

    if (myStaffRecords?.some((s: { id: string }) => s.id === assignedTo)) {
      return true;
    }
  }

  return false;
}

export async function staffStartGuestRequestAction(
  propertyId: string,
  requestId: string,
  notes?: string
) {
  const auth = await checkStaffAuth(propertyId, "GUEST_REQUEST_UPDATE");
  if (auth.error) return { success: false, error: auth.error };

  const supabase = await createClient();

  const { data: req, error: reqErr } = await supabase
    .from("guest_service_requests")
    .select("id, property_id, assigned_to, status")
    .eq("id", requestId)
    .eq("property_id", propertyId)
    .maybeSingle();

  if (reqErr || !req) {
    return { success: false, error: "Guest service request not found for this property." };
  }

  const isAssigned = await isRequestAssignedToUser(
    supabase,
    propertyId,
    req.assigned_to,
    auth.userId!,
    auth.userEmail,
    auth.roleCode
  );

  if (!isAssigned) {
    return { success: false, error: "Access denied: This request is assigned to another staff member." };
  }

  const { data, error } = await supabase.rpc("staff_start_guest_request", {
    p_property_id: propertyId,
    p_request_id: requestId,
    p_notes: notes || null,
  });

  if (error || !data?.success) {
    return {
      success: false,
      error: error?.message || data?.error || "Failed to start request.",
    };
  }

  revalidatePath("/guest-requests");
  revalidatePath(`/guest-requests/${requestId}`);
  return { success: true };
}

export async function staffCompleteGuestRequestAction(
  propertyId: string,
  requestId: string,
  guestNotes?: string,
  staffNotes?: string,
  inventoryItems?: IssueInventoryItemEntry[]
) {
  const auth = await checkStaffAuth(propertyId, "GUEST_REQUEST_COMPLETE");
  if (auth.error) return { success: false, error: auth.error };

  const supabase = await createClient();

  const { data: req, error: reqErr } = await supabase
    .from("guest_service_requests")
    .select("id, property_id, assigned_to, status, stay_id, room_id, guest_id, title")
    .eq("id", requestId)
    .eq("property_id", propertyId)
    .maybeSingle();

  if (reqErr || !req) {
    return { success: false, error: "Guest service request not found for this property." };
  }

  const isAssigned = await isRequestAssignedToUser(
    supabase,
    propertyId,
    req.assigned_to,
    auth.userId!,
    auth.userEmail,
    auth.roleCode
  );

  if (!isAssigned) {
    return { success: false, error: "Access denied: You can only complete requests assigned to you." };
  }

  const validItems = (inventoryItems || []).filter((i) => i.itemId && Number(i.quantity) > 0);
  if (validItems.length > 0) {
    const issueRes = await issueInventoryItemsAction({
      propertyId,
      items: validItems,
      stayId: req.stay_id,
      roomId: req.room_id,
      guestId: req.guest_id,
      guestRequestId: req.id,
      notes: `Dispatched with guest request: ${req.title}`,
    });
    if (!issueRes.success) {
      return { success: false, error: issueRes.error || "Failed to issue inventory items." };
    }
  }

  const { data, error } = await supabase.rpc("staff_complete_guest_request", {
    p_property_id: propertyId,
    p_request_id: requestId,
    p_guest_notes: guestNotes || null,
    p_staff_notes: staffNotes || null,
  });

  if (error || !data?.success) {
    return {
      success: false,
      error: error?.message || data?.error || "Failed to complete request.",
    };
  }

  revalidatePath("/guest-requests");
  revalidatePath(`/guest-requests/${requestId}`);
  revalidatePath("/inventory");
  return { success: true };
}

export async function staffCancelGuestRequestAction(
  propertyId: string,
  requestId: string,
  reason?: string
) {
  const auth = await checkStaffAuth(propertyId, "GUEST_REQUEST_CANCEL");
  if (auth.error) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("staff_cancel_guest_request", {
    p_property_id: propertyId,
    p_request_id: requestId,
    p_reason: reason || null,
  });

  if (error || !data?.success) {
    return {
      success: false,
      error: error?.message || data?.error || "Failed to cancel request.",
    };
  }

  revalidatePath("/guest-requests");
  revalidatePath(`/guest-requests/${requestId}`);
  return { success: true };
}

export async function staffRejectGuestRequestAction(
  propertyId: string,
  requestId: string,
  reason?: string
) {
  const auth = await checkStaffAuth(propertyId, "GUEST_REQUEST_UPDATE");
  if (auth.error) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("staff_reject_guest_request", {
    p_property_id: propertyId,
    p_request_id: requestId,
    p_reason: reason || null,
  });

  if (error || !data?.success) {
    return {
      success: false,
      error: error?.message || data?.error || "Failed to reject request.",
    };
  }

  revalidatePath("/guest-requests");
  revalidatePath(`/guest-requests/${requestId}`);
  return { success: true };
}
