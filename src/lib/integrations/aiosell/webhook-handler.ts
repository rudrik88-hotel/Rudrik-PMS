/**
 * RUDRIK HOTEL PMS - AIOSELL INBOUND WEBHOOK PROCESSOR
 * Handles OTA bookings, modifications, and cancellations pushed by Aiosell
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AiosellWebhookPayload, AiosellWebhookRoom } from "./types";
import { syncAiosellInventoryNonBlocking } from "./sync";

export interface WebhookProcessResult {
  success: boolean;
  message: string;
  reservationId?: string;
  eventId?: string;
  error?: string;
}

export interface ProcessAiosellWebhookOptions {
  /** Only intended for UI sandbox simulation when property config has not been saved yet */
  allowPropertyFallback?: boolean;
  /** Optional explicit propertyId when running in simulation mode */
  explicitPropertyId?: string;
  /** Trigger outbound real-time inventory push to Aiosell after processing */
  triggerAvailabilitySync?: boolean;
}

export async function processAiosellWebhook(
  supabase: SupabaseClient,
  payload: AiosellWebhookPayload,
  options: ProcessAiosellWebhookOptions = {}
): Promise<WebhookProcessResult> {
  const { action, hotelCode, channel, bookingId, cmBookingId } = payload;

  if (!hotelCode || !bookingId || !action) {
    return {
      success: false,
      message: "Missing required webhook fields (hotelCode, bookingId, action)",
      error: "INVALID_PAYLOAD",
    };
  }

  // 1. Strictly resolve Property by Hotel Code
  let propertyId: string | null = options.explicitPropertyId || null;
  let autoAssignRoom = true;
  let isIntegrationActive = true;

  const { data: config } = await supabase
    .from("aiosell_property_configs")
    .select("property_id, auto_assign_room, is_active")
    .eq("hotel_code", hotelCode)
    .maybeSingle();

  if (config) {
    propertyId = config.property_id;
    autoAssignRoom = config.auto_assign_room !== false;
    isIntegrationActive = config.is_active !== false;
  } else if (!propertyId) {
    const { data: prop } = await supabase
      .from("properties")
      .select("id")
      .or(`property_code.eq.${hotelCode},slug.eq.${hotelCode}`)
      .limit(1)
      .maybeSingle();

    if (prop) {
      propertyId = prop.id;
    } else if (options.allowPropertyFallback) {
      const { data: defaultProp } = await supabase
        .from("properties")
        .select("id")
        .eq("status", "active")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      propertyId = defaultProp?.id || null;
    }
  }

  if (!propertyId) {
    return {
      success: false,
      message: `Property not found for Aiosell hotelCode: ${hotelCode}`,
      error: "UNKNOWN_PROPERTY",
    };
  }

  // 2. Log Inbound Event for 100% Audit & Resiliency
  const { data: eventRecord } = await supabase
    .from("aiosell_webhook_events")
    .insert({
      hotel_code: hotelCode,
      property_id: propertyId,
      action,
      channel: channel || "OTA",
      booking_id: bookingId,
      cm_booking_id: cmBookingId || null,
      payload,
      processing_status: "PENDING",
    })
    .select("id")
    .single();

  const eventId = eventRecord?.id;

  if (!isIntegrationActive) {
    if (eventId) {
      await supabase
        .from("aiosell_webhook_events")
        .update({
          processing_status: "IGNORED",
          error_message: "Aiosell integration is paused for this property.",
          processed_at: new Date().toISOString(),
        })
        .eq("id", eventId);
    }
    return {
      success: false,
      message: `Aiosell integration is paused for hotelCode ${hotelCode}.`,
      error: "INTEGRATION_PAUSED",
      eventId,
    };
  }

  try {
    // 3. Handle Duplicate / Idempotency Check for "book" action
    if (action === "book") {
      const { data: existingRes } = await supabase
        .from("reservations")
        .select("id")
        .eq("property_id", propertyId)
        .or(`confirmation_number.eq.${bookingId},confirmation_number.ilike.%${bookingId}%`)
        .limit(1)
        .maybeSingle();

      if (existingRes) {
        if (eventId) {
          await supabase
            .from("aiosell_webhook_events")
            .update({
              processing_status: "DUPLICATE",
              reservation_id: existingRes.id,
              processed_at: new Date().toISOString(),
            })
            .eq("id", eventId);
        }
        return {
          success: true,
          message: `Booking ${bookingId} already recorded in Rudrik Hotel PMS.`,
          reservationId: existingRes.id,
          eventId,
        };
      }
    }

    let result: WebhookProcessResult;

    if (action === "book") {
      result = await handleBookingCreated(
        supabase,
        propertyId,
        payload,
        autoAssignRoom,
        eventId
      );
    } else if (action === "modify") {
      result = await handleBookingModified(
        supabase,
        propertyId,
        payload,
        autoAssignRoom,
        eventId
      );
    } else if (action === "cancel") {
      result = await handleBookingCancelled(supabase, propertyId, payload, eventId);
    } else {
      if (eventId) {
        await supabase
          .from("aiosell_webhook_events")
          .update({
            processing_status: "IGNORED",
            processed_at: new Date().toISOString(),
          })
          .eq("id", eventId);
      }
      return {
        success: true,
        message: `Action ${action} noted.`,
        eventId,
      };
    }

    // 4. Push updated availability back to Aiosell (non-blocking)
    if (options.triggerAvailabilitySync !== false && payload.checkin && payload.checkout) {
      void syncAiosellInventoryNonBlocking(propertyId, payload.checkin, payload.checkout);
    }

    return result;
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    if (eventId) {
      await supabase
        .from("aiosell_webhook_events")
        .update({
          processing_status: "FAILED",
          error_message: errorMsg,
          processed_at: new Date().toISOString(),
        })
        .eq("id", eventId);
    }
    return {
      success: false,
      message: `Failed to process Aiosell webhook: ${errorMsg}`,
      error: errorMsg,
      eventId,
    };
  }
}

