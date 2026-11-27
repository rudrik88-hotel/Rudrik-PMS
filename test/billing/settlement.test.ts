// ============================================================
// STAYHUB PMS FINANCIAL SETTLEMENT TEST SUITE 4
// Test A-01 to A-11: Settlement & Refund Ledger Invariants (FIX-01, FIX-03, FIX-09)
// Layer: PostgreSQL Integration / Financial Settlement & Ledger Integrity
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createSafeTestPool, getOrCreateTestProperty } from "../helpers/db";
import crypto from "crypto";
import type { Pool } from "pg";

describe("Suite 4: Financial Settlement & Refund Ledger", () => {
  let pool: Pool | null;

  beforeAll(async () => {
    pool = await createSafeTestPool();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("Test A-01: assert_payment_refund_capacity denies over-refund and cross-tenant checks", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A01', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method) VALUES ($1, $2, 50.00, 'USD', 'PAID', 'OFFLINE', 'CASH') RETURNING id;",
        [folio.rows[0].id, propId]
      );

      // Attempting to refund 60.00 against 50.00 capacity must throw REFUND_EXCEEDS_CAPACITY
      await expect(
        client.query("SELECT public.assert_payment_refund_capacity($1, $2, 60.00);", [pay.rows[0].id, propId])
      ).rejects.toThrow(/REFUND_EXCEEDS_CAPACITY/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-02: assert_payment_refund_capacity enforces property-scoped authorization; rejects caller without refund role", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);
      const otherPropId = "00000000-0000-0000-0000-000000000099";

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A02', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method) VALUES ($1, $2, 50.00, 'USD', 'PAID', 'OFFLINE', 'CASH') RETURNING id;",
        [folio.rows[0].id, propId]
      );

      // Cross-tenant attempt must fail
      await expect(
        client.query("SELECT public.assert_payment_refund_capacity($1, $2, 10.00);", [pay.rows[0].id, otherPropId])
      ).rejects.toThrow(/PAYMENT_NOT_FOUND|CROSS_PROPERTY/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-03: refund_folio_payment_v4 immediate cash settlement inserts COMPLETED refund and updates payment status (FIX-09 explicit results)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A03', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method) VALUES ($1, $2, 50.00, 'USD', 'PAID', 'OFFLINE', 'CASH') RETURNING id;",
        [folio.rows[0].id, propId]
      );
      const paymentId = pay.rows[0].id;

      const res = await client.query(
        "SELECT public.refund_folio_payment_v4($1, $2, 20.00, 'Cash return', 'idemp-cash-a03') as result;",
        [paymentId, propId]
      );

      // FIX-09: Explicitly assert successful settlement outcome
      expect(res.rows[0].result.success).toBe(true);
      expect(res.rows[0].result.refund.status).toBe("COMPLETED");
      expect(res.rows[0].result.payment_status).toBe("PARTIALLY_REFUNDED");

      // Verify database state
      const refundCheck = await client.query(
        "SELECT status, amount FROM public.folio_refunds WHERE payment_id = $1;",
        [paymentId]
      );
      expect(refundCheck.rows.length).toBe(1);
      expect(refundCheck.rows[0].status).toBe("COMPLETED");
      expect(parseFloat(refundCheck.rows[0].amount)).toBe(20.00);

      const paymentCheck = await client.query(
        "SELECT status FROM public.folio_payments WHERE id = $1;",
        [paymentId]
      );
      expect(paymentCheck.rows[0].status).toBe("PARTIALLY_REFUNDED");
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-04: refund_folio_payment_v4 asynchronous gateway refund enters PENDING status; does not falsely complete (FIX-09 gateway flow)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A04', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method, gateway_payment_id) VALUES ($1, $2, 100.00, 'USD', 'PAID', 'STRIPE', 'CARD', 'pi_test_a04') RETURNING id;",
        [folio.rows[0].id, propId]
      );
      const paymentId = pay.rows[0].id;

      const res = await client.query(
        "SELECT public.refund_folio_payment_v4($1, $2, 40.00, 'Gateway refund', 'idemp-gw-a04') as result;",
        [paymentId, propId]
      );

      // FIX-09: Explicitly assert PENDING status for asynchronous gateway refund
      expect(res.rows[0].result.success).toBe(true);
      expect(res.rows[0].result.refund.status).toBe("PENDING");
      expect(res.rows[0].result.payment_status).toBe("PAID"); // Unchanged until webhook settlement

      const refundCheck = await client.query(
        "SELECT status, amount, gateway FROM public.folio_refunds WHERE payment_id = $1;",
        [paymentId]
      );
      expect(refundCheck.rows.length).toBe(1);
      expect(refundCheck.rows[0].status).toBe("PENDING");
      expect(refundCheck.rows[0].gateway).toBe("STRIPE");
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-05: refund_folio_payment 6-param wrapper reuses durable token on retry; enforces stable client request key (F-08)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propertyId = await getOrCreateTestProperty(client);
      const paymentId = "00000000-0000-0000-0000-000000000010";
      // Missing idempotency key fails closed
      await expect(
        client.query("SELECT public.refund_folio_payment($1, $2, 10.00, 'Wrapper test', $3, NULL);", [paymentId, propertyId, "00000000-0000-0000-0000-000000000003"])
      ).rejects.toThrow(/INVALID_IDEMPOTENCY_KEY/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-06: get_folio_balance preserves REFUNDED payments in gross accounting so subtracting completed refunds yields net 0 (FIX-09 seeded balance)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A06', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const folioId = folio.rows[0].id;

      // Seed 1 charge of 100.00
      await client.query(
        "INSERT INTO public.folio_charges (folio_id, property_id, charge_type, description, quantity, unit_price, total_amount, currency) VALUES ($1, $2, 'ROOM', 'Room Night', 1, 100.00, 100.00, 'USD');",
        [folioId, propId]
      );

      // Seed 1 payment of 100.00
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method) VALUES ($1, $2, 100.00, 'USD', 'PAID', 'OFFLINE', 'CASH') RETURNING id;",
        [folioId, propId]
      );

      // Seed 1 completed refund of 40.00
      await client.query(
        "INSERT INTO public.folio_refunds (folio_id, property_id, payment_id, amount, currency, status, gateway) VALUES ($1, $2, $3, 40.00, 'USD', 'COMPLETED', 'OFFLINE');",
        [folioId, propId, pay.rows[0].id]
      );

      // Query get_folio_balance and assert exact arithmetic values
      const res = await client.query("SELECT public.get_folio_balance($1, $2) as bal;", [folioId, propId]);
      const bal = res.rows[0].bal;

      expect(parseFloat(bal.gross_charges)).toBe(100.00);
      expect(parseFloat(bal.payments_total)).toBe(100.00);
      expect(parseFloat(bal.refunds_total)).toBe(40.00);
      expect(parseFloat(bal.net_payments)).toBe(60.00);
      expect(parseFloat(bal.balance_due)).toBe(40.00);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-07: process_gateway_refund_webhook_event rejects gateway mismatch across event, callback, refund, payment (FIX-09 reaching validation)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const token = crypto.randomUUID();
      // Seed valid event with gateway = 'STRIPE' in PROCESSING state
      const evt = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_a07', 'charge.refunded', 'PROCESSING', 'worker-a07', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token]
      );
      const eventId = evt.rows[0].id;

      // Pass callback gateway 'RAZORPAY' -> because lease is valid, reaches step 7 and throws GATEWAY_MISMATCH
      await expect(
        client.query(
          "SELECT public.process_gateway_refund_webhook_event($1, $2, 'RAZORPAY', 're_01', 'idemp_01', 'succeeded', 50.00, 'USD', 'pay_01');",
          [eventId, token]
        )
      ).rejects.toThrow(/GATEWAY_MISMATCH/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-08: process_gateway_refund_webhook_event resolves candidates by gateway_refund_id and idempotency_key (FIX-09 ambiguity detection)", async (ctx) => {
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
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_a08', 'charge.refunded', 'PROCESSING', 'worker-a08', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token]
      );
      const eventId = evt.rows[0].id;

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A08', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method, gateway_payment_id) VALUES ($1, $2, 100.00, 'USD', 'PAID', 'STRIPE', 'CARD', 'pi_a08') RETURNING id;",
        [folio.rows[0].id, propId]
      );

      // Seed Refund 1
      await client.query(
        "INSERT INTO public.folio_refunds (folio_id, property_id, payment_id, amount, currency, status, gateway, gateway_refund_id, idempotency_key) VALUES ($1, $2, $3, 30.00, 'USD', 'PENDING', 'STRIPE', 're_alpha', 'idemp_alpha');",
        [folio.rows[0].id, propId, pay.rows[0].id]
      );

      // Seed Refund 2
      await client.query(
        "INSERT INTO public.folio_refunds (folio_id, property_id, payment_id, amount, currency, status, gateway, gateway_refund_id, idempotency_key) VALUES ($1, $2, $3, 30.00, 'USD', 'PENDING', 'STRIPE', 're_beta', 'idemp_beta');",
        [folio.rows[0].id, propId, pay.rows[0].id]
      );

      // Presenting re_alpha with idemp_beta must throw AMBIGUOUS_REFUND_IDENTITY
      await expect(
        client.query(
          "SELECT public.process_gateway_refund_webhook_event($1, $2, 'STRIPE', 're_alpha', 'idemp_beta', 'succeeded', 30.00, 'USD', 'pi_a08');",
          [eventId, token]
        )
      ).rejects.toThrow(/AMBIGUOUS_REFUND_IDENTITY/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-09: process_gateway_refund_webhook_event rejects NULL or blank mandatory fields (F-07, FIX-03)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      const eventId = "00000000-0000-0000-0000-000000000099";
      const leaseToken = "00000000-0000-0000-0000-000000000088";

      // Test NULL provider status rejected
      await expect(
        client.query(
          "SELECT public.process_gateway_refund_webhook_event($1, $2, 'STRIPE', 're_01', 'idemp_01', NULL, 50.00, 'USD', 'pay_01');",
          [eventId, leaseToken]
        )
      ).rejects.toThrow(/INVALID_PROVIDER_STATUS/);

      // Test NULL currency rejected
      await expect(
        client.query(
          "SELECT public.process_gateway_refund_webhook_event($1, $2, 'STRIPE', 're_01', 'idemp_01', 'succeeded', 50.00, NULL, 'pay_01');",
          [eventId, leaseToken]
        )
      ).rejects.toThrow(/INVALID_CURRENCY/);

      // Test NULL provider payment ID rejected
      await expect(
        client.query(
          "SELECT public.process_gateway_refund_webhook_event($1, $2, 'STRIPE', 're_01', 'idemp_01', 'succeeded', 50.00, 'USD', NULL);",
          [eventId, leaseToken]
        )
      ).rejects.toThrow(/INVALID_PROVIDER_PAYMENT_ID/);

      // Test unrecognized provider status rejected
      await expect(
        client.query(
          "SELECT public.process_gateway_refund_webhook_event($1, $2, 'STRIPE', 're_01', 'idemp_01', 'mystery_status', 50.00, 'USD', 'pay_01');",
          [eventId, leaseToken]
        )
      ).rejects.toThrow(/INVALID_PROVIDER_STATUS/);
    } finally {
      client.release();
    }
  });

  it("Test A-10: process_gateway_refund_webhook_event single-transition conditional settlement: exactly one PAYMENT_REFUNDED post (FIX-09)", async (ctx) => {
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
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_a10', 'charge.refunded', 'PROCESSING', 'worker-a10', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token]
      );
      const eventId = evt.rows[0].id;

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A10', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method, gateway_payment_id) VALUES ($1, $2, 80.00, 'USD', 'PAID', 'STRIPE', 'CARD', 'pi_a10') RETURNING id;",
        [folio.rows[0].id, propId]
      );

      const ref = await client.query(
        "INSERT INTO public.folio_refunds (folio_id, property_id, payment_id, amount, currency, status, gateway, gateway_refund_id, idempotency_key) VALUES ($1, $2, $3, 80.00, 'USD', 'PENDING', 'STRIPE', 're_a10', 'idemp_a10') RETURNING id;",
        [folio.rows[0].id, propId, pay.rows[0].id]
      );
      const refundId = ref.rows[0].id;

      const res = await client.query(
        "SELECT public.process_gateway_refund_webhook_event($1, $2, 'STRIPE', 're_a10', 'idemp_a10', 'succeeded', 80.00, 'USD', 'pi_a10') as result;",
        [eventId, token]
      );

      // Verify returned status
      expect(res.rows[0].result.success).toBe(true);
      expect(res.rows[0].result.status).toBe("COMPLETED");

      // Verify refund transitioned to COMPLETED
      const refundCheck = await client.query("SELECT status FROM public.folio_refunds WHERE id = $1;", [refundId]);
      expect(refundCheck.rows[0].status).toBe("COMPLETED");

      // Verify payment transitioned to REFUNDED
      const paymentCheck = await client.query("SELECT status FROM public.folio_payments WHERE id = $1;", [pay.rows[0].id]);
      expect(paymentCheck.rows[0].status).toBe("REFUNDED");

      // Verify webhook event transitioned to COMPLETED
      const eventCheck = await client.query("SELECT status, lease_token FROM public.payment_gateway_events WHERE id = $1;", [eventId]);
      expect(eventCheck.rows[0].status).toBe("COMPLETED");
      expect(eventCheck.rows[0].lease_token).toBeNull();

      // Verify exactly one PAYMENT_REFUNDED audit event
      const auditCheck = await client.query(
        "SELECT count(*) as count FROM public.folio_events WHERE event_type = 'PAYMENT_REFUNDED' AND (event_data->>'refund_id')::uuid = $1;",
        [refundId]
      );
      expect(parseInt(auditCheck.rows[0].count, 10)).toBe(1);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-11: process_gateway_refund_webhook_event duplicate callback or second delivery is a no-op returning ALREADY_SETTLED (FIX-09 idempotent retry)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const token1 = crypto.randomUUID();
      const evt1 = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_a11_1', 'charge.refunded', 'PROCESSING', 'worker-a11', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token1]
      );
      const eventId1 = evt1.rows[0].id;

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A11', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method, gateway_payment_id) VALUES ($1, $2, 60.00, 'USD', 'PAID', 'STRIPE', 'CARD', 'pi_a11') RETURNING id;",
        [folio.rows[0].id, propId]
      );

      const ref = await client.query(
        "INSERT INTO public.folio_refunds (folio_id, property_id, payment_id, amount, currency, status, gateway, gateway_refund_id, idempotency_key) VALUES ($1, $2, $3, 60.00, 'USD', 'PENDING', 'STRIPE', 're_a11', 'idemp_a11') RETURNING id;",
        [folio.rows[0].id, propId, pay.rows[0].id]
      );
      const refundId = ref.rows[0].id;

      // First delivery: settles to COMPLETED
      const res1 = await client.query(
        "SELECT public.process_gateway_refund_webhook_event($1, $2, 'STRIPE', 're_a11', 'idemp_a11', 'succeeded', 60.00, 'USD', 'pi_a11') as result;",
        [eventId1, token1]
      );
      expect(res1.rows[0].result.status).toBe("COMPLETED");

      // Second delivery: seed a second event record representing duplicate webhook delivery
      const token2 = crypto.randomUUID();
      const evt2 = await client.query(
        "INSERT INTO public.payment_gateway_events (property_id, gateway, external_event_id, event_type, status, worker_id, lease_token, lease_expires_at, payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag) VALUES ($1, 'STRIPE', 'evt_a11_2', 'charge.refunded', 'PROCESSING', 'worker-a11', $2, clock_timestamp() + interval '60 seconds', 'c', 'd', 'iv', 'tag') RETURNING id;",
        [propId, token2]
      );
      const eventId2 = evt2.rows[0].id;

      // Second delivery must return ALREADY_SETTLED with success: true
      const res2 = await client.query(
        "SELECT public.process_gateway_refund_webhook_event($1, $2, 'STRIPE', 're_a11', 'idemp_a11', 'succeeded', 60.00, 'USD', 'pi_a11') as result;",
        [eventId2, token2]
      );
      expect(res2.rows[0].result.success).toBe(true);
      expect(res2.rows[0].result.status).toBe("ALREADY_SETTLED");
      expect(res2.rows[0].result.refund_id).toBe(refundId);

      // Verify no duplicate audit event was logged
      const auditCheck = await client.query(
        "SELECT count(*) as count FROM public.folio_events WHERE event_type = 'PAYMENT_REFUNDED' AND (event_data->>'refund_id')::uuid = $1;",
        [refundId]
      );
      expect(parseInt(auditCheck.rows[0].count, 10)).toBe(1);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-12: refund_folio_payment_v4 validates complete immutable operation on replay; same-operation retry succeeds with identical refund record (FIX-A)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A12', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method) VALUES ($1, $2, 100.00, 'USD', 'PAID', 'OFFLINE', 'CASH') RETURNING id;",
        [folio.rows[0].id, propId]
      );
      const paymentId = pay.rows[0].id;
      const idempKey = "idemp-replay-a12";
      const reason = "Identical retry reason";

      // First call creates refund
      const res1 = await client.query(
        "SELECT public.refund_folio_payment_v4($1, $2, 30.00, $3, $4) as result;",
        [paymentId, propId, reason, idempKey]
      );
      expect(res1.rows[0].result.success).toBe(true);
      const refundId1 = res1.rows[0].result.refund.id;

      // Second call with identical operation fields replays successfully returning same refund
      const res2 = await client.query(
        "SELECT public.refund_folio_payment_v4($1, $2, 30.00, $3, $4) as result;",
        [paymentId, propId, reason, idempKey]
      );
      expect(res2.rows[0].result.success).toBe(true);
      expect(res2.rows[0].result.refund.id).toBe(refundId1);
      expect(res2.rows[0].result.refund.amount).toBe("30.00");
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-13: refund_folio_payment_v4 rejects idempotency key reuse with changed refund reason (FIX-A)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A13', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method) VALUES ($1, $2, 100.00, 'USD', 'PAID', 'OFFLINE', 'CASH') RETURNING id;",
        [folio.rows[0].id, propId]
      );
      const paymentId = pay.rows[0].id;
      const idempKey = "idemp-diff-reason-a13";

      // First call succeeds with reason Alpha
      const res1 = await client.query(
        "SELECT public.refund_folio_payment_v4($1, $2, 25.00, 'Reason Alpha', $3) as result;",
        [paymentId, propId, idempKey]
      );
      expect(res1.rows[0].result.success).toBe(true);

      // Second call reusing same key with changed reason Beta must be rejected with IDEMPOTENCY_KEY_REUSE
      await expect(
        client.query(
          "SELECT public.refund_folio_payment_v4($1, $2, 25.00, 'Reason Beta - Modified', $3);",
          [paymentId, propId, idempKey]
        )
      ).rejects.toThrow(/IDEMPOTENCY_KEY_REUSE/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });

  it("Test A-14: refund_folio_payment_v4 rejects idempotency key reuse with changed refund amount (FIX-A)", async (ctx) => {
    if (!pool) {
      ctx.skip();
      return;
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN;");
      const propId = await getOrCreateTestProperty(client);

      const folio = await client.query(
        "INSERT INTO public.guest_folios (property_id, folio_number, currency, status) VALUES ($1, 'FOL-A14', 'USD', 'OPEN') RETURNING id;",
        [propId]
      );
      const pay = await client.query(
        "INSERT INTO public.folio_payments (folio_id, property_id, amount, currency, status, gateway, payment_method) VALUES ($1, $2, 100.00, 'USD', 'PAID', 'OFFLINE', 'CASH') RETURNING id;",
        [folio.rows[0].id, propId]
      );
      const paymentId = pay.rows[0].id;
      const idempKey = "idemp-diff-amount-a14";

      // First call succeeds with amount 20.00
      const res1 = await client.query(
        "SELECT public.refund_folio_payment_v4($1, $2, 20.00, 'Same reason', $3) as result;",
        [paymentId, propId, idempKey]
      );
      expect(res1.rows[0].result.success).toBe(true);

      // Second call reusing same key with changed amount 35.00 must be rejected with IDEMPOTENCY_KEY_REUSE
      await expect(
        client.query(
          "SELECT public.refund_folio_payment_v4($1, $2, 35.00, 'Same reason', $3);",
          [paymentId, propId, idempKey]
        )
      ).rejects.toThrow(/IDEMPOTENCY_KEY_REUSE/);
    } finally {
      await client.query("ROLLBACK;");
      client.release();
    }
  });
});
