// ============================================================
// STAYHUB TEST HARNESS: DATABASE CONNECTION HELPER (Phase 2A - F-09)
// Non-bypassable disposable localhost database safety guard
// Strictly enforces least-privilege role: stayhub_test_runner
// Strictly rejects superuser, createdb, createrole, and cloud URLs
// NEVER exposes an unverified or unsafe pool to test suites
// ============================================================

import { Pool, PoolClient } from "pg";

export interface TestDbMetadata {
  hostname: string;
  database: string;
  username: string;
}

/**
 * Validates and parses the test database URL statically.
 * Strictly rejects non-loopback hosts, deceptive domains, production names,
 * and unauthorized roles (generic postgres, superusers).
 */
export function validateAndParseTestDatabaseUrl(): { url: string; meta: TestDbMetadata } | null {
  const rawUrl = process.env.STAYHUB_TEST_DATABASE_URL;
  if (!rawUrl || rawUrl.trim() === "") {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("SECURITY_VIOLATION: Invalid database connection URL format.");
  }

  const hostname = parsed.hostname.toLowerCase();
  const validLoopbacks = ["localhost", "127.0.0.1", "::1", "[::1]"];

  // 1. Strict exact loopback assertion (prevents deceptive hostnames like localhost.attacker.com)
  if (!validLoopbacks.includes(hostname)) {
    throw new Error(
      `SECURITY_VIOLATION: Non-loopback database host '${hostname}'. Only exact loopback hosts (localhost, 127.0.0.1, ::1) are permitted for tests.`
    );
  }

  // 2. Reject remote/cloud indicators in query, host, or protocol
  const fullSearch = (parsed.search + parsed.pathname).toLowerCase();
  const prohibitedCloudMarkers = ["supabase.co", "aws", "neon.tech", "pooler", "staging", "prod", "production"];
  for (const marker of prohibitedCloudMarkers) {
    if (fullSearch.includes(marker)) {
      throw new Error(
        `SECURITY_VIOLATION: Database URL contains prohibited staging/production/cloud indicator '${marker}'.`
      );
    }
  }

  // 3. F-09: Dedicated disposable test database naming convention (must start with stayhub_test_disposable)
  const dbName = parsed.pathname.replace(/^\//, "");
  if (!dbName.startsWith("stayhub_test_disposable")) {
    throw new Error(
      `SECURITY_VIOLATION: Database '${dbName}' violates disposable test naming convention (must start with 'stayhub_test_disposable').`
    );
  }

  // 4. F-09: Dedicated least-privilege test role convention (generic 'postgres' and superusers strictly removed)
  const username = parsed.username.toLowerCase();
  const validTestRoles = ["stayhub_test_runner"];
  if (!validTestRoles.includes(username)) {
    throw new Error(
      `SECURITY_VIOLATION: Database user '${username}' is unauthorized. Generic 'postgres' and default superuser accounts are prohibited; tests require dedicated least-privilege role 'stayhub_test_runner'.`
    );
  }

  return {
    url: rawUrl,
    meta: {
      hostname,
      database: dbName,
      username,
    },
  };
}

export function getTestDatabaseUrl(): string | null {
  const result = validateAndParseTestDatabaseUrl();
  return result ? result.url : null;
}

/**
 * Runtime assertion after connecting to guarantee safety before running tests.
 * Statically and dynamically validates database isolation, role identity,
 * and explicitly asserts that rolsuper, rolcreatedb, and rolcreaterole are FALSE.
 */
export async function assertRuntimeSafety(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    const res = await client.query("SELECT current_database() as db, current_user as usr;");
    const db = res.rows[0].db;
    const usr = res.rows[0].usr;

    if (!db.startsWith("stayhub_test_disposable")) {
      throw new Error(`RUNTIME_SAFETY_VIOLATION: Connected to unauthorized database '${db}'. Must begin with stayhub_test_disposable.`);
    }

    if (usr !== "stayhub_test_runner") {
      throw new Error(`RUNTIME_SAFETY_VIOLATION: Connected using unauthorized role '${usr}'. Only 'stayhub_test_runner' is permitted.`);
    }

    // FIX-06: Reject SUPERUSER, CREATEDB, CREATEROLE, and BYPASSRLS privileges
    const rolePrivs = await client.query(
      "SELECT rolsuper, rolcreatedb, rolcreaterole, rolbypassrls FROM pg_roles WHERE rolname = current_user;"
    );
    if (!rolePrivs || rolePrivs.rows.length === 0) {
      throw new Error(`RUNTIME_SAFETY_VIOLATION: Inconclusive role check. Role '${usr}' not found in pg_roles.`);
    }

    const { rolsuper, rolcreatedb, rolcreaterole, rolbypassrls } = rolePrivs.rows[0];
    if (rolsuper === null || rolcreatedb === null || rolcreaterole === null || rolbypassrls === null) {
      throw new Error(`RUNTIME_SAFETY_VIOLATION: Inconclusive role privileges for '${usr}'. System catalogs returned null values.`);
    }

    if (rolsuper || rolcreatedb || rolcreaterole || rolbypassrls) {
      throw new Error(
        `RUNTIME_SAFETY_VIOLATION: Role '${usr}' possesses excessive administrative privileges (rolsuper: ${rolsuper}, rolcreatedb: ${rolcreatedb}, rolcreaterole: ${rolcreaterole}, rolbypassrls: ${rolbypassrls}). Test execution requires least-privilege role without SUPERUSER, CREATEDB, CREATEROLE, or BYPASSRLS.`
      );
    }

    // FIX-C: Cycle-safe recursive role inheritance check detecting rolsuper, rolbypassrls, rolcreatedb, and rolcreaterole
    const memberCheck = await client.query(`
      WITH RECURSIVE member_roles AS (
        -- Base case: direct parent roles of current_user
        SELECT m.roleid, ARRAY[m.member, m.roleid] AS path
        FROM pg_auth_members m
        JOIN pg_roles u ON u.oid = m.member
        WHERE u.rolname = current_user
        UNION ALL
        -- Recursive step: transitive parent roles avoiding cycles
        SELECT m.roleid, mr.path || m.roleid
        FROM pg_auth_members m
        JOIN member_roles mr ON m.member = mr.roleid
        WHERE NOT (m.roleid = ANY(mr.path))
      )
      SELECT DISTINCT r.rolname, r.rolsuper, r.rolbypassrls, r.rolcreatedb, r.rolcreaterole
      FROM member_roles mr
      JOIN pg_roles r ON r.oid = mr.roleid
      WHERE r.rolsuper OR r.rolbypassrls OR r.rolcreatedb OR r.rolcreaterole;
    `);
    if (memberCheck && memberCheck.rows.length > 0) {
      const parentRoles = memberCheck.rows.map((r: { rolname: string }) => r.rolname).join(", ");
      throw new Error(
        `RUNTIME_SAFETY_VIOLATION: Role '${usr}' transitively inherits excessive administrative privileges through membership in privileged parent role(s): ${parentRoles}. Test execution requires least-privilege role without SUPERUSER, CREATEDB, CREATEROLE, or BYPASSRLS.`
      );
    }
  } finally {
    client.release();
  }
}

