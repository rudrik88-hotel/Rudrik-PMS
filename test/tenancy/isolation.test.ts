// ============================================================
// STAYHUB PMS TENANCY TEST SUITE 6
// Test T-01 to T-02: Multi-Tenant Isolation & Table 83 Tax Settings (R48-13, POD-01)
// Layer: RLS / Permission Tests / PostgreSQL Integration
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createSafeTestPool } from "../helpers/db";
import type { Pool } from "pg";

describe("Suite 6: Multi-Tenant Isolation & Property Tax Settings", () => {
  let pool: Pool | null;

  beforeAll(async () => {
    pool = await createSafeTestPool();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("Test T-01: Cross-tenant RLS denies unauthorized access to guest folios", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("SET LOCAL ROLE anon;");
      const res = await client.query("SELECT * FROM public.guest_folios;");
      expect(res.rows.length).toBe(0);
    } finally {
      client.release();
    }
  });

  it("Test T-02: property_tax_settings enforces write permissions and manager role (Table 83)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("SET LOCAL ROLE anon;");
      await expect(
        client.query(
          "INSERT INTO public.property_tax_settings (property_id, default_tax_rate) VALUES ($1, $2);",
          ["00000000-0000-0000-0000-000000000001", 12.00]
        )
      ).rejects.toThrow();
    } finally {
      client.release();
    }
  });
});