async function resolveRoomTypeForAiosellRoom(
  supabase: SupabaseClient,
  propertyId: string,
  roomPayload?: AiosellWebhookRoom | null
): Promise<string> {
  if (roomPayload?.roomCode) {
    // Prefer exact roomCode + rateplanCode match if rateplanCode provided
    if (roomPayload.rateplanCode) {
      const { data: exactMapping } = await supabase
        .from("aiosell_room_mappings")
        .select("room_type_id")
        .eq("property_id", propertyId)
        .eq("aiosell_room_code", roomPayload.roomCode)
        .eq("aiosell_rateplan_code", roomPayload.rateplanCode)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();

      if (exactMapping?.room_type_id) {
        return exactMapping.room_type_id;
      }
    }

    // Fallback to matching just roomCode
    const { data: roomMapping } = await supabase
      .from("aiosell_room_mappings")
      .select("room_type_id")
      .eq("property_id", propertyId)
      .eq("aiosell_room_code", roomPayload.roomCode)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (roomMapping?.room_type_id) {
      return roomMapping.room_type_id;
    }
  }

  // Fallback to first active room type if unmapped
  const { data: defaultRoomType } = await supabase
    .from("room_types")
    .select("id")
    .eq("property_id", propertyId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  if (!defaultRoomType) {
    throw new Error(`No room types configured for property ${propertyId}`);
  }

  return defaultRoomType.id;
}

async function findFreePhysicalRoomId(
  supabase: SupabaseClient,
  propertyId: string,
  roomTypeId: string,
  checkin: string,
  checkout: string,
  excludeRoomIds: Set<string>
): Promise<string | null> {
  const [{ data: candidateRooms }, { data: conflictingResRooms }] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, room_number")
      .eq("property_id", propertyId)
      .eq("room_type_id", roomTypeId)
      .eq("is_active", true)
      .not("status", "in", '("OUT_OF_ORDER","OUT_OF_SERVICE")')
      .order("room_number", { ascending: true }),
    supabase
      .from("reservation_rooms")
      .select("room_id, reservation:reservations!inner(status)")
      .eq("property_id", propertyId)
      .eq("is_cancelled", false)
      .not("room_id", "is", null)
      .in("reservation.status", ["PENDING", "CONFIRMED", "IN_HOUSE", "CHECKED_IN"])
      .lt("check_in_date", checkout)
      .gt("check_out_date", checkin),
  ]);

  const busyIds = new Set<string>(excludeRoomIds);
  for (const row of conflictingResRooms || []) {
    if (row.room_id) busyIds.add(row.room_id);
  }

  const available = (candidateRooms || []).find((r) => !busyIds.has(r.id));
  return available?.id || null;
}

/**
 * Handle new incoming OTA booking
 */
