"use server";

/**
 * RUDRIK HOTEL PMS - AIOSELL INTEGRATION SERVER ACTIONS
 * Provides UI actions for configuring, mapping, testing, and syncing Aiosell Channel Manager
 */

import { createClient } from "@/lib/supabase/server";
import { processAiosellWebhook } from "./webhook-handler";
import {
  computeMappedAvailabilityForRange,
  pushPropertyInventoryToAiosell,
  pushPropertyRatesToAiosell,
  testAiosellPropertyConnection,
  type AiosellPushResult,
  type MappedRoomAvailabilitySummary,
} from "./sync";
import type { AiosellPropertyDetailsResponse, AiosellWebhookPayload } from "./types";

export interface AiosellConfigData {
  id?: string;
  propertyId: string;
  hotelCode: string;
  partnerId: string;
  apiUsername: string;
  apiPassword?: string;
  hasApiPassword?: boolean;
  webhookSecret?: string;
  hasWebhookSecret?: boolean;
  isActive: boolean;
  autoAssignRoom: boolean;
  lastInventoryPushAt?: string | null;
  lastRatesPushAt?: string | null;
  lastSyncAt?: string | null;
}

export interface AiosellRoomMappingData {
  id?: string;
  propertyId: string;
  aiosellRoomCode: string;
  aiosellRoomName?: string;
  roomTypeId: string;
  roomTypeName?: string;
  baseRate?: number;
  currency?: string;
  aiosellRateplanCode: string;
  aiosellRateplanName?: string;
  isActive: boolean;
}

export interface PropertyRoomTypeOption {
  id: string;
  name: string;
  code: string;
  baseRate: number;
  currency: string;
}

/**
 * Fetch Aiosell configuration for a property
 */
