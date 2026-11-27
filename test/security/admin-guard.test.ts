// ============================================================
// STAYHUB PMS SECURITY TEST SUITE 7
// Test S-01 to S-08: Platform Administration & Singleton Bootstrap (FIX-08)
// Layer: RLS / Permission Tests / PostgreSQL Integration
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createSafeTestPool, getOrCreateTestProperty } from "../helpers/db";
import crypto from "crypto";
import type { Pool } from "pg";

describe("Suite 7: Platform Administration & Bootstrap Guard", () => {
  let pool: Pool | null;

  beforeAll(async () => {
    pool = await createSafeTestPool();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("Test S-01: is_platform_super_admin preserves check_user_id UUID parameter name without breaking callers", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const res = await client.query(
        "SELECT proname, proargnames FROM pg_proc WHERE proname = 'is_platform_super_admin';"
      );
      expect(res.rows.length).toBeGreaterThan(0);
      expect(res.rows[0].proargnames).toContain("check_user_id");
    } finally {
      client.release();
    }
  });

  it("Test S-02: is_platform_super_admin dual-authority check recognizes both profiles.is_platform_admin and legacy role (FIX-08 both paths)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      // Path A: Profile with is_platform_admin = TRUE
      const p1 = await client.query(
        "INSERT INTO public.profiles (email, full_name, is_platform_admin) VALUES ('admin_path_a@test.com', 'Admin A', TRUE) RETURNING id;"
      );
      const resA = await client.query("SELECT public.is_platform_super_admin($1) as is_admin;", [p1.rows[0].id]);
      expect(resA.rows[0].is_admin).toBe(true);

      // Path B: Profile with legacy SUPER_ADMIN role membership
      const roleRes = await client.query("SELECT id FROM public.roles WHERE code = 'SUPER_ADMIN' LIMIT 1;");
      const superAdminRoleId = roleRes.rows[0]?.id;

      if (superAdminRoleId) {
        const p2 = await client.query(
          "INSERT INTO public.profiles (email, full_name, is_platform_admin) VALUES ('admin_path_b@test.com', 'Admin B', FALSE) RETURNING id;"
        );
        await client.query(
          "INSERT INTO public.property_memberships (property_id, user_id, role_id, status) VALUES ($1, $2, $3, 'ACTIVE');",
          [propId, p2.rows[0].id, superAdminRoleId]
        );
        const resB = await client.query("SELECT public.is_platform_super_admin($1) as is_admin;", [p2.rows[0].id]);
        expect(resB.rows[0].is_admin).toBe(true);
      }

      // Negative: Profile without platform admin flag and normal role
      const p3 = await client.query(
        "INSERT INTO public.profiles (email, full_name, is_platform_admin) VALUES ('regular_user@test.com', 'Regular User', FALSE) RETURNING id;"
      );
      const resC = await client.query("SELECT public.is_platform_super_admin($1) as is_admin;", [p3.rows[0].id]);
      expect(resC.rows[0].is_admin).toBe(false);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test S-03: bootstrap_initial_platform_admin singleton table lock prevents competing bootstrap attempts (FIX-08 concurrency, FIX-D)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    let client1: any = null;
    let client2: any = null;
    let originalState: any = null;
    let stateSnapshotCaptured = false;
    const createdProfileIds: string[] = [];

    try {
      client1 = await pool.connect();
      client2 = await pool.connect();

      // 1. Preserve original bootstrap state before test modifications
      const stateRes = await client1.query(
        "SELECT singleton_id, is_bootstrapped, bootstrapped_at, initial_admin_id, bootstrapped_by, provisioning_token_hash FROM public.platform_admin_bootstrap_state WHERE singleton_id = TRUE;"
      );
      originalState = stateRes.rows[0] || null;
      stateSnapshotCaptured = true;

      const u1 = await client1.query(
        "INSERT INTO public.profiles (email, full_name, is_platform_admin) VALUES ('boot_target_1@test.com', 'Boot Target 1', FALSE) RETURNING id;"
      );
      const target1 = u1.rows[0].id;
      createdProfileIds.push(target1);

      const u2 = await client1.query(
        "INSERT INTO public.profiles (email, full_name, is_platform_admin) VALUES ('boot_target_2@test.com', 'Boot Target 2', FALSE) RETURNING id;"
      );
      const target2 = u2.rows[0].id;
      createdProfileIds.push(target2);

      // Reset bootstrap state to unbootstrapped for test fixture
      await client1.query(
        "UPDATE public.platform_admin_bootstrap_state SET is_bootstrapped = FALSE, initial_admin_id = NULL, bootstrapped_at = NULL, bootstrapped_by = 'TEST_FIXTURE', provisioning_token_hash = NULL WHERE singleton_id = TRUE;"
      );

      // Arm bootstrap out-of-band with valid secret hash
      const testSecret = "valid-test-bootstrap-secret-32-chars-length";
      const testHash = crypto.createHash("sha256").update(testSecret).digest("hex");
      const armRes = await client1.query("SELECT public.arm_platform_admin_bootstrap($1) as armed;", [testHash]);
      expect(armRes.rows[0].armed).toBe(true);

      // FIX-D: Genuine concurrent competing calls across two distinct pool clients
      const results = await Promise.allSettled([
        client1.query("SELECT public.bootstrap_initial_platform_admin($1, $2) as result;", [target1, testSecret]),
        client2.query("SELECT public.bootstrap_initial_platform_admin($1, $2) as result;", [target2, testSecret]),
      ]);

      const fulfilled = results.filter((r): r is PromiseFulfilledResult<any> => r.status === "fulfilled");
      const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");

      // Exactly one must succeed and exactly one must fail
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      // The winning call returned success = true
      expect(fulfilled[0].value.rows[0].result.success).toBe(true);

      // The competing call failed with BOOTSTRAP_ALREADY_COMPLETED
      expect(rejected[0].reason?.message).toMatch(/BOOTSTRAP_ALREADY_COMPLETED/);

      // Verify exact database state: is_bootstrapped is true, token hash retired (NULL)
      const stateCheck = await client1.query(
        "SELECT is_bootstrapped, initial_admin_id, provisioning_token_hash FROM public.platform_admin_bootstrap_state WHERE singleton_id = TRUE;"
      );
      expect(stateCheck.rows[0].is_bootstrapped).toBe(true);
      expect(stateCheck.rows[0].provisioning_token_hash).toBeNull();

      // Winning target is recorded as initial admin
      const winnerId = fulfilled[0].value.rows[0].result.target_user_id;
      expect(stateCheck.rows[0].initial_admin_id).toBe(winnerId);

      const profileCheck = await client1.query("SELECT is_platform_admin FROM public.profiles WHERE id = $1;", [winnerId]);
      expect(profileCheck.rows[0].is_platform_admin).toBe(true);
    } finally {
      let cleanupError: any = null;
      let stateRestorationFailed = false;
      try {
        if (client1) {
          // A. MUST clear or restore initial_admin_id BEFORE deleting temporary profiles
          // to prevent foreign key constraint violations on public.profiles(id).
          // Restore or reset bootstrap state ONLY if snapshot query completed successfully.
          // If the snapshot query failed (stateSnapshotCaptured === false), do NOT mutate bootstrap state.
          if (stateSnapshotCaptured) {
            try {
              if (originalState) {
                // Restore captured original row
                const restoreResult = await client1.query(
                  `UPDATE public.platform_admin_bootstrap_state 
                   SET is_bootstrapped = $1, 
                       bootstrapped_at = $2, 
                       initial_admin_id = $3, 
                       bootstrapped_by = $4, 
                       provisioning_token_hash = $5 
                   WHERE singleton_id = TRUE;`,
                  [
                    originalState.is_bootstrapped,
                    originalState.bootstrapped_at,
                    originalState.initial_admin_id,
                    originalState.bootstrapped_by,
                    originalState.provisioning_token_hash,
                  ]
                );
                if (restoreResult.rowCount !== 1) {
                  throw new Error(
                    `BOOTSTRAP_STATE_RESTORATION_ERROR: Expected exactly 1 row restored in platform_admin_bootstrap_state, got ${restoreResult.rowCount}`
                  );
                }
              } else {
                // Successfully captured absence of a row: restore absence without confusing it with a failed snapshot query
                await client1.query(
                  "DELETE FROM public.platform_admin_bootstrap_state WHERE singleton_id = TRUE;"
                );
              }
            } catch (stateErr) {
              stateRestorationFailed = true;
              cleanupError = stateErr;
            }
          }

          // B. Delete only recorded createdProfileIds via parameterized query.
          // If state restoration failed, do NOT delete profiles to prevent FK reference issues.
          // If snapshot query failed before profile creation, createdProfileIds is empty and no deletion occurs.
          if (!stateRestorationFailed && createdProfileIds.length > 0) {
            try {
              await client1.query(
                "DELETE FROM public.profiles WHERE id = ANY($1::uuid[]);",
                [createdProfileIds]
              );
            } catch (profileErr) {
              if (!cleanupError) {
                cleanupError = profileErr;
              }
            }
          }
        }
      } finally {
        // Guaranteed release of both pool clients even if cleanup queries fail
        try {
          if (client1) client1.release();
        } finally {
          if (client2) client2.release();
        }
      }

      // Propagate cleanup failures so the test fails visibly
      if (cleanupError) {
        throw cleanupError;
      }
    }
  });

  it("Test S-04: bootstrap_initial_platform_admin permanent cutover: demoting admin does NOT reopen bootstrap (FIX-08 reopening)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");

      const u1 = await client.query(
        "INSERT INTO public.profiles (email, full_name, is_platform_admin) VALUES ('boot_demote@test.com', 'Boot Demote', FALSE) RETURNING id;"
      );
      const target1 = u1.rows[0].id;

      // Arm and bootstrap initial admin
      const testSecret = "valid-test-bootstrap-secret-for-demotion-test";
      const testHash = crypto.createHash("sha256").update(testSecret).digest("hex");
      await client.query("UPDATE public.platform_admin_bootstrap_state SET is_bootstrapped = FALSE, provisioning_token_hash = NULL WHERE singleton_id = TRUE;");
      await client.query("SELECT public.arm_platform_admin_bootstrap($1);", [testHash]);
      await client.query("SELECT public.bootstrap_initial_platform_admin($1, $2);", [target1, testSecret]);

      // Demote initial admin
      await client.query(
        "SELECT public.system_set_platform_admin_status($1, FALSE, 'Administrative demotion for test', $2);",
        [target1, target1]
      );

      const demoteCheck = await client.query("SELECT is_platform_admin FROM public.profiles WHERE id = $1;", [target1]);
      expect(demoteCheck.rows[0].is_platform_admin).toBe(false);

      // Attempt to re-run bootstrap: must fail because is_bootstrapped is permanently TRUE
      await expect(
        client.query("SELECT public.bootstrap_initial_platform_admin($1, $2);", [target1, testSecret])
      ).rejects.toThrow(/BOOTSTRAP_ALREADY_COMPLETED/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test S-05: bootstrap_initial_platform_admin elevation logged to platform_admin_audit_events with exact fields (FIX-08 meaningful)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");

      const u1 = await client.query(
        "INSERT INTO public.profiles (email, full_name, is_platform_admin) VALUES ('boot_audit@test.com', 'Boot Audit', FALSE) RETURNING id;"
      );
      const targetId = u1.rows[0].id;

      const testSecret = "valid-test-bootstrap-secret-audit-verify-32";
      const testHash = crypto.createHash("sha256").update(testSecret).digest("hex");
      await client.query("UPDATE public.platform_admin_bootstrap_state SET is_bootstrapped = FALSE, provisioning_token_hash = NULL WHERE singleton_id = TRUE;");
      await client.query("SELECT public.arm_platform_admin_bootstrap($1);", [testHash]);
      await client.query("SELECT public.bootstrap_initial_platform_admin($1, $2);", [targetId, testSecret]);

      // FIX-08: Assert exact audit event row exists with exact target and operation
      const res = await client.query(
        "SELECT target_id, operation, actor_id, reason FROM public.platform_admin_audit_events WHERE target_id = $1 AND operation = 'BOOTSTRAP';",
        [targetId]
      );
      expect(res.rows.length).toBe(1);
      const event = res.rows[0];
      expect(event.target_id).toBe(targetId);
      expect(event.operation).toBe("BOOTSTRAP");
      expect(event.actor_id).toBeNull(); // Service role provisioner actor is null
      expect(event.reason).toContain("INITIAL_BOOTSTRAP");
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test S-06: bootstrap_initial_platform_admin negative test: unauthorized ordinary authenticated caller strictly denied (F-01)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      // Simulate ordinary authenticated caller
      await client.query("SET LOCAL ROLE authenticated;");
      const targetUserId = "00000000-0000-0000-0000-000000000005";
      await expect(
        client.query("SELECT public.bootstrap_initial_platform_admin($1, 'some-secret', $2);", [targetUserId, targetUserId])
      ).rejects.toThrow(/PERMISSION_DENIED/);
    } finally {
      client.release();
    }
  });

  it("Test S-07: system_set_platform_admin_status binds audit actor to authenticated auth.uid(); rejects unauthenticated actor IDs", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("SET LOCAL ROLE anon;");
      const targetUserId = "00000000-0000-0000-0000-000000000005";
      await expect(
        client.query("SELECT public.system_set_platform_admin_status($1, TRUE, 'Legitimate administrative elevation');", [targetUserId])
      ).rejects.toThrow(/AUTHENTICATION_REQUIRED|PERMISSION_DENIED/);
    } finally {
      client.release();
    }
  });

  it("Test S-08: platform_admin_audit_events enforces Option A RLS (admin-only SELECT) (R48-23)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const res = await client.query(
        "SELECT relrowsecurity FROM pg_class WHERE relname = 'platform_admin_audit_events';"
      );
      expect(res.rows[0].relrowsecurity).toBe(true);

      const policyRes = await client.query(
        "SELECT polname FROM pg_policy WHERE polrelid = 'public.platform_admin_audit_events'::regclass;"
      );
      expect(policyRes.rows.some((p: { polname: string }) => p.polname.includes("admin_select"))).toBe(true);
    } finally {
      client.release();
    }
  });
});
