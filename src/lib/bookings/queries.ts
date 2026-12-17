// ============================================================
// STAYHUB RESERVATION & BOOKING QUERIES (Phase 7)
// ============================================================

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  Reservation,
  ReservationAdvancePayment,
  BookingKPIStats,
  BookingFilterOptions,
  RoomTypeAvailability,
} from "./types";
import {
  calculateStayRateSummary,
  fetchRoomRateOverrides,
} from "@/lib/rooms/pricing";
import { getTodayIST } from "@/lib/utils/ist-date";

interface RawReservationRow {
  id: string;
  property_id: string;
  confirmation_number: string;
  status: Reservation["status"];
  booking_source: Reservation["booking_source"];
  booked_at: string;
  check_in_date: string;
  check_out_date: string;
  adults: number;
  children: number;
  special_requests: string | null;
  internal_notes: string | null;
  primary_guest_id: string;
  total_amount: number | string;
  advance_paid?: number | string | null;
  advance_retained?: number | string | null;
  advance_refunded?: number | string | null;
  currency: string;
  cancellation_reason: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  primary_guest?: {
    id: string;
    property_id: string;
    first_name: string;
    last_name: string;
    email: string | null;
    phone: string | null;
    country_code: string | null;
    nationality: string | null;
    date_of_birth: string | null;
    notes: string | null;
    status: string;
    created_at: string;
    updated_at: string;
  };
  reservation_rooms?: {
    id: string;
    reservation_id: string;
    property_id: string;
    room_type_id: string;
    room_id: string | null;
    check_in_date: string;
    check_out_date: string;
    is_cancelled: boolean;
    adults: number;
    children: number;
    nightly_rate: number | string;
    total_amount: number | string;
    currency: string;
    created_at: string;
    updated_at: string;
    room_type?: {
      name: string;
      code: string;
    };
    room?: {
      room_number: string;
      room_name: string | null;
    };
    stays?: {
      id: string;
      status: "EXPECTED" | "CHECKED_IN" | "CHECKED_OUT" | "NO_SHOW" | "CANCELLED";
      actual_check_in_at: string | null;
      actual_check_out_at: string | null;
      room_id: string;
    }[];
  }[];
  reservation_advance_payments?: {
    id: string;
    property_id: string;
    reservation_id: string;
    transferred_folio_payment_id: string | null;
    payment_reference: string;
    payment_method: string;
    amount: number | string;
    refunded_amount: number | string;
    retained_amount: number | string;
    currency: string;
    status: ReservationAdvancePayment["status"];
    received_at: string;
    received_by: string | null;
    refunded_at: string | null;
    refunded_by: string | null;
    refund_method: string | null;
    refund_reason: string | null;
    notes: string | null;
    created_at: string;
    updated_at: string;
  }[];
}

/**
 * Fetch paginated, filtered, searched reservations for the active property
 * NOTE: explicit column list (no SELECT *) to keep mobile payloads small.
 */
