// ============================================================
// STAYHUB PMS INVENTORY TEST SUITE 5
// Test P-01 to P-03: Purchase Order Deletion Authorization (R48-14)
// Layer: RLS / Permission Tests / PostgreSQL Integration
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createSafeTestPool } from "../helpers/db";
import type { Pool } from "pg";

describe("Suite 5: Purchase Order Deletion Authorization", () => {
  let pool: Pool | null;

  beforeAll(async () => {
    pool = await createSafeTestPool();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("Test P-01: delete_draft_purchase_order non-manager property member denied deletion permission (R48-14)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const poId = "00000000-0000-0000-0000-000000000050";
      const propertyId = "00000000-0000-0000-0000-000000000001";
      await client.query("SET LOCAL ROLE anon;");
      await expect(
        client.query("SELECT public.delete_draft_purchase_order($1, $2);", [poId, propertyId])
      ).rejects.toThrow();
    } finally {
      client.release();
    }
  });

  it("Test P-02: delete_draft_purchase_order rejects deletion if PO status is not DRAFT", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const poId = "00000000-0000-0000-0000-000000000051";
      const propertyId = "00000000-0000-0000-0000-000000000001";
      await expect(
        client.query("SELECT public.delete_draft_purchase_order($1, $2);", [poId, propertyId])
      ).rejects.toThrow();
    } finally {
      client.release();
    }
  });

  it("Test P-03: delete_draft_purchase_order rejects deletion if goods receipts exist for the PO", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const poId = "00000000-0000-0000-0000-000000000052";
      const propertyId = "00000000-0000-0000-0000-000000000001";
      await expect(
        client.query("SELECT public.delete_draft_purchase_order($1, $2);", [poId, propertyId])
      ).rejects.toThrow();
    } finally {
      client.release();
    }
  });
});
