/**
 * RUDRIK HOTEL PMS - AIOSELL SYNC & REAL-TIME AVAILABILITY ENGINE
 * Computes real sellable room availability per date and syncs inventory/rates
 * to Aiosell Channel Manager v2 API.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { AiosellClient } from "./client";
import type {
  AiosellInventoryUpdateItem,
  AiosellPropertyDetailsResponse,
  AiosellRateUpdateItem,
} from "./types";

const ACTIVE_RESERVATION_STATUSES = ["PENDING", "CONFIRMED", "IN_HOUSE", "CHECKED_IN"];
const MAX_SYNC_DAYS = 365;

export interface MappedRoomAvailabilitySummary {
  aiosellRoomCode: string;
  roomTypeId: string;
  roomTypeName: string;
  sellableTotal: number;
  minAvailable: number;
  maxAvailable: number;
  baseRate: number;
}

export interface AiosellPushResult {
  success: boolean;
  message?: string;
  error?: string;
  pushedWindows?: number;
  summary?: MappedRoomAvailabilitySummary[];
  pushedRatesCount?: number;
}

function parseUtcDateOnly(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map((part) => Number.parseInt(part, 10));
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function formatUtcDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDaysUtc(dateStr: string, days: number): string {
  const d = parseUtcDateOnly(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return formatUtcDateOnly(d);
}

/**
 * Enumerates YYYY-MM-DD dates inclusively from startDate to endDate (clamped to MAX_SYNC_DAYS).
 */
