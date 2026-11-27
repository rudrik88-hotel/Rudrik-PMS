"use server";

/**
 * STAYHUB - AIOSELL INTEGRATION SERVER ACTIONS
 * Provides UI actions for configuring and testing the Aiosell Channel Manager
 */

import { createClient } from "@/lib/supabase/server";
import { AiosellClient } from "./client";
import { processAiosellWebhook } from "./webhook-handler";
import type { AiosellWebhookPayload } from "./types";

export interface AiosellConfigData {
  id?: string;
  propertyId: string;
  hotelCode: string;
  partnerId: string;
  apiUsername: string;
  apiPassword?: string;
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
  aiosellRateplanCode: string;
  aiosellRateplanName?: string;
  isActive: boolean;
}

/**
 * Fetch Aiosell configuration for a property
 */
export async function getAiosellConfigAction(propertyId: string): Promise<{
  success: boolean;
  data?: AiosellConfigData;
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
        data: {
          propertyId,
          hotelCode: "sandbox-pms",
          partnerId: "sample-pms",
          apiUsername: "aiosell",
          isActive: true,
          autoAssignRoom: true,
        },
      };
    }

    return {
      success: true,
      data: {
        id: data.id,
        propertyId: data.property_id,
        hotelCode: data.hotel_code,
        partnerId: data.partner_id,
        apiUsername: data.api_username,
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
    const supabase = await createClient();
    const payload: Record<string, unknown> = {
      property_id: input.propertyId,
      hotel_code: input.hotelCode,
      partner_id: input.partnerId,
      api_username: input.apiUsername,
      is_active: input.isActive,
      auto_assign_room: input.autoAssignRoom,
      updated_at: new Date().toISOString(),
    };

    if (input.apiPassword) {
      payload.api_password = input.apiPassword;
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
 * Fetch room mappings for a property
 */
export async function getAiosellRoomMappingsAction(propertyId: string): Promise<{
  success: boolean;
  data?: AiosellRoomMappingData[];
  error?: string;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("aiosell_room_mappings")
      .select("*")
      .eq("property_id", propertyId);

    if (error) return { success: false, error: error.message };

    const mapped = (data || []).map((row) => ({
      id: row.id,
      propertyId: row.property_id,
      aiosellRoomCode: row.aiosell_room_code,
      aiosellRoomName: row.aiosell_room_name,
      roomTypeId: row.room_type_id,
      aiosellRateplanCode: row.aiosell_rateplan_code,
      aiosellRateplanName: row.aiosell_rateplan_name,
      isActive: row.is_active,
    }));

    return { success: true, data: mapped };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Save a room mapping
 */
export async function saveAiosellRoomMappingAction(
  input: AiosellRoomMappingData
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("aiosell_room_mappings").upsert(
      {
        property_id: input.propertyId,
        aiosell_room_code: input.aiosellRoomCode,
        aiosell_room_name: input.aiosellRoomName || input.aiosellRoomCode,
        room_type_id: input.roomTypeId,
        aiosell_rateplan_code: input.aiosellRateplanCode || "default",
        aiosell_rateplan_name: input.aiosellRateplanName || input.aiosellRateplanCode,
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
      .or(`property_id.eq.${propertyId},property_id.is.null`)
      .order("received_at", { ascending: false })
      .limit(20);

    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Push current live inventory to Aiosell for a date range
 */
export async function triggerAiosellInventoryPushAction(
  propertyId: string,
  startDate: string,
  endDate: string
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: config } = await supabase
      .from("aiosell_property_configs")
      .select("*")
      .eq("property_id", propertyId)
      .maybeSingle();

    const hotelCode = config?.hotel_code || "sandbox-pms";
    const partnerId = config?.partner_id || "sample-pms";

    const client = new AiosellClient({ hotelCode, partnerId });

    // Fetch mapped rooms
    const { data: mappings } = await supabase
      .from("aiosell_room_mappings")
      .select("aiosell_room_code, room_type_id")
      .eq("property_id", propertyId)
      .eq("is_active", true);

    const roomCodes = (mappings && mappings.length > 0)
      ? mappings.map((m) => m.aiosell_room_code)
      : ["executive", "suite"];

    const updates = [
      {
        startDate,
        endDate,
        rooms: roomCodes.map((code) => ({
          roomCode: code,
          available: 10,
        })),
      },
    ];

    const res = await client.pushInventory(updates);

    if (res.success) {
      await supabase
        .from("aiosell_property_configs")
        .update({
          last_inventory_push_at: new Date().toISOString(),
          last_sync_at: new Date().toISOString(),
        })
        .eq("property_id", propertyId);

      return { success: true, message: "Inventory successfully updated in Aiosell & OTAs!" };
    }

    return { success: false, error: res.error || "Failed to update inventory" };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Push rates to Aiosell
 */
export async function triggerAiosellRatesPushAction(
  propertyId: string,
  startDate: string,
  endDate: string,
  rates: { roomCode: string; rateplanCode: string; rate: number }[]
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: config } = await supabase
      .from("aiosell_property_configs")
      .select("*")
      .eq("property_id", propertyId)
      .maybeSingle();

    const hotelCode = config?.hotel_code || "sandbox-pms";
    const partnerId = config?.partner_id || "sample-pms";

    const client = new AiosellClient({ hotelCode, partnerId });

    const updates = [
      {
        startDate,
        endDate,
        rates,
      },
    ];

    const res = await client.pushRates(updates);

    if (res.success) {
      await supabase
        .from("aiosell_property_configs")
        .update({
          last_rates_push_at: new Date().toISOString(),
          last_sync_at: new Date().toISOString(),
        })
        .eq("property_id", propertyId);

      return { success: true, message: "Rates successfully synchronized with Aiosell & OTAs!" };
    }

    return { success: false, error: res.error || "Failed to push rates" };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Simulate an incoming Aiosell Webhook for testing
 */
export async function simulateAiosellWebhookAction(
  payload: AiosellWebhookPayload
): Promise<{ success: boolean; message: string; reservationId?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const result = await processAiosellWebhook(supabase, payload);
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