export async function getAiosellConfigAction(propertyId: string): Promise<{
  success: boolean;
  data?: AiosellConfigData;
  isConfigured?: boolean;
  error?: string;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("aiosell_property_configs")
      .select("*")
      .eq("property_id", propertyId)
      .maybeSingle();

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data) {
      return {
        success: true,
        isConfigured: false,
        data: {
          propertyId,
          hotelCode: "",
          partnerId: process.env.AIOSELL_PARTNER_ID || "sample-pms",
          apiUsername: process.env.AIOSELL_USERNAME || "aiosell",
          hasApiPassword: false,
          hasWebhookSecret: false,
          isActive: false,
          autoAssignRoom: true,
        },
      };
    }

    return {
      success: true,
      isConfigured: true,
      data: {
        id: data.id,
        propertyId: data.property_id,
        hotelCode: data.hotel_code,
        partnerId: data.partner_id,
        apiUsername: data.api_username,
        hasApiPassword: Boolean(data.api_password),
        hasWebhookSecret: Boolean(data.webhook_secret),
        isActive: data.is_active,
        autoAssignRoom: data.auto_assign_room,
        lastInventoryPushAt: data.last_inventory_push_at,
        lastRatesPushAt: data.last_rates_push_at,
        lastSyncAt: data.last_sync_at,
      },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Save Aiosell configuration for a property
 */
export async function saveAiosellConfigAction(
  input: AiosellConfigData
): Promise<{ success: boolean; error?: string }> {
  try {
    const hotelCode = input.hotelCode.trim();
    const partnerId = input.partnerId.trim() || "sample-pms";
    const apiUsername = input.apiUsername.trim() || "aiosell";

    if (!hotelCode) {
      return { success: false, error: "Hotel Code is required (received from Aiosell)." };
    }

    const supabase = await createClient();
    const payload: Record<string, unknown> = {
      property_id: input.propertyId,
      hotel_code: hotelCode,
      partner_id: partnerId,
      api_username: apiUsername,
      is_active: input.isActive,
      auto_assign_room: input.autoAssignRoom,
      updated_at: new Date().toISOString(),
    };

    if (input.apiPassword && input.apiPassword.trim().length > 0) {
      payload.api_password = input.apiPassword.trim();
    }
    if (input.webhookSecret !== undefined) {
      const secretTrimmed = input.webhookSecret.trim();
      if (secretTrimmed.length > 0) {
        payload.webhook_secret = secretTrimmed;
      }
    }

    const { error } = await supabase
      .from("aiosell_property_configs")
      .upsert(payload, { onConflict: "property_id" });

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Fetch active room types in PMS for dropdown mapping
 */
export async function getPropertyRoomTypesForMappingAction(propertyId: string): Promise<{
  success: boolean;
  data?: PropertyRoomTypeOption[];
  error?: string;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("room_types")
      .select("id, name, code, base_rate, currency")
      .eq("property_id", propertyId)
      .eq("is_active", true)
      .order("name", { ascending: true });

    if (error) return { success: false, error: error.message };

    return {
      success: true,
      data: (data || []).map((rt) => ({
        id: rt.id,
        name: rt.name,
        code: rt.code || "",
        baseRate: Number(rt.base_rate) || 0,
        currency: rt.currency || "INR",
      })),
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Fetch room mappings for a property (hydrated with real PMS room type details)
 */
export async function getAiosellRoomMappingsAction(propertyId: string): Promise<{
  success: boolean;
  data?: AiosellRoomMappingData[];
  error?: string;
}> {
  try {
    const supabase = await createClient();
    const [mappingsRes, roomTypesRes] = await Promise.all([
      supabase
        .from("aiosell_room_mappings")
        .select("*")
        .eq("property_id", propertyId)
        .order("created_at", { ascending: true }),
      supabase
        .from("room_types")
        .select("id, name, base_rate, currency")
        .eq("property_id", propertyId),
    ]);

    if (mappingsRes.error) return { success: false, error: mappingsRes.error.message };

    const rtMap = new Map<string, { name: string; baseRate: number; currency: string }>();
    for (const rt of roomTypesRes.data || []) {
      rtMap.set(rt.id, {
        name: rt.name,
        baseRate: Number(rt.base_rate) || 0,
        currency: rt.currency || "INR",
      });
    }

    const mapped = (mappingsRes.data || []).map((row) => {
      const rt = rtMap.get(row.room_type_id);
      return {
        id: row.id,
        propertyId: row.property_id,
        aiosellRoomCode: row.aiosell_room_code,
        aiosellRoomName: row.aiosell_room_name,
        roomTypeId: row.room_type_id,
        roomTypeName: rt?.name || "Unknown Room Type",
        baseRate: rt?.baseRate || 0,
        currency: rt?.currency || "INR",
        aiosellRateplanCode: row.aiosell_rateplan_code,
        aiosellRateplanName: row.aiosell_rateplan_name,
        isActive: row.is_active,
      };
    });

    return { success: true, data: mapped };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Save (create or update) a room & rateplan mapping
 */
export async function saveAiosellRoomMappingAction(
  input: AiosellRoomMappingData
): Promise<{ success: boolean; error?: string }> {
  try {
    const roomCode = input.aiosellRoomCode.trim();
    const rateplanCode = input.aiosellRateplanCode.trim() || "default";
    if (!roomCode) {
      return { success: false, error: "Aiosell Room Code is required." };
    }
    if (!input.roomTypeId) {
      return { success: false, error: "Please select a PMS Room Type." };
    }

    const supabase = await createClient();

    if (input.id) {
      const { error } = await supabase
        .from("aiosell_room_mappings")
        .update({
          aiosell_room_code: roomCode,
          aiosell_room_name: input.aiosellRoomName?.trim() || roomCode,
          room_type_id: input.roomTypeId,
          aiosell_rateplan_code: rateplanCode,
          aiosell_rateplan_name: input.aiosellRateplanName?.trim() || rateplanCode,
          is_active: input.isActive,
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.id)
        .eq("property_id", input.propertyId);

      if (error) return { success: false, error: error.message };
      return { success: true };
    }

    const { error } = await supabase.from("aiosell_room_mappings").upsert(
      {
        property_id: input.propertyId,
        aiosell_room_code: roomCode,
        aiosell_room_name: input.aiosellRoomName?.trim() || roomCode,
        room_type_id: input.roomTypeId,
        aiosell_rateplan_code: rateplanCode,
        aiosell_rateplan_name: input.aiosellRateplanName?.trim() || rateplanCode,
        is_active: input.isActive,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "property_id,aiosell_room_code,aiosell_rateplan_code" }
    );

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Delete an Aiosell room mapping
 */
export async function deleteAiosellRoomMappingAction(
  propertyId: string,
  mappingId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("aiosell_room_mappings")
      .delete()
      .eq("id", mappingId)
      .eq("property_id", propertyId);

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Fetch recent Aiosell webhook events / OTA reservations
 */
export async function getAiosellRecentEventsAction(propertyId: string): Promise<{
  success: boolean;
  data?: Record<string, unknown>[];
  error?: string;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("aiosell_webhook_events")
      .select("*")
      .eq("property_id", propertyId)
      .order("received_at", { ascending: false })
      .limit(25);

    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Preview real computed inventory per mapped room type before pushing to Aiosell
 */
export async function getAiosellAvailabilityPreviewAction(
  propertyId: string,
  startDate: string,
  endDate: string
): Promise<{
  success: boolean;
  summary?: MappedRoomAvailabilitySummary[];
  windowsCount?: number;
  error?: string;
}> {
  try {
    const supabase = await createClient();
    const { updates, summary } = await computeMappedAvailabilityForRange(
      supabase,
      propertyId,
      startDate,
      endDate
    );
    return {
      success: true,
      summary,
      windowsCount: updates.length,
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Test live API connectivity with Aiosell and fetch discovered remote rooms/rateplans
 */
export async function testAiosellConnectionAction(propertyId: string): Promise<{
  success: boolean;
  data?: AiosellPropertyDetailsResponse;
  error?: string;
}> {
  try {
    const supabase = await createClient();
    return await testAiosellPropertyConnection(supabase, propertyId);
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Push real dynamic inventory to Aiosell for a date range
 */
export async function triggerAiosellInventoryPushAction(
  propertyId: string,
  startDate: string,
  endDate: string
): Promise<AiosellPushResult> {
  try {
    const supabase = await createClient();
    return await pushPropertyInventoryToAiosell(supabase, propertyId, startDate, endDate);
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Push dynamic room rates to Aiosell (defaults to each mapped PMS room_type.base_rate if rates omitted)
 */
export async function triggerAiosellRatesPushAction(
  propertyId: string,
  startDate: string,
  endDate: string,
  rates?: { roomCode: string; rateplanCode: string; rate: number }[]
): Promise<AiosellPushResult> {
  try {
    const supabase = await createClient();
    return await pushPropertyRatesToAiosell(supabase, propertyId, startDate, endDate, rates);
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Simulate an incoming Aiosell Webhook for sandbox testing from Settings
 */
export async function simulateAiosellWebhookAction(
  payload: AiosellWebhookPayload,
  propertyId?: string
): Promise<{ success: boolean; message: string; reservationId?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const result = await processAiosellWebhook(supabase, payload, {
      explicitPropertyId: propertyId,
      allowPropertyFallback: true,
      triggerAvailabilitySync: false,
    });
    return {
      success: result.success,
      message: result.message,
      reservationId: result.reservationId,
      error: result.error,
    };
  } catch (err: unknown) {
    return {
      success: false,
      message: "Simulation failed",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
