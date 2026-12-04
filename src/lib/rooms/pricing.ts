import type { SupabaseClient } from "@supabase/supabase-js";
import type { Room, RoomType } from "./types";

export interface RoomRateOverride {
  id: string;
  property_id: string;
  room_type_id: string;
  room_id: string | null;
  rate_date: string; // YYYY-MM-DD
  nightly_rate: number;
  label: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface NightlyRatePoint {
  date: string;
  rate: number;
  isOverride: boolean;
  scope: "ROOM" | "ROOM_TYPE" | "BASE";
  label: string | null;
}

export interface StayRateSummary {
  nights: number;
  totalAmount: number;
  averageNightlyRate: number;
  hasDynamicPricing: boolean;
  breakdown: NightlyRatePoint[];
}

export interface EffectiveTodayRate {
  rate: number;
  baseRate: number;
  isOverride: boolean;
  scope: "ROOM" | "ROOM_TYPE" | "BASE";
  label: string | null;
}

/**
 * Returns local calendar date in YYYY-MM-DD without UTC off-by-one shifts.
 */
export function getLocalTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Parses a YYYY-MM-DD date string at UTC noon so arithmetic never drifts with DST/timezone.
 */
export function parseIsoDateUTC(isoDate: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export function formatUtcDateIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Enumerates inclusive YYYY-MM-DD dates between startDate and endDate (optionally filtered by JS weekday 0=Sun..6=Sat).
 */
export function enumerateDateRange(
  startDate: string,
  endDate: string,
  daysOfWeek?: number[],
  maxDays = 366
): string[] {
  const start = parseIsoDateUTC(startDate);
  const end = parseIsoDateUTC(endDate);
  if (!start || !end || start.getTime() > end.getTime()) return [];

  const allowedDays =
    daysOfWeek && daysOfWeek.length > 0 ? new Set(daysOfWeek) : null;

  const dates: string[] = [];
  const cursor = new Date(start.getTime());
  while (cursor.getTime() <= end.getTime() && dates.length < maxDays) {
    if (!allowedDays || allowedDays.has(cursor.getUTCDay())) {
      dates.push(formatUtcDateIso(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

/**
 * Resolves effective nightly rate for a single date.
 * Priority: Specific Room Override > Room Type Override > Base Rack Rate.
 */
export function resolveNightlyRateForDate(
  baseRate: number,
  overrides: ReadonlyArray<RoomRateOverride>,
  roomTypeId: string,
  dateStr: string,
  roomId?: string | null
): NightlyRatePoint {
  if (roomId) {
    const roomMatch = overrides.find(
      (ov) => ov.room_id === roomId && ov.rate_date === dateStr
    );
    if (roomMatch) {
      return {
        date: dateStr,
        rate: Number(roomMatch.nightly_rate),
        isOverride: true,
        scope: "ROOM",
        label: roomMatch.label || null,
      };
    }
  }

  const typeMatch = overrides.find(
    (ov) =>
      ov.room_id === null &&
      ov.room_type_id === roomTypeId &&
      ov.rate_date === dateStr
  );
  if (typeMatch) {
    return {
      date: dateStr,
      rate: Number(typeMatch.nightly_rate),
      isOverride: true,
      scope: "ROOM_TYPE",
      label: typeMatch.label || null,
    };
  }

  return {
    date: dateStr,
    rate: Number(baseRate) || 0,
    isOverride: false,
    scope: "BASE",
    label: null,
  };
}

/**
 * Resolves day-by-day nightly rates across [checkInDate, checkOutDate).
 */
export function calculateStayRateSummary(params: {
  baseRate: number;
  overrides: ReadonlyArray<RoomRateOverride>;
  roomTypeId: string;
  checkInDate: string;
  checkOutDate: string;
  roomId?: string | null;
}): StayRateSummary {
  const { baseRate, overrides, roomTypeId, checkInDate, checkOutDate, roomId } =
    params;

  const start = parseIsoDateUTC(checkInDate);
  const end = parseIsoDateUTC(checkOutDate);

  if (!start || !end || end.getTime() <= start.getTime()) {
    const single = resolveNightlyRateForDate(
      baseRate,
      overrides,
      roomTypeId,
      checkInDate,
      roomId
    );
    return {
      nights: 1,
      totalAmount: single.rate,
      averageNightlyRate: single.rate,
      hasDynamicPricing: single.isOverride,
      breakdown: [single],
    };
  }

  const breakdown: NightlyRatePoint[] = [];
  const cursor = new Date(start.getTime());
  while (cursor.getTime() < end.getTime() && breakdown.length < 180) {
    const dStr = formatUtcDateIso(cursor);
    breakdown.push(
      resolveNightlyRateForDate(baseRate, overrides, roomTypeId, dStr, roomId)
    );
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const nights = Math.max(1, breakdown.length);
  const totalAmount = Number(
    breakdown.reduce((sum, item) => sum + item.rate, 0).toFixed(2)
  );
  const averageNightlyRate = Number((totalAmount / nights).toFixed(2));
  const hasDynamicPricing = breakdown.some((b) => b.isOverride);

  return {
    nights,
    totalAmount,
    averageNightlyRate,
    hasDynamicPricing,
    breakdown,
  };
}

/**
 * Fetch date-range overrides for a property.
 */
export async function fetchRoomRateOverrides(
  supabase: SupabaseClient,
  propertyId: string,
  fromDate: string,
  toDate: string
): Promise<RoomRateOverride[]> {
  if (!propertyId) return [];
  const { data, error } = await supabase
    .from("room_rate_overrides")
    .select(
      "id, property_id, room_type_id, room_id, rate_date, nightly_rate, label, notes, created_at, updated_at"
    )
    .eq("property_id", propertyId)
    .gte("rate_date", fromDate)
    .lte("rate_date", toDate)
    .order("rate_date", { ascending: true });

  if (error || !data) {
    console.error("fetchRoomRateOverrides error:", error);
    return [];
  }

  return data.map((row) => ({
    ...row,
    nightly_rate: Number(row.nightly_rate || 0),
  })) as RoomRateOverride[];
}

/**
 * Fetch full pricing workspace data (room types, rooms, overrides in month/window, and upcoming count).
 */
export async function fetchRoomPricingWorkspace(
  supabase: SupabaseClient,
  propertyId: string,
  fromDate: string,
  toDate: string
): Promise<{
  roomTypes: RoomType[];
  rooms: Room[];
  overrides: RoomRateOverride[];
  upcomingOverrides: RoomRateOverride[];
}> {
  const todayStr = getLocalTodayDateStr();
  const [rtRes, roomsRes, ovRes, upRes] = await Promise.all([
    supabase
      .from("room_types")
      .select("*")
      .eq("property_id", propertyId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("rooms")
      .select(`
        id, property_id, floor_id, room_type_id, room_number, room_name,
        status, housekeeping_status, availability_status, max_occupancy,
        floor_label, view_type, notes, is_active, created_at, updated_at,
        room_type:room_type_id (id, name, code, base_rate, currency, max_occupancy),
        floor:floor_id (id, name, floor_number)
      `)
      .eq("property_id", propertyId)
      .eq("is_active", true),
    supabase
      .from("room_rate_overrides")
      .select(
        "id, property_id, room_type_id, room_id, rate_date, nightly_rate, label, notes, created_at, updated_at"
      )
      .eq("property_id", propertyId)
      .gte("rate_date", fromDate)
      .lte("rate_date", toDate)
      .order("rate_date", { ascending: true }),
    supabase
      .from("room_rate_overrides")
      .select(
        "id, property_id, room_type_id, room_id, rate_date, nightly_rate, label, notes, created_at, updated_at"
      )
      .eq("property_id", propertyId)
      .gte("rate_date", todayStr)
      .order("rate_date", { ascending: true })
      .limit(300),
  ]);

  const sortedRooms = ((roomsRes.data || []) as unknown as Room[]).sort((a, b) =>
    String(a.room_number).localeCompare(String(b.room_number), undefined, {
      numeric: true,
      sensitivity: "base",
    })
  );

  const normalizeOverrides = (rows: typeof ovRes.data) =>
    (rows || []).map((row) => ({
      ...row,
      nightly_rate: Number(row.nightly_rate || 0),
    })) as RoomRateOverride[];

  return {
    roomTypes: (rtRes.data || []) as RoomType[],
    rooms: sortedRooms,
    overrides: normalizeOverrides(ovRes.data),
    upcomingOverrides: normalizeOverrides(upRes.data),
  };
}

/**
 * Resolve today's effective rates for a property (used by Rooms list/cards & Walk-In check-in).
 */
export async function fetchEffectiveRatesForDate(
  supabase: SupabaseClient,
  propertyId: string,
  targetDate = getLocalTodayDateStr()
): Promise<RoomRateOverride[]> {
  return fetchRoomRateOverrides(supabase, propertyId, targetDate, targetDate);
}
