// ============================================================
// STAYHUB PMS CONCURRENCY TEST SUITE 1
// Test B-01: Booking Advisory Lock Concurrency (R48-16)
// Layer: Multi-Connection Concurrency / PostgreSQL Integration
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createSafeTestPool, getConcurrentClients } from "../helpers/db";
import type { Pool } from "pg";

describe("Suite 1: Booking Advisory Lock Concurrency (PostgreSQL Integration)", () => {
  let pool: Pool | null;

  beforeAll(async () => {
    pool = await createSafeTestPool();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("Test B-01: Parallel room booking calls serialize via create_reservation_atomic", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }

    const { client1, client2 } = await getConcurrentClients(pool);
    try {
      const propertyId = "00000000-0000-0000-0000-000000000001";
      const roomTypeId = "00000000-0000-0000-0000-000000000002";
      const guestId = "00000000-0000-0000-0000-000000000003";
      const checkIn = "2026-12-01";
      const checkOut = "2026-12-05";

      await client1.query("BEGIN;");
      await client2.query("BEGIN;");

      const res1 = await client1.query(
        "SELECT public.create_reservation_atomic($1, $2, $3, $4, $5, $6) as result;",
        [propertyId, guestId, roomTypeId, checkIn, checkOut, 200.00]
      );
      expect(res1.rows[0].result.success).toBe(true);

      await client2.query("SET LOCAL statement_timeout = '100ms';");
      await expect(
        client2.query(
          "SELECT public.create_reservation_atomic($1, $2, $3, $4, $5, $6) as result;",
          [propertyId, guestId, roomTypeId, checkIn, checkOut, 200.00]
        )
      ).rejects.toThrow();

      await client1.query("COMMIT;");
      await client2.query("ROLLBACK;");
    } finally {
      client1.release();
      client2.release();
    }
  });
});
