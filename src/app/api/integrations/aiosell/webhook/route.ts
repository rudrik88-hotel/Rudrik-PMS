import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { processAiosellWebhook } from "@/lib/integrations/aiosell/webhook-handler";
import { AiosellWebhookPayload } from "@/lib/integrations/aiosell/types";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseBasicAuthHeader(authHeader: string | null): { user: string; pass: string } | null {
  if (!authHeader || !authHeader.startsWith("Basic ")) {
    return null;
  }
  try {
    const encoded = authHeader.slice(6).trim();
    const decoded = Buffer.from(encoded, "base64").toString("utf8");
    const colonIdx = decoded.indexOf(":");
    if (colonIdx === -1) return null;
    return {
      user: decoded.slice(0, colonIdx),
      pass: decoded.slice(colonIdx + 1),
    };
  } catch {
    return null;
  }
}

/**
 * POST /api/integrations/aiosell/webhook
 * Inbound Aiosell Channel Manager webhook for OTA bookings (Booking.com, GoMMT, Agoda, Airbnb, Expedia)
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = createAdminClient();

    // 1. Parse Basic Auth Header
    const authHeader = request.headers.get("authorization");
    const parsedCreds = parseBasicAuthHeader(authHeader);

    // 2. Parse Incoming JSON Payload
    let payload: AiosellWebhookPayload;
    try {
      payload = (await request.json()) as AiosellWebhookPayload;
    } catch {
      return NextResponse.json(
        { success: false, error: "INVALID_JSON", message: "Invalid JSON payload" },
        { status: 400 }
      );
    }

    // 3. Enforce HTTP Basic Auth (supports global env credentials OR property-specific Aiosell credentials)
    const enforceAuth = process.env.AIOSELL_WEBHOOK_ENFORCE_AUTH !== "false";
    if (enforceAuth) {
      if (!parsedCreds) {
        return NextResponse.json(
          { success: false, error: "UNAUTHORIZED", message: "Missing HTTP Basic Authorization header" },
          {
            status: 401,
            headers: { "WWW-Authenticate": 'Basic realm="Rudrik PMS Aiosell Webhook"' },
          }
        );
      }

      const envUser = process.env.AIOSELL_WEBHOOK_USERNAME || "aiosell";
      const envPass = process.env.AIOSELL_WEBHOOK_PASSWORD || "AIOsell@123";
      let authorized = safeEqual(parsedCreds.user, envUser) && safeEqual(parsedCreds.pass, envPass);

      if (!authorized && payload.hotelCode) {
        const { data: propConfig } = await supabase
          .from("aiosell_property_configs")
          .select("api_username, api_password, webhook_secret")
          .eq("hotel_code", payload.hotelCode)
          .maybeSingle();

        if (propConfig) {
          const matchesApiCreds =
            Boolean(propConfig.api_username && propConfig.api_password) &&
            safeEqual(parsedCreds.user, String(propConfig.api_username)) &&
            safeEqual(parsedCreds.pass, String(propConfig.api_password));
          const matchesWebhookSecret =
            Boolean(propConfig.webhook_secret) &&
            safeEqual(parsedCreds.pass, String(propConfig.webhook_secret));

          authorized = matchesApiCreds || matchesWebhookSecret;
        }
      }

      if (!authorized) {
        console.warn(`[Aiosell Webhook] Unauthorized attempt for hotelCode=${payload.hotelCode || "unknown"} user=${parsedCreds.user}`);
        return NextResponse.json(
          { success: false, error: "UNAUTHORIZED", message: "Invalid webhook credentials" },
          {
            status: 401,
            headers: { "WWW-Authenticate": 'Basic realm="Rudrik PMS Aiosell Webhook"' },
          }
        );
      }
    }

    console.info(
      `[Aiosell Webhook Received] Action=${payload.action} | Hotel=${payload.hotelCode} | Channel=${payload.channel} | ID=${payload.bookingId}`
    );

    // 4. Process via Service-Role Webhook Handler
    const result = await processAiosellWebhook(supabase, payload, {
      allowPropertyFallback: false,
      triggerAvailabilitySync: true,
    });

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

    // 5. Return standard 200 OK success to Aiosell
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
    service: "Rudrik Hotel PMS",
    version: "2.0",
    timestamp: new Date().toISOString(),
  });
}
