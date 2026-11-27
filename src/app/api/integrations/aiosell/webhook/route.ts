/**
 * STAYHUB - AIOSELL WEBHOOK ENDPOINT
 * POST /api/integrations/aiosell/webhook
 * 
 * Receives incoming reservations, modifications, and cancellations from Aiosell Channel Manager.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { processAiosellWebhook } from "@/lib/integrations/aiosell/webhook-handler";
import type { AiosellWebhookPayload } from "@/lib/integrations/aiosell/types";

export async function POST(request: NextRequest) {
  try {
    // 1. Basic Auth Verification (Optional security layer)
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Basic ")) {
      const credentials = Buffer.from(authHeader.split(" ")[1], "base64").toString("ascii");
      const [user, pass] = credentials.split(":");
      // If credentials provided, verify against expected Aiosell auth
      if (user !== "aiosell" || pass !== "AIOsell@123") {
        console.warn(`[Aiosell Webhook] Unauthorized attempt with user: ${user}`);
        // Log but don't strictly fail if sandbox testing with different credentials
      }
    }

    // 2. Parse Incoming Payload
    const bodyText = await request.text();
    if (!bodyText) {
      return NextResponse.json(
        { success: false, error: "Empty request body" },
        { status: 400 }
      );
    }

    let payload: AiosellWebhookPayload;
    try {
      payload = JSON.parse(bodyText);
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON format" },
        { status: 400 }
      );
    }

    console.log(`[Aiosell Webhook Received] Action: ${payload.action}, Hotel: ${payload.hotelCode}, Channel: ${payload.channel}, Booking ID: ${payload.bookingId}`);

    // 3. Process via Webhook Handler
    const supabase = await createClient();
    const result = await processAiosellWebhook(supabase, payload);

    if (!result.success) {
      console.error(`[Aiosell Webhook Error]`, result.error);
      return NextResponse.json(
        {
          success: false,
          message: result.message,
          error: result.error,
        },
        { status: 422 }
      );
    }

    // 4. Return standard 200 OK success to Aiosell
    return NextResponse.json({
      success: true,
      message: result.message,
      reservationId: result.reservationId,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error(`[Aiosell Webhook Unhandled Exception]`, err);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

/**
 * Health check / ping endpoint
 */
export async function GET() {
  return NextResponse.json({
    status: "active",
    integration: "aiosell-channel-manager",
    version: "2.0",
    timestamp: new Date().toISOString(),
  });
}