export function enumerateSyncDates(startDate: string, endDate: string): string[] {
  const start = parseUtcDateOnly(startDate);
  const end = parseUtcDateOnly(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error("Invalid startDate or endDate format (expected YYYY-MM-DD).");
  }

  const normalizedEnd = end < start ? start : end;
  const dates: string[] = [];
  const cursor = new Date(start);

  while (cursor <= normalizedEnd && dates.length < MAX_SYNC_DAYS) {
    dates.push(formatUtcDateOnly(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

interface ResolvedPropertyConfig {
  propertyId: string;
  hotelCode: string;
  partnerId: string;
  apiUsername: string;
  apiPassword: string;
  isActive: boolean;
  autoAssignRoom: boolean;
}

async function getResolvedConfig(
  supabase: SupabaseClient,
  propertyId: string
): Promise<ResolvedPropertyConfig | null> {
  const { data: config } = await supabase
    .from("aiosell_property_configs")
    .select("*")
    .eq("property_id", propertyId)
    .maybeSingle();

  if (!config) return null;

  return {
    propertyId: config.property_id,
    hotelCode: config.hotel_code,
    partnerId: config.partner_id || process.env.AIOSELL_PARTNER_ID || "sample-pms",
    apiUsername: config.api_username || process.env.AIOSELL_USERNAME || "aiosell",
    apiPassword: config.api_password || process.env.AIOSELL_PASSWORD || "AIOsell@123",
    isActive: config.is_active !== false,
    autoAssignRoom: config.auto_assign_room !== false,
  };
}

function buildClientFromConfig(config: ResolvedPropertyConfig): AiosellClient {
  return new AiosellClient({
    hotelCode: config.hotelCode,
    partnerId: config.partnerId,
    username: config.apiUsername,
    password: config.apiPassword,
  });
}

/**
 * Computes date-by-date real sellable room availability for every active mapped Aiosell room code.
 */
export async function computeMappedAvailabilityForRange(
  supabase: SupabaseClient,
  propertyId: string,
  startDate: string,
  endDate: string
): Promise<{
  updates: AiosellInventoryUpdateItem[];
  summary: MappedRoomAvailabilitySummary[];
}> {
  const dates = enumerateSyncDates(startDate, endDate);
  const queryEndExclusive = addDaysUtc(dates[dates.length - 1], 1);

  const [mappingsRes, roomTypesRes, roomsRes, reservationsRes] = await Promise.all([
    supabase
      .from("aiosell_room_mappings")
      .select("id, room_type_id, aiosell_room_code, aiosell_rateplan_code, is_active")
      .eq("property_id", propertyId)
      .eq("is_active", true),
    supabase
      .from("room_types")
      .select("id, name, base_rate, is_active")
      .eq("property_id", propertyId)
      .eq("is_active", true),
    supabase
      .from("rooms")
      .select("id, room_type_id, status, is_active")
      .eq("property_id", propertyId)
      .eq("is_active", true),
    supabase
      .from("reservations")
      .select(
        `
        id,
        status,
        check_in_date,
        check_out_date,
        reservation_rooms (
          room_type_id,
          is_cancelled,
          check_in_date,
          check_out_date
        )
      `
      )
      .eq("property_id", propertyId)
      .in("status", ACTIVE_RESERVATION_STATUSES)
      .lt("check_in_date", queryEndExclusive)
      .gt("check_out_date", dates[0]),
  ]);

  if (mappingsRes.error) throw new Error(mappingsRes.error.message);

  const activeMappings = mappingsRes.data || [];
  if (activeMappings.length === 0) {
    return { updates: [], summary: [] };
  }

  const roomTypesMap = new Map<string, { name: string; baseRate: number }>();
  for (const rt of roomTypesRes.data || []) {
    roomTypesMap.set(rt.id, { name: rt.name, baseRate: Number(rt.base_rate) || 0 });
  }

  // Count sellable physical rooms per room_type_id
  const sellableByType = new Map<string, number>();
  for (const room of roomsRes.data || []) {
    if (!room.room_type_id) continue;
    if (room.status === "OUT_OF_ORDER" || room.status === "OUT_OF_SERVICE") continue;
    sellableByType.set(room.room_type_id, (sellableByType.get(room.room_type_id) || 0) + 1);
  }

  // Deduplicate by aiosell_room_code (multiple rateplans share the same physical roomCode)
  const roomCodeToTypeId = new Map<string, string>();
  for (const m of activeMappings) {
    if (!roomCodeToTypeId.has(m.aiosell_room_code) && m.room_type_id) {
      roomCodeToTypeId.set(m.aiosell_room_code, m.room_type_id);
    }
  }
  const uniqueRoomCodes = Array.from(roomCodeToTypeId.keys()).sort();

  // Flatten active non-cancelled reservation room stays
  const activeStays: Array<{ roomTypeId: string; checkIn: string; checkOut: string }> = [];
  for (const res of reservationsRes.data || []) {
    const resRooms =
      (res.reservation_rooms as Array<{
        room_type_id?: string | null;
        is_cancelled?: boolean | null;
        check_in_date?: string | null;
        check_out_date?: string | null;
      }>) || [];
    for (const rr of resRooms) {
      if (rr.is_cancelled) continue;
      if (!rr.room_type_id) continue;
      activeStays.push({
        roomTypeId: rr.room_type_id,
        checkIn: rr.check_in_date || res.check_in_date,
        checkOut: rr.check_out_date || res.check_out_date,
      });
    }
  }

  // Compute availability snapshot for each night & collapse identical consecutive nights
  const updates: AiosellInventoryUpdateItem[] = [];
  const minByCode = new Map<string, number>();
  const maxByCode = new Map<string, number>();

  let currentWindowStart: string | null = null;
  let currentWindowEnd: string | null = null;
  let currentSignature = "";
  let currentRoomsPayload: { roomCode: string; available: number }[] = [];

  for (const date of dates) {
    const roomsForDate = uniqueRoomCodes.map((roomCode) => {
      const typeId = roomCodeToTypeId.get(roomCode)!;
      const totalSellable = sellableByType.get(typeId) || 0;
      let bookedCount = 0;
      for (const stay of activeStays) {
        if (stay.roomTypeId === typeId && stay.checkIn <= date && stay.checkOut > date) {
          bookedCount += 1;
        }
      }
      const available = Math.max(0, totalSellable - bookedCount);
      minByCode.set(roomCode, Math.min(minByCode.get(roomCode) ?? available, available));
      maxByCode.set(roomCode, Math.max(maxByCode.get(roomCode) ?? available, available));
      return { roomCode, available };
    });

    const signature = roomsForDate.map((r) => `${r.roomCode}:${r.available}`).join("|");
    if (currentWindowStart === null) {
      currentWindowStart = date;
      currentWindowEnd = date;
      currentSignature = signature;
      currentRoomsPayload = roomsForDate;
    } else if (signature === currentSignature) {
      currentWindowEnd = date;
    } else {
      updates.push({
        startDate: currentWindowStart,
        endDate: currentWindowEnd!,
        rooms: currentRoomsPayload,
      });
      currentWindowStart = date;
      currentWindowEnd = date;
      currentSignature = signature;
      currentRoomsPayload = roomsForDate;
    }
  }

  if (currentWindowStart && currentWindowEnd) {
    updates.push({
      startDate: currentWindowStart,
      endDate: currentWindowEnd,
      rooms: currentRoomsPayload,
    });
  }

  const summary: MappedRoomAvailabilitySummary[] = uniqueRoomCodes.map((code) => {
    const typeId = roomCodeToTypeId.get(code)!;
    const rtInfo = roomTypesMap.get(typeId);
    return {
      aiosellRoomCode: code,
      roomTypeId: typeId,
      roomTypeName: rtInfo?.name || "Room Type",
      sellableTotal: sellableByType.get(typeId) || 0,
      minAvailable: minByCode.get(code) ?? 0,
      maxAvailable: maxByCode.get(code) ?? 0,
      baseRate: rtInfo?.baseRate || 0,
    };
  });

  return { updates, summary };
}

/**
 * Pushes real dynamic room availability to Aiosell for a property and date range.
 */
export async function pushPropertyInventoryToAiosell(
  supabase: SupabaseClient,
  propertyId: string,
  startDate: string,
  endDate: string
): Promise<AiosellPushResult> {
  const config = await getResolvedConfig(supabase, propertyId);
  if (!config) {
    return {
      success: false,
      error: "Aiosell configuration not found. Please save your Hotel Code & Partner ID first.",
    };
  }
  if (!config.isActive) {
    return {
      success: false,
      error: "Aiosell integration is currently paused for this property.",
    };
  }

  const { updates, summary } = await computeMappedAvailabilityForRange(
    supabase,
    propertyId,
    startDate,
    endDate
  );

  if (updates.length === 0) {
    return {
      success: false,
      error: "No active OTA room mappings found. Add at least one Room Type mapping first.",
    };
  }

  const client = buildClientFromConfig(config);
  const res = await client.pushInventory(updates);

  if (!res.success) {
    return {
      success: false,
      error: res.error || res.message || "Aiosell rejected the inventory update.",
      summary,
    };
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from("aiosell_property_configs")
    .update({
      last_inventory_push_at: nowIso,
      last_sync_at: nowIso,
    })
    .eq("property_id", propertyId);

  return {
    success: true,
    pushedWindows: updates.length,
    summary,
    message: `Synced live availability across ${summary.length} mapped room code(s) (${updates.length} date window(s)).`,
  };
}

/**
 * Pushes live room rates (either provided overrides or real PMS room_types.base_rate) to Aiosell.
 */
export async function pushPropertyRatesToAiosell(
  supabase: SupabaseClient,
  propertyId: string,
  startDate: string,
  endDate: string,
  customRates?: { roomCode: string; rateplanCode: string; rate: number }[]
): Promise<AiosellPushResult> {
  const config = await getResolvedConfig(supabase, propertyId);
  if (!config) {
    return {
      success: false,
      error: "Aiosell configuration not found. Please save your Hotel Code & Partner ID first.",
    };
  }
  if (!config.isActive) {
    return {
      success: false,
      error: "Aiosell integration is currently paused for this property.",
    };
  }

  let ratesPayload = customRates && customRates.length > 0 ? customRates : [];

  if (ratesPayload.length === 0) {
    const [mappingsRes, roomTypesRes] = await Promise.all([
      supabase
        .from("aiosell_room_mappings")
        .select("aiosell_room_code, aiosell_rateplan_code, room_type_id")
        .eq("property_id", propertyId)
        .eq("is_active", true),
      supabase
        .from("room_types")
        .select("id, base_rate")
        .eq("property_id", propertyId)
        .eq("is_active", true),
    ]);

    const rateByType = new Map<string, number>();
    for (const rt of roomTypesRes.data || []) {
      rateByType.set(rt.id, Number(rt.base_rate) || 0);
    }

    ratesPayload = (mappingsRes.data || [])
      .map((m) => ({
        roomCode: m.aiosell_room_code,
        rateplanCode: m.aiosell_rateplan_code || "default",
        rate: rateByType.get(m.room_type_id) || 0,
      }))
      .filter((r) => r.rate > 0);
  }

  if (ratesPayload.length === 0) {
    return {
      success: false,
      error: "No active room rate mappings with positive rates found to push.",
    };
  }

  const updates: AiosellRateUpdateItem[] = [
    {
      startDate,
      endDate,
      rates: ratesPayload,
    },
  ];

  const client = buildClientFromConfig(config);
  const res = await client.pushRates(updates);

  if (!res.success) {
    return {
      success: false,
      error: res.error || res.message || "Aiosell rejected the rate update.",
    };
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from("aiosell_property_configs")
    .update({
      last_rates_push_at: nowIso,
      last_sync_at: nowIso,
    })
    .eq("property_id", propertyId);

  return {
    success: true,
    pushedRatesCount: ratesPayload.length,
    message: `Synchronized ${ratesPayload.length} rate plan(s) to Aiosell & OTAs.`,
  };
}

/**
 * Verifies live API connectivity to Aiosell and fetches remote rooms & rateplans.
 */
export async function testAiosellPropertyConnection(
  supabase: SupabaseClient,
  propertyId: string
): Promise<{
  success: boolean;
  data?: AiosellPropertyDetailsResponse;
  error?: string;
}> {
  try {
    const config = await getResolvedConfig(supabase, propertyId);
    if (!config) {
      return {
        success: false,
        error: "Save your Aiosell Hotel Code & Partner ID before testing live connectivity.",
      };
    }

    const client = buildClientFromConfig(config);
    const details = await client.getPropertyDetails();
    return { success: true, data: details };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to reach Aiosell API.",
    };
  }
}

/**
 * Fire-and-forget inventory sync triggered on booking/check-in/out lifecycle events.
 * Strictly swallows errors so direct PMS operations never fail if Aiosell is offline or unconfigured.
 */
export async function syncAiosellInventoryNonBlocking(
  propertyId: string,
  startDate: string,
  endDate: string
): Promise<void> {
  try {
    const admin = createAdminClient();
    const config = await getResolvedConfig(admin, propertyId);
    if (!config || !config.isActive) return;

    // Skip live outbound HTTP calls if the property is still using the default placeholder code
    if (config.hotelCode === "sandbox-pms") return;

    const effectiveEnd = endDate > startDate ? addDaysUtc(endDate, -1) : startDate;
    await pushPropertyInventoryToAiosell(admin, propertyId, startDate, effectiveEnd);
  } catch (err) {
    console.warn("[Aiosell Auto-Sync Warning] Non-blocking inventory sync skipped:", err);
  }
}