async function handleBookingCreated(
  supabase: SupabaseClient,
  propertyId: string,
  payload: AiosellWebhookPayload,
  autoAssignRoom: boolean,
  eventId?: string
): Promise<WebhookProcessResult> {
  const { guest, rooms, amount, channel, bookingId, cmBookingId, checkin, checkout } = payload;

  if (!checkin || !checkout) {
    throw new Error("Missing check-in or check-out date in booking payload");
  }

  // A. Find or Create Guest
  const firstName = guest?.firstName?.trim() || "Guest";
  const lastName = guest?.lastName?.trim() || (guest?.firstName ? "OTA" : "Guest");
  const email = guest?.email?.trim() || null;
  const phone = guest?.phone?.trim() || null;

  let guestId: string;
  let existingGuestQuery = supabase
    .from("guests")
    .select("id")
    .eq("property_id", propertyId);

  if (phone) {
    existingGuestQuery = existingGuestQuery.eq("phone", phone);
  } else if (email) {
    existingGuestQuery = existingGuestQuery.eq("email", email);
  } else {
    existingGuestQuery = existingGuestQuery.eq("first_name", firstName).eq("last_name", lastName);
  }

  const { data: matchedGuest } = await existingGuestQuery.limit(1).maybeSingle();

  if (matchedGuest) {
    guestId = matchedGuest.id;
  } else {
    const { data: newGuest, error: guestErr } = await supabase
      .from("guests")
      .insert({
        property_id: propertyId,
        first_name: firstName,
        last_name: lastName,
        email,
        phone,
        status: "active",
        notes: `Guest registered via Aiosell Channel Manager (${channel || "OTA"}). Ref: ${bookingId}`,
      })
      .select("id")
      .single();

    if (guestErr || !newGuest) {
      throw new Error(`Failed to create guest record: ${guestErr?.message || "Unknown error"}`);
    }
    guestId = newGuest.id;
  }

  // B. Normalize requested rooms (support multi-room payloads)
  const roomEntries: AiosellWebhookRoom[] =
    rooms && rooms.length > 0 ? rooms : [{ roomCode: "", rateplanCode: "" }];

  const totalAdults = roomEntries.reduce((sum, r) => sum + (r.occupancy?.adults || 1), 0);
  const totalChildren = roomEntries.reduce((sum, r) => sum + (r.occupancy?.children || 0), 0);

  // C. Create Reservation Record
  const confirmationNumber = `OTA-${channel ? channel.slice(0, 3).toUpperCase() : "CM"}-${bookingId}`;
  const totalAmount = amount?.amountAfterTax || 0;
  const currency = amount?.currency || "INR";

  const { data: newReservation, error: resErr } = await supabase
    .from("reservations")
    .insert({
      property_id: propertyId,
      confirmation_number: confirmationNumber,
      status: "CONFIRMED",
      booking_source: "OTA",
      check_in_date: checkin,
      check_out_date: checkout,
      adults: totalAdults,
      children: totalChildren,
      primary_guest_id: guestId,
      total_amount: totalAmount,
      currency,
      special_requests:
        payload.specialRequests ||
        `Booked via ${channel || "OTA"}. Channel Booking ID: ${bookingId}`,
      internal_notes: `Aiosell Channel Manager Sync. Channel: ${channel || "OTA"}, Booking ID: ${bookingId}, CM ID: ${cmBookingId || "N/A"}.`,
    })
    .select("id")
    .single();

  if (resErr || !newReservation) {
    throw new Error(`Failed to insert reservation: ${resErr?.message || "Unknown error"}`);
  }

  const reservationId = newReservation.id;

  // D. Resolve room types & assign conflict-free physical rooms when autoAssignRoom is enabled
  const nights = Math.max(
    1,
    Math.round(
      (new Date(checkout).getTime() - new Date(checkin).getTime()) / (1000 * 60 * 60 * 24)
    )
  );
  const perRoomTotal = Math.round((totalAmount / roomEntries.length) * 100) / 100;
  const perRoomNightly = Math.round((perRoomTotal / nights) * 100) / 100;
  const usedPhysicalRoomIds = new Set<string>();

  const reservationRoomsToInsert: Array<{
    reservation_id: string;
    property_id: string;
    room_type_id: string;
    room_id: string | null;
    check_in_date: string;
    check_out_date: string;
    adults: number;
    children: number;
    nightly_rate: number;
    total_amount: number;
    currency: string;
  }> = [];
  for (const roomEntry of roomEntries) {
    const resolvedTypeId = await resolveRoomTypeForAiosellRoom(supabase, propertyId, roomEntry);
    let assignedRoomId: string | null = null;

    if (autoAssignRoom) {
      assignedRoomId = await findFreePhysicalRoomId(
        supabase,
        propertyId,
        resolvedTypeId,
        checkin,
        checkout,
        usedPhysicalRoomIds
      );
      if (assignedRoomId) {
        usedPhysicalRoomIds.add(assignedRoomId);
      }
    }

    reservationRoomsToInsert.push({
      reservation_id: reservationId,
      property_id: propertyId,
      room_type_id: resolvedTypeId,
      room_id: assignedRoomId,
      check_in_date: checkin,
      check_out_date: checkout,
      adults: roomEntry.occupancy?.adults || 1,
      children: roomEntry.occupancy?.children || 0,
      nightly_rate: perRoomNightly,
      total_amount: perRoomTotal,
      currency,
    });
  }

  const { error: rrErr } = await supabase
    .from("reservation_rooms")
    .insert(reservationRoomsToInsert);

  if (rrErr) {
    await supabase.from("reservations").delete().eq("id", reservationId);
    throw new Error(`Failed to allocate reservation rooms: ${rrErr.message}`);
  }

  // E. Update Webhook Event Log with created Reservation ID
  if (eventId) {
    await supabase
      .from("aiosell_webhook_events")
      .update({
        processing_status: "PROCESSED",
        reservation_id: reservationId,
        processed_at: new Date().toISOString(),
      })
      .eq("id", eventId);
  }

  return {
    success: true,
    message: `Reservation ${confirmationNumber} created successfully in Rudrik Hotel PMS.`,
    reservationId,
    eventId,
  };
}

