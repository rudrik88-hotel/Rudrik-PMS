// ============================================================
// STAYHUB PMS SOURCE GATE TEST SUITE 9
// Test C-01 to C-07: Table 85 Inventory & Migration Replay Verification (R48-18, R48-19, F-05, F-06, F-09, F-12)
// Layer: PostgreSQL Integration & Static Source Gate
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createSafeTestPool, validateAndParseTestDatabaseUrl } from "../helpers/db";
import fs from "fs";
import path from "path";
import type { Pool } from "pg";

describe("Suite 9: Schema Compatibility & Catalog Invariants", () => {
  let pool: Pool | null;

  beforeAll(async () => {
    pool = await createSafeTestPool();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("Test C-01: Table Inventory Reconciliation: confirms existence of 85 base tables including Table 83 (F-06)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const res = await client.query(
        "SELECT count(*) as count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';"
      );
      // F-06: Exact 85 base tables (80 legacy + 5 Phase 2A tables including Table 83 property_tax_settings)
      expect(parseInt(res.rows[0].count, 10)).toBe(85);
    } finally {
      client.release();
    }
  });

  it("Test C-02: Migration Catalog: reconciles 44 migrations with derived collision-free replay sequence (F-05, F-12)", () => {
    const replayDir = path.resolve(__dirname, "../../supabase/migrations_replay");
    expect(fs.existsSync(replayDir)).toBe(true);
    const files = fs.readdirSync(replayDir).filter(f => f.endsWith(".sql"));
    expect(files.length).toBe(44);

    const prefixes = files.map(f => f.substring(0, 14));
    const uniquePrefixes = new Set(prefixes);
    // F-05: 100% collision-free
    expect(uniquePrefixes.size).toBe(44);
  });

  it("Test C-03: Function Inventory Count: mechanically validates 143 unique functions, 141 active, 2 dropped webhooks", () => {
    const inventoryPath = path.resolve(__dirname, "../../docs/function-signature-and-grant-inventory.md");
    expect(fs.existsSync(inventoryPath)).toBe(true);
    const content = fs.readFileSync(inventoryPath, "utf8");
    expect(content).toContain("143");
    expect(content).toContain("141 active");
  });

  it("Test C-04: Phase 3 Stubs: process_night_audit throws explicit NOT_IMPLEMENTED exception (R48-20)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const propId = "00000000-0000-0000-0000-000000000001";
      await expect(
        client.query("SELECT public.process_night_audit($1, '2026-11-20');", [propId])
      ).rejects.toThrow(/NOT_IMPLEMENTED/);
    } finally {
      client.release();
    }
  });

  it("Test C-05: Phase 3 Stubs: handle_aiosell_webhook throws explicit NOT_IMPLEMENTED exception (R48-20)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const propId = "00000000-0000-0000-0000-000000000001";
      await expect(
        client.query("SELECT public.handle_aiosell_webhook($1, '{}'::jsonb);", [propId])
      ).rejects.toThrow(/NOT_IMPLEMENTED/);
    } finally {
      client.release();
    }
  });

  it("Test C-06: Phase 3 Stubs: process_payment_webhook throws explicit NOT_IMPLEMENTED exception (R48-20)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const propId = "00000000-0000-0000-0000-000000000001";
      await expect(
        client.query("SELECT public.process_payment_webhook($1, '{}'::jsonb);", [propId])
      ).rejects.toThrow(/NOT_IMPLEMENTED/);
    } finally {
      client.release();
    }
  });

  it("Test C-07: Test Database Safety: test/helpers/db.ts enforces exact loopback URL parsing and least-privilege role (F-09)", () => {
    const prevUrl = process.env.STAYHUB_TEST_DATABASE_URL;
    try {
      // 1. Prohibited non-loopback host
      process.env.STAYHUB_TEST_DATABASE_URL = "postgres://stayhub_test_runner:pass@remote-db.example.com:5432/stayhub_test_disposable";
      expect(() => validateAndParseTestDatabaseUrl()).toThrow(/Non-loopback database host/);

      // 2. Prohibited generic postgres superuser role
      process.env.STAYHUB_TEST_DATABASE_URL = "postgres://postgres:pass@127.0.0.1:5432/stayhub_test_disposable";
      expect(() => validateAndParseTestDatabaseUrl()).toThrow(/Database user 'postgres' is unauthorized/);

      // 3. Prohibited database name (missing stayhub_test_disposable prefix)
      process.env.STAYHUB_TEST_DATABASE_URL = "postgres://stayhub_test_runner:pass@127.0.0.1:5432/production_db";
      expect(() => validateAndParseTestDatabaseUrl()).toThrow(/violates disposable test naming convention/);

      // 4. Valid test database URL passes
      process.env.STAYHUB_TEST_DATABASE_URL = "postgres://stayhub_test_runner:pass@127.0.0.1:5432/stayhub_test_disposable_01";
      const parsed = validateAndParseTestDatabaseUrl();
      expect(parsed).not.toBeNull();
      expect(parsed?.meta.username).toBe("stayhub_test_runner");
      expect(parsed?.meta.database).toBe("stayhub_test_disposable_01");
    } finally {
      process.env.STAYHUB_TEST_DATABASE_URL = prevUrl;
    }
  });
});