export async function fetchBookings(
  supabase: SupabaseClient,
  propertyId: string,
  options: BookingFilterOptions = {}
): Promise<{ reservations: Reservation[]; total: number; page: number; pageSize: number }> {
  const page = options.page || 1;
  const pageSize = options.pageSize || 10;
  const offset = (page - 1) * pageSize;

  let query = supabase
    .from("reservations")
    .select(
      `
      id, property_id, confirmation_number, status, booking_source,
      booked_at, check_in_date, check_out_date, adults, children,
      total_amount, advance_paid, advance_retained, advance_refunded,
      currency, primary_guest_id, created_at,
      primary_guest:guests(id, first_name, last_name, email, phone),
      reservation_rooms(
        id, room_type_id, room_id, check_in_date, check_out_date,
        is_cancelled, adults, children, nightly_rate, total_amount, currency,
        room_type:room_types(name, code),
        room:rooms(room_number, room_name),
        stays:stays(id, status, actual_check_in_at, actual_check_out_at, room_id)
      )
    `,
      { count: "exact" }
    )
    .eq("property_id", propertyId);

  // Status Filter
  if (options.status && options.status !== "ALL") {
    query = query.eq("status", options.status);
  }

  // Booking Source Filter
  if (options.bookingSource && options.bookingSource !== "ALL") {
    query = query.eq("booking_source", options.bookingSource);
  }

  // Date Range Presets
  let todayStr: string;
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    todayStr = formatter.format(new Date());
  } catch {
    const d = new Date();
    todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  if (options.datePreset === "TODAY") {
    query = query.or(`check_in_date.eq.${todayStr},check_out_date.eq.${todayStr}`);
  } else if (options.datePreset === "TOMORROW") {
    const [y, m, d] = todayStr.split("-").map(Number);
    const tomorrow = new Date(y, m - 1, d + 1);
    const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
    query = query.or(`check_in_date.eq.${tomorrowStr},check_out_date.eq.${tomorrowStr}`);
  } else if (options.datePreset === "NEXT_7_DAYS") {
    const [y, m, d] = todayStr.split("-").map(Number);
    const nextWeek = new Date(y, m - 1, d + 7);
    const nextWeekStr = `${nextWeek.getFullYear()}-${String(nextWeek.getMonth() + 1).padStart(2, "0")}-${String(nextWeek.getDate()).padStart(2, "0")}`;
    query = query.gte("check_in_date", todayStr).lte("check_in_date", nextWeekStr);
  } else if (options.datePreset === "NEXT_30_DAYS") {
    const [y, m, d] = todayStr.split("-").map(Number);
    const nextMonth = new Date(y, m - 1, d + 30);
    const nextMonthStr = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}-${String(nextMonth.getDate()).padStart(2, "0")}`;
    query = query.gte("check_in_date", todayStr).lte("check_in_date", nextMonthStr);
  } else if (options.datePreset === "CUSTOM" && options.startDate && options.endDate) {
    query = query.gte("check_in_date", options.startDate).lte("check_out_date", options.endDate);
  }

  // Search Filter
  if (options.search && options.search.trim()) {
    const term = options.search.trim();
    query = query.ilike("confirmation_number", `%${term}%`);
  }

  // Ordering and pagination
  query = query.order("check_in_date", { ascending: false }).range(offset, offset + pageSize - 1);

  const { data, count, error } = await query;
  if (error) {
    console.error("fetchBookings error:", error);
    throw new Error(`Failed to load reservations: ${error.message}`);
  }

  const rawRows = (data as unknown as RawReservationRow[]) || [];
  const reservations: Reservation[] = rawRows.map((r) => {
    const checkIn = new Date(r.check_in_date);
    const checkOut = new Date(r.check_out_date);
    const nights = Math.max(1, Math.round((checkOut.getTime() - checkIn.getTime()) / 86400000));

    return {
      ...r,
      total_amount: Number(r.total_amount),
      advance_paid: Number(r.advance_paid ?? 0),
      advance_retained: Number(r.advance_retained ?? 0),
      advance_refunded: Number(r.advance_refunded ?? 0),
      nights,
      rooms: (r.reservation_rooms || []).map((rr) => {
        const stayRecord = rr.stays && rr.stays.length > 0 ? rr.stays[0] : null;
        return {
          ...rr,
          nightly_rate: Number(rr.nightly_rate),
          total_amount: Number(rr.total_amount),
          room_type_name: rr.room_type?.name,
          room_type_code: rr.room_type?.code,
          room_number: rr.room?.room_number,
          room_name: rr.room?.room_name,
          stay: stayRecord,
        };
      }),
    };
  });

  return {
    reservations,
    total: count || 0,
    page,
    pageSize,
  };
}

/**
 * Fetch a single reservation by ID with full guest and room associations
 */
export async function fetchBookingById(
  supabase: SupabaseClient,
  propertyId: string,
  bookingId: string
): Promise<Reservation | null> {
  const { data, error } = await supabase
    .from("reservations")
    .select(
      `
      id, property_id, confirmation_number, status, booking_source,
      booked_at, check_in_date, check_out_date, adults, children,
      special_requests, total_amount, advance_paid, advance_retained, advance_refunded,
      currency, primary_guest_id, created_at,
      primary_guest:guests(id, first_name, last_name, email, phone),
      reservation_rooms(
        id, room_type_id, room_id, check_in_date, check_out_date,
        is_cancelled, adults, children, nightly_rate, total_amount, currency,
        room_type:room_types(id, name, code),
        room:rooms(id, room_number, room_name, status),
        stays:stays(id, status, actual_check_in_at, actual_check_out_at, room_id)
      ),
      reservation_advance_payments(
        id, property_id, reservation_id, transferred_folio_payment_id,
        payment_reference, payment_method, amount, refunded_amount, retained_amount,
        currency, status, received_at, received_by, refunded_at, refunded_by,
        refund_method, refund_reason, notes, created_at, updated_at
      )
    `
    )
    .eq("property_id", propertyId)
    .eq("id", bookingId)
    .maybeSingle();

  if (error) {
    console.error("fetchBookingById error:", error);
    throw new Error(`Failed to fetch reservation: ${error.message}`);
  }

  if (!data) return null;

  const r = data as unknown as RawReservationRow;
  const checkIn = new Date(r.check_in_date);
  const checkOut = new Date(r.check_out_date);
  const nights = Math.max(1, Math.round((checkOut.getTime() - checkIn.getTime()) / 86400000));

  return {
    ...r,
    total_amount: Number(r.total_amount),
    advance_paid: Number(r.advance_paid ?? 0),
    advance_retained: Number(r.advance_retained ?? 0),
    advance_refunded: Number(r.advance_refunded ?? 0),
    nights,
    advances: (r.reservation_advance_payments || [])
      .map((adv) => ({
        ...adv,
        amount: Number(adv.amount),
        refunded_amount: Number(adv.refunded_amount ?? 0),
        retained_amount: Number(adv.retained_amount ?? 0),
      }))
      .sort((a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime()),
    rooms: (r.reservation_rooms || []).map((rr) => {
      const stayRecord = rr.stays && rr.stays.length > 0 ? rr.stays[0] : null;
      return {
        ...rr,
        nightly_rate: Number(rr.nightly_rate),
        total_amount: Number(rr.total_amount),
        room_type_name: rr.room_type?.name,
        room_type_code: rr.room_type?.code,
        room_number: rr.room?.room_number,
        room_name: rr.room?.room_name,
        stay: stayRecord,
      };
    }),
  };
}

/**
 * Fetch reservation operational KPI statistics for active property
 * Uses server-side COUNT queries (no full-table download) so it stays
 * fast at 10k+ reservations on laptop/mobile.
 */
export async function fetchBookingKPIStats(
  supabase: SupabaseClient,
  propertyId: string
): Promise<BookingKPIStats> {
  const todayStr = getTodayIST();
  const empty: BookingKPIStats = {
    todayArrivals: 0,
    todayDepartures: 0,
    confirmed: 0,
    pending: 0,
    cancelled: 0,
    activeStays: 0,
    totalBookings: 0,
  };

  try {
    const [
      arrivalsRes,
      departuresRes,
      confirmedRes,
      pendingRes,
      cancelledRes,
      totalRes,
      activeRes,
    ] = await Promise.all([
      supabase.from("reservations").select("id", { count: "exact", head: true })
        .eq("property_id", propertyId).eq("check_in_date", todayStr).not("status", "in", '("CANCELLED","NO_SHOW")'),
      supabase.from("reservations").select("id", { count: "exact", head: true })
        .eq("property_id", propertyId).eq("check_out_date", todayStr).not("status", "in", '("CANCELLED","NO_SHOW")'),
      supabase.from("reservations").select("id", { count: "exact", head: true })
        .eq("property_id", propertyId).eq("status", "CONFIRMED"),
      supabase.from("reservations").select("id", { count: "exact", head: true })
        .eq("property_id", propertyId).eq("status", "PENDING"),
      supabase.from("reservations").select("id", { count: "exact", head: true })
        .eq("property_id", propertyId).eq("status", "CANCELLED"),
      supabase.from("reservations").select("id", { count: "exact", head: true })
        .eq("property_id", propertyId),
      supabase.from("reservations").select("id", { count: "exact", head: true })
        .eq("property_id", propertyId).not("status", "in", '("CANCELLED","NO_SHOW")')
        .lte("check_in_date", todayStr).gt("check_out_date", todayStr),
    ]);

    return {
      todayArrivals: arrivalsRes.count ?? 0,
      todayDepartures: departuresRes.count ?? 0,
      confirmed: confirmedRes.count ?? 0,
      pending: pendingRes.count ?? 0,
      cancelled: cancelledRes.count ?? 0,
      activeStays: activeRes.count ?? 0,
      totalBookings: totalRes.count ?? 0,
    };
  } catch (err) {
    console.error("fetchBookingKPIStats error:", err);
    return empty;
  }
}

/**
 * Get available physical rooms for specific dates and room category
 */
export async function getAvailableRooms(
  supabase: SupabaseClient,
  propertyId: string,
  checkInDate: string,
  checkOutDate: string,
  roomTypeId?: string,
  excludeReservationRoomId?: string
): Promise<{ id: string; room_number: string; room_name: string | null; room_type_id: string }[]> {
  // 1. Fetch active, operational rooms (strictly exclude OCCUPIED, MAINTENANCE, OUT_OF_ORDER, OUT_OF_SERVICE)
  let roomQuery = supabase
    .from("rooms")
    .select("id, room_number, room_name, room_type_id, status")
    .eq("property_id", propertyId)
    .eq("is_active", true)
    .not("status", "in", '("OUT_OF_ORDER","OUT_OF_SERVICE","MAINTENANCE","OCCUPIED")');

  if (roomTypeId) {
    roomQuery = roomQuery.eq("room_type_id", roomTypeId);
  }

  let conflictQuery = supabase
    .from("reservation_rooms")
    .select("room_id, reservations!inner(status)")
    .eq("property_id", propertyId)
    .eq("is_cancelled", false)
    .not("reservations.status", "in", '("CANCELLED","NO_SHOW","CHECKED_OUT","COMPLETED")')
    .not("room_id", "is", null)
    .lt("check_in_date", checkOutDate)
    .gt("check_out_date", checkInDate);

  if (excludeReservationRoomId) {
    conflictQuery = conflictQuery.neq("id", excludeReservationRoomId);
  }

  // 2. In parallel: query operational rooms, active in-house stays, and overlapping reservations
  const [roomsRes, activeStaysRes, bookedRoomsRes] = await Promise.all([
    roomQuery,
    supabase
      .from("stays")
      .select("room_id")
      .eq("property_id", propertyId)
      .eq("status", "CHECKED_IN")
      .not("room_id", "is", null),
    conflictQuery,
  ]);

  if (roomsRes.error) throw new Error(`Failed to query rooms: ${roomsRes.error.message}`);
  if (bookedRoomsRes.error) throw new Error(`Failed to check conflicts: ${bookedRoomsRes.error.message}`);

  const allRooms = roomsRes.data || [];
  if (allRooms.length === 0) return [];

  const occupiedStayRoomIds = new Set(
    ((activeStaysRes.data as Array<{ room_id: string }>) || []).map((s) => s.room_id)
  );
  const bookedRoomIds = new Set(
    ((bookedRoomsRes.data as Array<{ room_id: string }>) || []).map((b) => b.room_id)
  );

  return allRooms
    .filter(
      (r) =>
        r.status !== "OCCUPIED" &&
        !occupiedStayRoomIds.has(r.id) &&
        !bookedRoomIds.has(r.id)
    )
    .map((r) => ({
      id: r.id,
      room_number: r.room_number,
      room_name: r.room_name,
      room_type_id: r.room_type_id,
    }));
}

/**
 * Room Type Availability: count total, reserved, and available rooms per category
 */
export async function getRoomTypeAvailability(
  supabase: SupabaseClient,
  propertyId: string,
  checkInDate: string,
  checkOutDate: string
): Promise<RoomTypeAvailability[]> {
  // Fetch all room types
  const { data: types, error: typesErr } = await supabase
    .from("room_types")
    .select("id, name, code, base_rate, currency, max_occupancy")
    .eq("property_id", propertyId)
    .eq("is_active", true);

  if (typesErr) throw new Error(`Failed to load room types: ${typesErr.message}`);
  if (!types || types.length === 0) return [];

  // Fetch all active rooms
  const { data: rooms, error: roomsErr } = await supabase
    .from("rooms")
    .select("id, room_number, room_name, room_type_id, status, floor:floors(name)")
    .eq("property_id", propertyId)
    .eq("is_active", true);

  if (roomsErr) throw new Error(`Failed to load rooms: ${roomsErr.message}`);

  const [{ data: bookedItems, error: bookedErr }, overrides] = await Promise.all([
    supabase
      .from("reservation_rooms")
      .select("room_id, room_type_id")
      .eq("property_id", propertyId)
      .eq("is_cancelled", false)
      .lt("check_in_date", checkOutDate)
      .gt("check_out_date", checkInDate),
    fetchRoomRateOverrides(supabase, propertyId, checkInDate, checkOutDate),
  ]);

  if (bookedErr) throw new Error(`Failed to load booked items: ${bookedErr.message}`);

  const bookedRoomIds = new Set(
    (bookedItems || []).filter((b) => b.room_id !== null).map((b) => b.room_id)
  );

  return types.map((t) => {
    const typeRooms = (rooms || []).filter((r) => r.room_type_id === t.id);
    const operationalRooms = typeRooms.filter(
      (r) => r.status !== "OUT_OF_ORDER" && r.status !== "OUT_OF_SERVICE"
    );

    const reservedForType = (bookedItems || []).filter((b) => b.room_type_id === t.id).length;
    const availablePhysical = operationalRooms.filter((r) => !bookedRoomIds.has(r.id));
    const totalRooms = operationalRooms.length;
    const availableRooms = Math.max(0, totalRooms - reservedForType);
    const rackRate = Number(t.base_rate);
    const stayRate = calculateStayRateSummary({
      baseRate: rackRate,
      overrides,
      roomTypeId: t.id,
      checkInDate,
      checkOutDate,
    });

    return {
      roomTypeId: t.id,
      roomTypeName: t.name,
      roomTypeCode: t.code,
      baseRate: rackRate,
      effectiveRate: stayRate.averageNightlyRate,
      hasDynamicPricing: stayRate.hasDynamicPricing,
      nightlyBreakdown: stayRate.breakdown.map((b) => ({
        date: b.date,
        rate: b.rate,
        isOverride: b.isOverride,
        label: b.label,
      })),
      currency: t.currency,
      maxOccupancy: t.max_occupancy,
      totalRooms,
      availableRooms,
      reservedRooms: reservedForType,
      physicalRooms: availablePhysical.map((r) => {
        const floorObj = r.floor as unknown as { name?: string } | null;
        const roomStayRate = calculateStayRateSummary({
          baseRate: rackRate,
          overrides,
          roomTypeId: t.id,
          checkInDate,
          checkOutDate,
          roomId: r.id,
        });
        return {
          id: r.id,
          room_number: r.room_number,
          room_name: r.room_name,
          status: r.status,
          floor_name: floorObj?.name || null,
          effectiveRate: roomStayRate.averageNightlyRate,
          hasDynamicPricing: roomStayRate.hasDynamicPricing,
        };
      }),
    };
  });
}

/**
 * Fetch calendar bookings for tape chart view
 */
export async function fetchCalendarBookings(
  supabase: SupabaseClient,
  propertyId: string,
  startDate: string,
  endDate: string
): Promise<
  {
    id: string;
    confirmationNumber: string;
    status: Reservation["status"];
    guestName: string;
    roomId: string;
    roomNumber: string;
    checkInDate: string;
    checkOutDate: string;
  }[]
> {
  const { data, error } = await supabase
    .from("reservation_rooms")
    .select(
      `
      id,
      room_id,
      check_in_date,
      check_out_date,
      is_cancelled,
      room:rooms(room_number),
      reservation:reservations(
        id,
        confirmation_number,
        status,
        primary_guest:guests(first_name, last_name)
      )
    `
    )
    .eq("property_id", propertyId)
    .eq("is_cancelled", false)
    .not("room_id", "is", null)
    .lt("check_in_date", endDate)
    .gt("check_out_date", startDate);

  if (error) {
    console.error("fetchCalendarBookings error:", error);
    return [];
  }

  interface CalendarRawItem {
    id: string;
    room_id: string;
    check_in_date: string;
    check_out_date: string;
    room?: { room_number: string };
    reservation?: {
      id: string;
      confirmation_number: string;
      status: Reservation["status"];
      primary_guest?: { first_name: string; last_name: string };
    };
  }

  const rawItems = (data as unknown as CalendarRawItem[]) || [];

  return rawItems
    .filter((i) => i.reservation && i.room)
    .map((i) => {
      const g = i.reservation?.primary_guest;
      return {
        id: i.reservation!.id,
        confirmationNumber: i.reservation!.confirmation_number,
        status: i.reservation!.status,
        guestName: g ? `${g.first_name} ${g.last_name}`.trim() : "Guest",
        roomId: i.room_id,
        roomNumber: i.room!.room_number,
        checkInDate: i.check_in_date,
        checkOutDate: i.check_out_date,
      };
    });
}

/**
 * Fetch all reservations overlapping a specific date range for monthly calendar view
 */
export async function fetchMonthReservations(
  supabase: SupabaseClient,
  propertyId: string,
  startDate: string,
  endDate: string
): Promise<Reservation[]> {
  const { data, error } = await supabase
    .from("reservations")
    .select(
      `
      id, property_id, confirmation_number, status, booking_source,
      booked_at, check_in_date, check_out_date, adults, children,
      total_amount, advance_paid, advance_retained, advance_refunded,
      currency, primary_guest_id, created_at,
      primary_guest:guests(id, first_name, last_name, email, phone),
      reservation_rooms(
        id, room_type_id, room_id, check_in_date, check_out_date,
        is_cancelled, adults, children, nightly_rate, total_amount, currency,
        room_type:room_types(name, code),
        room:rooms(room_number, room_name),
        stays:stays(id, status, actual_check_in_at, actual_check_out_at, room_id)
      )
    `
    )
    .eq("property_id", propertyId)
    .lte("check_in_date", endDate)
    .gte("check_out_date", startDate)
    .order("check_in_date", { ascending: true })
    .limit(300);

  if (error) {
    console.error("fetchMonthReservations error:", error);
    return [];
  }

  const rawRows = (data as unknown as RawReservationRow[]) || [];
  return rawRows.map((r) => {
    const checkIn = new Date(r.check_in_date);
    const checkOut = new Date(r.check_out_date);
    const nights = Math.max(1, Math.round((checkOut.getTime() - checkIn.getTime()) / 86400000));

    return {
      ...r,
      total_amount: Number(r.total_amount),
      advance_paid: Number(r.advance_paid ?? 0),
      advance_retained: Number(r.advance_retained ?? 0),
      advance_refunded: Number(r.advance_refunded ?? 0),
      nights,
      rooms: (r.reservation_rooms || []).map((rr) => {
        const stayRecord = rr.stays && rr.stays.length > 0 ? rr.stays[0] : null;
        return {
          ...rr,
          nightly_rate: Number(rr.nightly_rate),
          total_amount: Number(rr.total_amount),
          room_type_name: rr.room_type?.name,
          room_type_code: rr.room_type?.code,
          room_number: rr.room?.room_number,
          room_name: rr.room?.room_name,
          stay: stayRecord,
        };
      }),
    };
  });
}
