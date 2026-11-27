// ============================================================
// STAYHUB PMS CONCURRENCY TEST SUITE 2
// Test R-01: Concurrent Refund Idempotency Replay (R48-02, R48-16, F-08)
// Layer: Multi-Connection Concurrency / PostgreSQL Integration
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createSafeTestPool, getConcurrentClients } from "../helpers/db";
import type { Pool } from "pg";

describe("Suite 2: Refund Idempotency Replay (PostgreSQL Integration)", () => {
  let pool: Pool | null;

  beforeAll(async () => {
    pool = await createSafeTestPool();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("Test R-01: Parallel refund requests with identical key serialize and replay safely", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }

    const { client1, client2 } = await getConcurrentClients(pool);
    try {
      const paymentId = "00000000-0000-0000-0000-000000000010";
      const propertyId = "00000000-0000-0000-0000-000000000001";
      const key = "idemp-refund-concurrent-test-key";
      const performedBy = "00000000-0000-0000-0000-000000000003";

      await client1.query("BEGIN;");
      await client2.query("BEGIN;");

      const res1 = await client1.query(
        "SELECT public.refund_folio_payment_v4($1, $2, $3, $4, $5, $6) as result;",
        [paymentId, propertyId, 50.00, "Customer satisfaction", key, performedBy]
      );

      await client2.query("SET LOCAL statement_timeout = '100ms';");
      await expect(
        client2.query(
          "SELECT public.refund_folio_payment_v4($1, $2, $3, $4, $5, $6) as result;",
          [paymentId, propertyId, 50.00, "Customer satisfaction", key, performedBy]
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
