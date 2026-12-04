// ============================================================
// STAYHUB PMS WEBHOOK TEST SUITE 3
// Test W-01 to W-14: Webhook Fencing & Cryptographic Invariants (FIX-01, FIX-03, FIX-07)
// Layer: PostgreSQL Integration / Webhook Lease Fencing & Cryptographic Unit
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createSafeTestPool, getOrCreateTestProperty } from "../helpers/db";
import { LocalMockKmsProvider, LOCAL_MOCK_KMS_KEY_ID } from "../../src/lib/security/kms/mock-provider";
import { encryptWebhookPayload, decryptWebhookPayload, formatWebhookAAD } from "../../src/lib/security/kms/envelope";
import crypto from "crypto";
import type { Pool } from "pg";

describe("Suite 3: Webhook Fencing & KMS Cryptography", () => {
  let pool: Pool | null;

  beforeAll(async () => {
    pool = await createSafeTestPool();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("Test W-01: Batch claim generates unique lease tokens for each event row (FIX-07 exact count)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      // Seed 3 fresh pending events
      const evt1 = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_w01_1', 'charge.refunded', 'PENDING', 'c1', 'd1', 'iv1', 'tag1') RETURNING id;",
        [propId]
      );
      const evt2 = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_w01_2', 'charge.refunded', 'PENDING', 'c2', 'd2', 'iv2', 'tag2') RETURNING id;",
        [propId]
      );
      const evt3 = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_w01_3', 'charge.refunded', 'PENDING', 'c3', 'd3', 'iv3', 'tag3') RETURNING id;",
        [propId]
      );

      const res = await client.query(
        "SELECT * FROM public.claim_unprocessed_payment_webhook_batch($1, $2, $3);",
        ["worker-test-01", 3, 60]
      );

      // FIX-07: Assert exact row count claimed equals batch size
      expect(res.rows.length).toBe(3);

      // Assert every lease token is unique and non-null
      const tokens = new Set(res.rows.map(r => r.lease_token));
      expect(tokens.size).toBe(3);

      // Assert lease duration and worker attribution
      for (const row of res.rows) {
        expect(row.worker_id).toBe("worker-test-01");
        expect(row.status).toBe("PROCESSING");
        expect(new Date(row.lease_expires_at).getTime()).toBeGreaterThan(Date.now());
      }
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test W-02: Expired PROCESSING events are reclaimed by second worker (FIX-01, FIX-07 lease recovery)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      // Seed an event in PROCESSING whose lease has expired 30 seconds ago
      const expiredEvt = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_expired_01', 'charge.refunded', 'PROCESSING', 'stale-worker', gen_random_uuid(), clock_timestamp() - interval '30 seconds', 'c', 'd', 'iv', 'tag') RETURNING id, lease_token;",
        [propId]
      );
      const expiredId = expiredEvt.rows[0].id;
      const oldLeaseToken = expiredEvt.rows[0].lease_token;

      // Second worker claims batch
      const res = await client.query(
        "SELECT * FROM public.claim_unprocessed_payment_webhook_batch($1, $2, $3);",
        ["recovering-worker", 1, 60]
      );

      expect(res.rows.length).toBe(1);
      const reclaimedRow = res.rows[0];
      expect(reclaimedRow.id).toBe(expiredId);
      expect(reclaimedRow.worker_id).toBe("recovering-worker");
      expect(reclaimedRow.lease_token).not.toBe(oldLeaseToken);
      expect(new Date(reclaimedRow.lease_expires_at).getTime()).toBeGreaterThan(Date.now());
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test W-03: Batch size bounded between 1 and 100; lease duration between 5 and 300s", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await expect(
        client.query("SELECT * FROM public.claim_unprocessed_payment_webhook_batch('worker-b', 0, 60);")
      ).rejects.toThrow(/INVALID_BATCH_SIZE/);

      await expect(
        client.query("SELECT * FROM public.claim_unprocessed_payment_webhook_batch('worker-b', 101, 60);")
      ).rejects.toThrow(/INVALID_BATCH_SIZE/);

      await expect(
        client.query("SELECT * FROM public.claim_unprocessed_payment_webhook_batch('worker-b', 10, 4);")
      ).rejects.toThrow(/INVALID_LEASE_DURATION/);

      await expect(
        client.query("SELECT * FROM public.claim_unprocessed_payment_webhook_batch('worker-b', 10, 301);")
      ).rejects.toThrow(/INVALID_LEASE_DURATION/);
    } finally {
      client.release();
    }
  });

  it("Test W-04: Stale worker lease update is rejected by lease fencing predicate (FIX-01, FIX-07 fencing)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const token1 = crypto.randomUUID();
      const token2 = crypto.randomUUID();

      // Event is currently held by Worker 2 with token2
      const evt = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_fence_01', 'charge.refunded', 'PROCESSING', 'worker-2', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token2]
      );
      const eventId = evt.rows[0].id;

      // Stale Worker 1 attempts to complete event using expired token1
      const res = await client.query(
        "SELECT public.complete_payment_webhook_event($1, $2) as completed;",
        [eventId, token1]
      );

      // Must return false
      expect(res.rows[0].completed).toBe(false);

      // Verify database state: status remains PROCESSING, lease_token remains token2
      const check = await client.query("SELECT status, worker_id, lease_token FROM public.payment_gateway_events WHERE id = $1;", [eventId]);
      expect(check.rows[0].status).toBe("PROCESSING");
      expect(check.rows[0].worker_id).toBe("worker-2");
      expect(check.rows[0].lease_token).toBe(token2);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test W-05: Transition to COMPLETED clears lease token and active lease expiry (FIX-07 exact state)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const validToken = crypto.randomUUID();
      const evt = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_comp_01', 'charge.refunded', 'PROCESSING', 'worker-valid', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, validToken]
      );
      const eventId = evt.rows[0].id;

      const res = await client.query(
        "SELECT public.complete_payment_webhook_event($1, $2) as completed;",
        [eventId, validToken]
      );
      expect(res.rows[0].completed).toBe(true);

      // FIX-07: Verify exact database state transition
      const check = await client.query("SELECT status, lease_token, lease_expires_at FROM public.payment_gateway_events WHERE id = $1;", [eventId]);
      expect(check.rows[0].status).toBe("COMPLETED");
      expect(check.rows[0].lease_token).toBeNull();
      expect(check.rows[0].lease_expires_at).toBeNull();
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test W-06: Attempts incremented; transition to DEAD_LETTER after 5 attempts (FIX-07 state transitions)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const token = crypto.randomUUID();
      // Seed event at attempt 4
      const evt = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, attempts, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_dl_01', 'charge.refunded', 'PROCESSING', 4, 'worker-fail', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token]
      );
      const eventId = evt.rows[0].id;

      const res = await client.query(
        "SELECT public.fail_payment_webhook_event($1, $2, 'PROVIDER_TIMEOUT', 'Final attempt failure', '{\"retry\": false}'::jsonb) as failed;",
        [eventId, token]
      );
      expect(res.rows[0].failed).toBe(true);

      // FIX-07: Assert attempts incremented to 5 and status transitioned to DEAD_LETTER
      const check = await client.query("SELECT status, attempts, error_message FROM public.payment_gateway_events WHERE id = $1;", [eventId]);
      expect(check.rows[0].attempts).toBe(5);
      expect(check.rows[0].status).toBe("DEAD_LETTER");
      expect(check.rows[0].error_message).toContain("Final attempt failure");
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test W-07: Diagnostic metadata persisted into append-only payment_webhook_attempts (FIX-07 immutability trigger)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const token = crypto.randomUUID();
      const evt = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, attempts, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_imm_01', 'charge.refunded', 'PROCESSING', 0, 'worker-imm', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token]
      );
      const eventId = evt.rows[0].id;

      // Fail event to generate row in payment_webhook_attempts
      await client.query(
        "SELECT public.fail_payment_webhook_event($1, $2, 'ERR_01', 'Detail error', '{}'::jsonb);",
        [eventId, token]
      );

      const attemptCheck = await client.query("SELECT id FROM public.payment_webhook_attempts WHERE event_id = $1;", [eventId]);
      expect(attemptCheck.rows.length).toBe(1);
      const attemptId = attemptCheck.rows[0].id;

      // FIX-07: Verify trigger prevent_audit_mutation rejects UPDATE
      await expect(
        client.query("UPDATE public.payment_webhook_attempts SET error_code = 'MUTATED' WHERE id = $1;", [attemptId])
      ).rejects.toThrow(/CANNOT_MODIFY|IMMUTABLE|prevent_audit_mutation/);

      // Verify trigger prevent_audit_mutation rejects DELETE
      await expect(
        client.query("DELETE FROM public.payment_webhook_attempts WHERE id = $1;", [attemptId])
      ).rejects.toThrow(/CANNOT_MODIFY|IMMUTABLE|prevent_audit_mutation/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test W-08: Error message sanitized and truncated to exactly 500 characters (FIX-07 truncation)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const token = crypto.randomUUID();
      const evt = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, attempts, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_trunc_01', 'charge.refunded', 'PROCESSING', 0, 'worker-trunc', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token]
      );
      const eventId = evt.rows[0].id;

      const longMessage = "X".repeat(1200);
      await client.query(
        "SELECT public.fail_payment_webhook_event($1, $2, 'ERR_OVERFLOW', $3, '{}'::jsonb);",
        [eventId, token, longMessage]
      );

      // FIX-07: Verify actual persisted message length and content
      const check = await client.query(
        "SELECT error_detail FROM public.payment_webhook_attempts WHERE event_id = $1;",
        [eventId]
      );
      expect(check.rows.length).toBe(1);
      const storedDetail = check.rows[0].error_detail;
      expect(storedDetail.length).toBe(500);
      expect(storedDetail).toBe("X".repeat(500));
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test W-09: Ciphertext-only ingestion rejects payloads missing ciphertext, DEK, IV, or tag", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);
      await expect(
        client.query(
          "SELECT public.ingest_payment_gateway_event($1, 'STRIPE', 'evt_123', 'charge.refunded', NULL, 'dek', 'iv', 'tag');",
          [propId]
        )
      ).rejects.toThrow(/INVALID_PAYLOAD/);

      await expect(
        client.query(
          "SELECT public.ingest_payment_gateway_event($1, 'STRIPE', 'evt_123', 'charge.refunded', 'cipher', '', 'iv', 'tag');",
          [propId]
        )
      ).rejects.toThrow(/INVALID_PAYLOAD/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test W-10: Deduplication on (property_id, gateway, external_event_id) preserves state (FIX-07 fixtures & cleanup)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);
      const extEventId = "evt_dedup_fixture_" + Date.now();

      const id1 = await client.query(
        "SELECT public.ingest_payment_gateway_event($1, 'STRIPE', $2, 'charge.refunded', 'cipher1', 'dek1', 'iv1', 'tag1') as id;",
        [propId, extEventId]
      );
      const id2 = await client.query(
        "SELECT public.ingest_payment_gateway_event($1, 'STRIPE', $2, 'charge.refunded', 'cipher2', 'dek2', 'iv2', 'tag2') as id;",
        [propId, extEventId]
      );

      // Returns existing event UUID on duplicate delivery
      expect(id1.rows[0].id).toBe(id2.rows[0].id);

      // Verify exactly one row in database
      const countCheck = await client.query(
        "SELECT count(*) as count, payload_ciphertext FROM public.payment_gateway_events WHERE property_id = $1 AND gateway = 'STRIPE' AND external_event_id = $2 GROUP BY payload_ciphertext;",
        [propId, extEventId]
      );
      expect(countCheck.rows.length).toBe(1);
      expect(parseInt(countCheck.rows[0].count, 10)).toBe(1);
      // Preserves original ciphertext
      expect(countCheck.rows[0].payload_ciphertext).toBe("cipher1");
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  // Cryptographic Unit Tests (pure TypeScript - run statically)
  it("Test W-11: LocalMockKmsProvider.generateDataKey AES-256-GCM DEK wrapping with AAD (R46-14)", async () => {
    const kms = new LocalMockKmsProvider();
    const propertyId = "prop-test-01";
    const { plaintextDek, encryptedDek, kmsKeyId } = await kms.generateDataKey(propertyId);
    expect(plaintextDek.length).toBe(32);
    expect(encryptedDek.length).toBe(60);
    expect(kmsKeyId).toBe(LOCAL_MOCK_KMS_KEY_ID);
  });

  it("Test W-12: LocalMockKmsProvider.decryptDataKey AES-256-GCM DEK unwrapping with identical AAD (R46-14)", async () => {
    const kms = new LocalMockKmsProvider();
    const propertyId = "prop-test-02";
    const { plaintextDek, encryptedDek, kmsKeyId } = await kms.generateDataKey(propertyId);
    const unwrapped = await kms.decryptDataKey(encryptedDek, kmsKeyId);
    expect(unwrapped.equals(plaintextDek)).toBe(true);
  });

  it("Test W-13: LocalMockKmsProvider Guard: fail-closed throw if NODE_ENV === 'production' (R46-15)", () => {
    const prevEnv = process.env.NODE_ENV;
    try {
      Reflect.set(process.env, "NODE_ENV", "production");
      expect(() => new LocalMockKmsProvider()).toThrow(/strictly forbidden in production/);
    } finally {
      Reflect.set(process.env, "NODE_ENV", prevEnv);
    }
  });

  it("Test W-14: decryptWebhookPayload fails with authentication error when propertyId/eventId tampered (R46-16)", async () => {
    const kms = new LocalMockKmsProvider();
    const payload = JSON.stringify({ amount: 1500, currency: "USD", paymentId: "pay_123" });
    const propertyId = "prop-alpha";
    const gateway = "STRIPE";
    const eventId = "evt-omega";

    const encrypted = await encryptWebhookPayload(payload, propertyId, gateway, eventId, kms);
    const decrypted = await decryptWebhookPayload(encrypted, propertyId, gateway, eventId, kms);
    expect(decrypted).toBe(payload);

    // Tampering eventId in AAD context must fail authentication
    await expect(
      decryptWebhookPayload(encrypted, propertyId, gateway, "evt-tampered", kms)
    ).rejects.toThrow();
  });

  it("Test W-15: release_payment_webhook_event_lease applies bounded deferral; deferred event is not immediately claimable by claim_unprocessed_payment_webhook_batch (FIX-B)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const token = crypto.randomUUID();
      // Insert event in PROCESSING state with active lease
      const evt = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_defer_w15', 'charge.refunded', 'PROCESSING', 'worker-1', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token]
      );
      const eventId = evt.rows[0].id;

      // Release lease with 120 seconds deferral
      const relRes = await client.query(
        "SELECT public.release_payment_webhook_event_lease($1, $2, 120) as released;",
        [eventId, token]
      );
      expect(relRes.rows[0].released).toBe(true);

      // Verify event is PENDING, lease_token cleared, and lease_expires_at is in future (~120s)
      const check = await client.query(
        "SELECT status, lease_token, worker_id, lease_expires_at > clock_timestamp() as in_future FROM public.payment_gateway_events WHERE id = $1;",
        [eventId]
      );
      expect(check.rows[0].status).toBe("PENDING");
      expect(check.rows[0].lease_token).toBeNull();
      expect(check.rows[0].worker_id).toBeNull();
      expect(check.rows[0].in_future).toBe(true);

      // Attempting to claim batch must NOT claim this deferred event
      const claimed = await client.query(
        "SELECT id FROM public.claim_unprocessed_payment_webhook_batch('worker-2', 10, 60);"
      );
      const claimedIds = claimed.rows.map((r: { id: string }) => r.id);
      expect(claimedIds).not.toContain(eventId);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test W-16: release_payment_webhook_event_lease rejects release attempt by worker with expired or mismatched lease token (FIX-B fencing)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const validToken = crypto.randomUUID();
      const wrongToken = crypto.randomUUID();

      // Case 1: Mismatched lease token
      const evt1 = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_fence_w16_1', 'charge.refunded', 'PROCESSING', 'worker-1', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, validToken]
      );
      const rel1 = await client.query(
        "SELECT public.release_payment_webhook_event_lease($1, $2, 60) as released;",
        [evt1.rows[0].id, wrongToken]
      );
      expect(rel1.rows[0].released).toBe(false);

      // Case 2: Stale worker with expired lease
      const staleToken = crypto.randomUUID();
      const evt2 = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_fence_w16_2', 'charge.refunded', 'PROCESSING', 'stale-worker', $2, clock_timestamp() - interval '10 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, staleToken]
      );
      const rel2 = await client.query(
        "SELECT public.release_payment_webhook_event_lease($1, $2, 60) as released;",
        [evt2.rows[0].id, staleToken]
      );
      expect(rel2.rows[0].released).toBe(false);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });
});