/**
 * Creates and verifies a test connection pool.
 * Crucially, connects immediately and verifies all runtime safety constraints
 * (database name, least-privilege role, rolsuper=false, rolcreatedb=false, rolcreaterole=false)
 * BEFORE exposing the pool to callers.
 * If STAYHUB_TEST_DATABASE_URL is not set, returns null.
 * If any safety constraint is violated, FAILS CLOSED immediately (destroys pool and throws).
 */
export async function createSafeTestPool(): Promise<Pool | null> {
  const result = validateAndParseTestDatabaseUrl();
  if (!result) return null;

  const pool = new Pool({
    connectionString: result.url,
    max: 10,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 5000,
  });

  try {
    await assertRuntimeSafety(pool);
    return pool;
  } catch (err) {
    await pool.end().catch(() => {});
    throw err;
  }
}

/**
 * Async alias to createSafeTestPool() to prevent unverified pool exposure.
 */
export async function createTestPool(): Promise<Pool | null> {
  return createSafeTestPool();
}

/**
 * Creates two independent pooled database clients for true multi-connection concurrency testing.
 */
export async function getConcurrentClients(pool: Pool): Promise<{ client1: PoolClient; client2: PoolClient }> {
  const client1 = await pool.connect();
  const client2 = await pool.connect();
  return { client1, client2 };
}

/**
 * Ensures a valid deterministic test property fixture exists.
 * Returns existing property ID if present in the database.
 * Otherwise, creates a valid organization and property fixture within the current client session.
 * When called inside a transaction (BEGIN/ROLLBACK), newly created fixtures are automatically cleaned up,
 * ensuring tests do not modify shared fixtures.
 */
export async function getOrCreateTestProperty(client: PoolClient): Promise<string> {
  const propRes = await client.query("SELECT id FROM public.properties LIMIT 1;");
  if (propRes.rows.length > 0 && propRes.rows[0].id) {
    return propRes.rows[0].id;
  }

  // Create deterministic organization fixture if none exists
  const orgRes = await client.query("SELECT id FROM public.organizations LIMIT 1;");
  let orgId = orgRes.rows[0]?.id;
  if (!orgId) {
    const newOrg = await client.query(
      "INSERT INTO public.organizations (name, slug) VALUES ('Test Organization', 'test-org-fixture-' || substr(gen_random_uuid()::text, 1, 8)) RETURNING id;"
    );
    orgId = newOrg.rows[0].id;
  }

  const newProp = await client.query(
    `INSERT INTO public.properties (
      organization_id, name, slug, address_line_1, city, state, postal_code, country, currency, status
    ) VALUES (
      $1, 'Test Hotel Property', 'test-prop-fixture-' || substr(gen_random_uuid()::text, 1, 8), '100 Test St', 'Mumbai', 'Maharashtra', '400001', 'India', 'INR', 'active'
    ) RETURNING id;`,
    [orgId]
  );
  return newProp.rows[0].id;
}