/**
 * Handle incoming reservation modification
 */
async function handleBookingModified(
  supabase: SupabaseClient,
  propertyId: string,
  payload: AiosellWebhookPayload,
  autoAssignRoom: boolean,
  eventId?: string
): Promise<WebhookProcessResult> {
  const { bookingId, checkin, checkout, amount } = payload;

  const { data: res } = await supabase
    .from("reservations")
    .select("id")
    .eq("property_id", propertyId)
    .or(`confirmation_number.ilike.%${bookingId}%`)
    .limit(1)
    .maybeSingle();

  if (!res) {
    return await handleBookingCreated(supabase, propertyId, payload, autoAssignRoom, eventId);
  }

  const reservationId = res.id;
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (checkin) updates.check_in_date = checkin;
  if (checkout) updates.check_out_date = checkout;
  if (amount?.amountAfterTax != null) updates.total_amount = amount.amountAfterTax;

  await supabase.from("reservations").update(updates).eq("id", reservationId);

  const roomUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (checkin) roomUpdates.check_in_date = checkin;
  if (checkout) roomUpdates.check_out_date = checkout;
  if (amount?.amountAfterTax != null) roomUpdates.total_amount = amount.amountAfterTax;

  await supabase.from("reservation_rooms").update(roomUpdates).eq("reservation_id", reservationId);

  if (eventId) {
    await supabase
      .from("aiosell_webhook_events")
      .update({
        processing_status: "PROCESSED",
        reservation_id: reservationId,
        processed_at: new Date().toISOString(),
      })
      .eq("id", eventId);
  }

  return {
    success: true,
    message: `Reservation for OTA Ref ${bookingId} successfully updated.`,
    reservationId,
    eventId,
  };
}

/**
 * Handle incoming reservation cancellation
 */
async function handleBookingCancelled(
  supabase: SupabaseClient,
  propertyId: string,
  payload: AiosellWebhookPayload,
  eventId?: string
): Promise<WebhookProcessResult> {
  const { bookingId, cancellationReason, channel } = payload;

  const { data: res } = await supabase
    .from("reservations")
    .select("id, check_in_date, check_out_date")
    .eq("property_id", propertyId)
    .or(`confirmation_number.ilike.%${bookingId}%`)
    .limit(1)
    .maybeSingle();

  if (!res) {
    if (eventId) {
      await supabase
        .from("aiosell_webhook_events")
        .update({
          processing_status: "IGNORED",
          error_message: `No matching reservation found for OTA Ref ${bookingId}`,
          processed_at: new Date().toISOString(),
        })
        .eq("id", eventId);
    }
    return {
      success: true,
      message: `Reservation with OTA Ref ${bookingId} not found, marked as noted.`,
      eventId,
    };
  }

  const reservationId = res.id;

  await supabase
    .from("reservations")
    .update({
      status: "CANCELLED",
      cancelled_at: new Date().toISOString(),
      cancellation_reason: cancellationReason || `Cancelled by guest on ${channel || "OTA"}`,
      updated_at: new Date().toISOString(),
    })
    .eq("id", reservationId);

  await supabase
    .from("reservation_rooms")
    .update({
      is_cancelled: true,
      updated_at: new Date().toISOString(),
    })
    .eq("reservation_id", reservationId);

  if (eventId) {
    await supabase
      .from("aiosell_webhook_events")
      .update({
        processing_status: "PROCESSED",
        reservation_id: reservationId,
        processed_at: new Date().toISOString(),
      })
      .eq("id", eventId);
  }

  // Trigger sync for the booking's actual dates even if cancel webhook omitted checkin/checkout
  if (!payload.checkin && res.check_in_date && res.check_out_date) {
    void syncAiosellInventoryNonBlocking(propertyId, res.check_in_date, res.check_out_date);
  }

  return {
    success: true,
    message: `Reservation ${bookingId} cancelled and room released.`,
    reservationId,
    eventId,
  };
}
