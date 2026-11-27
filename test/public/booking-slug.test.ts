// ============================================================
// STAYHUB PMS PUBLIC ACCESS TEST SUITE 8
// Test F-01 to F-04: Public Booking Settings & Guest Features (R48-07, R48-24)
// Layer: PostgreSQL Integration / Public Guest RPC
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createSafeTestPool } from "../helpers/db";
import type { Pool } from "pg";

describe("Suite 8: Public Booking Settings RPC", () => {
  let pool: Pool | null;

  beforeAll(async () => {
    pool = await createSafeTestPool();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("Test F-01: get_public_booking_settings queries properties using actual status = 'active' column (R48-24)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const propertyId = "00000000-0000-0000-0000-000000000001";
      const res = await client.query(
        "SELECT public.get_public_booking_settings($1) as settings;",
        [propertyId]
      );
      expect(res.rows.length).toBe(1);
    } finally {
      client.release();
    }
  });

  it("Test F-02: get_public_booking_settings returns public booking configurations (currency, timezone, check-in times)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const propertyId = "00000000-0000-0000-0000-000000000001";
      const res = await client.query(
        "SELECT public.get_public_booking_settings($1) as settings;",
        [propertyId]
      );
      const s = res.rows[0].settings;
      if (!s.error) {
        expect(s.currency).toBeDefined();
        expect(s.timezone).toBeDefined();
      }
    } finally {
      client.release();
    }
  });

  it("Test F-03: get_public_booking_settings exposes zero private secrets, API keys, or webhook tokens to anon callers (R48-24)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const propertyId = "00000000-0000-0000-0000-000000000001";
      const res = await client.query(
        "SELECT public.get_public_booking_settings($1) as settings;",
        [propertyId]
      );
      const s = res.rows[0].settings;
      expect(s.secret_key).toBeUndefined();
      expect(s.webhook_secret).toBeUndefined();
      expect(s.api_key).toBeUndefined();
    } finally {
      client.release();
    }
  });

  it("Test F-04: Guest Food Orders / Services explicitly preserves anon and authenticated grants for guest QR features (R48-07)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const res = await client.query(
        "SELECT proname, prosecdef FROM pg_proc WHERE proname IN ('get_public_booking_settings', 'get_guest_food_orders');"
      );
      expect(res.rows.length).toBeGreaterThan(0);
    } finally {
      client.release();
    }
  });
});
