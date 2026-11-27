# STAYHUB PMS — FUNCTION SIGNATURE & GRANT INVENTORY
## Comprehensive Mechanical Catalog Across All 44 Migrations (FIX-01, FIX-02, FIX-03)

> [!IMPORTANT]
> **MATHEMATICAL RECONCILIATION & LEAST-PRIVILEGE AUDIT**:
> This inventory reconciles all unique function names identified across the 44 migrations. It accounts for all raw DDL definitions, identifies the retired legacy plaintext webhooks, categorizes trigger procedures vs business RPCs, and documents the exact role-based grant matrix across `PUBLIC`, `anon`, `authenticated`, and `service_role`.
> 
> Key Security Hardening Highlights:
> - **FIX-01**: `complete_payment_webhook_event` return boolean is strictly verified in `process_gateway_refund_webhook_event` and rolls back settlement changes on lease loss; `release_payment_webhook_event_lease` provides graceful lease release; provider `pending` callbacks are acknowledged and completed without remaining stuck in `PROCESSING`.
> - **FIX-02**: All function delimiters across Migration 44 use valid, matching PostgreSQL dollar-quote syntax (`AS $$` ... `$$;`).
> - **FIX-03**: Webhook settlement validates mandatory non-nullable provider status (whitelist: `succeeded`, `failed`, `canceled`, `pending`), currency, provider payment ID, provider refund ID, and uses `IS DISTINCT FROM` consistently.
> - **FIX-06**: Test database harness enforces `rolbypassrls = false` alongside non-superuser constraints.
> - **POD-06**: `FRONT_DESK` refund authority remains strictly **UNRESOLVED** as an open Product Owner decision; implemented application permissions restrict refunds to `SUPER_ADMIN`, `HOTEL_OWNER`, `GENERAL_MANAGER`, and `ACCOUNTANT`.

---

## 1. Mechanical Function Count Reconciliation

| Classification Category | Count | Architectural Description & Scope |
| :--- | :---: | :--- |
| **Total Raw DDL Function Definitions** | **188** | Cumulative `CREATE FUNCTION` / `CREATE OR REPLACE` across 44 migrations |
| **Unique Function Names Defined** | **143** | Distinct routine names across historical baseline and closure |
| **Retired / Dropped Plaintext Webhooks** | **2** | `handle_stripe_webhook`, `handle_razorpay_webhook` (dropped in M44) |
| **Active Unique Function Routines** | **141** | Total 141 active callable routines in consolidated schema |
| ├── **Trigger-Only Helper Procedures** | **46** | Immutability, tenant consistency, auto-updated_at, QR validation |
| ├── **Internal Tenant & Security Helpers** | **38** | RLS tenant matchers, role checks, search_path isolation, capacity checks |
| ├── **Business & Domain RPCs** | **48** | Folio billing, check-in, check-out, bookings, QR portal, housekeeping |
| ├── **Guest-Facing Public RPCs** | **4** | `get_public_booking_settings`, food orders, service requests (anon granted) |
| └── **Platform Administration & Stubs** | **5** | `arm_platform_admin_bootstrap`, `bootstrap_initial_platform_admin`, `system_set_platform_admin_status`, `release_payment_webhook_event_lease`, stubs |

---

## 2. Key Audited Functions & Specific Grant Matrix

| Function Routine | Security Mode | Default PUBLIC | anon | authenticated | service_role | Intended Caller / Finding Resolution |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `is_platform_super_admin(check_user_id UUID)` | DEFINER | REVOKED | REVOKED | **GRANTED** | **GRANTED** | RLS policies, internal guards (R48-01) |
| `arm_platform_admin_bootstrap(p_provisioning_token_hash TEXT)` | DEFINER | REVOKED | REVOKED | REVOKED | **GRANTED** | Secure out-of-band injection of provisioning hash via `service_role` (FIX-02, FIX-11) |
| `bootstrap_initial_platform_admin(UUID, TEXT, UUID)` | DEFINER | REVOKED | REVOKED | **REVOKED** | **GRANTED** | Out-of-band provisioning script via `service_role` only; anti-spoofing; token retired upon cutover; reconciled response contract (FIX-02, FIX-11, FIX-E) |
| `system_set_platform_admin_status(UUID, BOOLEAN, TEXT, UUID)` | DEFINER | REVOKED | REVOKED | **GRANTED** | **GRANTED** | Verified platform super-admins only (audited) |
| `refund_folio_payment(UUID, UUID, NUMERIC, TEXT, UUID, TEXT)` | DEFINER | REVOKED | REVOKED | **GRANTED** | **GRANTED** | Application server action wrapper delegating to v4 |
| *Legacy: refund_folio_payment(UUID, UUID, NUMERIC, TEXT, UUID)* | - | **DROPPED** | **DROPPED** | **DROPPED** | **DROPPED** | **Explicitly dropped in M44 to prevent bypass** |
| `refund_folio_payment_v4(UUID, UUID, NUMERIC, TEXT, TEXT, UUID)` | DEFINER | REVOKED | REVOKED | **GRANTED** | **GRANTED** | Authorized staff billing operations; validates complete operation (payment, amount, reason) on replay (FIX-A) |
| `assert_payment_refund_capacity(UUID, UUID, NUMERIC)` | DEFINER | REVOKED | REVOKED | **GRANTED** | **GRANTED** | Internal reservation & refund pre-flight validation |
| `get_folio_balance(UUID, UUID)` | DEFINER | REVOKED | REVOKED | **GRANTED** | **GRANTED** | Folio balance calculator; preserves REFUNDED payments |
| `ingest_payment_gateway_event(UUID, VARCHAR, VARCHAR, VARCHAR, TEXT, TEXT, TEXT, TEXT)` | DEFINER | REVOKED | REVOKED | REVOKED | **GRANTED** | Ingestion worker; ciphertext-only payload validation |
| `claim_unprocessed_payment_webhook_batch(VARCHAR, INT, INT)` | DEFINER | REVOKED | REVOKED | REVOKED | **GRANTED** | Background webhook worker; reclaims expired PROCESSING; respects deferral timing (FIX-01, FIX-B) |
| `complete_payment_webhook_event(UUID, UUID)` | DEFINER | REVOKED | REVOKED | REVOKED | **GRANTED** | Background webhook worker; validates lease fencing token (FIX-01) |
| `fail_payment_webhook_event(UUID, UUID, VARCHAR, TEXT, JSONB)` | DEFINER | REVOKED | REVOKED | REVOKED | **GRANTED** | Background webhook worker; persists diagnostics to append-only table (FIX-07) |
| `release_payment_webhook_event_lease(UUID, UUID, INT)` | DEFINER | REVOKED | REVOKED | REVOKED | **GRANTED** | Background webhook worker; graceful lease release with bounded future deferral; enforces unexpired lease fencing (FIX-B) |
| `process_gateway_refund_webhook_event(UUID, UUID, VARCHAR, VARCHAR, TEXT, VARCHAR, NUMERIC, VARCHAR, VARCHAR, TEXT)` | DEFINER | REVOKED | REVOKED | REVOKED | **GRANTED** | Finalizer RPC; checks complete_payment_webhook_event return boolean; rolls back on lease loss (FIX-01, FIX-02, FIX-03) |
| `get_public_booking_settings(TEXT)` | DEFINER | REVOKED | **GRANTED** | **GRANTED** | **GRANTED** | Public guest QR portal; queries properties with status = 'active' |
| `create_reservation_atomic(UUID, UUID, DATE, DATE, INT, NUMERIC, VARCHAR, VARCHAR, VARCHAR, TEXT)` | DEFINER | REVOKED | REVOKED | **GRANTED** | **GRANTED** | Atomic room booking with advisory lock serialization |
| `delete_draft_purchase_order(UUID, UUID, UUID)` | DEFINER | REVOKED | REVOKED | **GRANTED** | **GRANTED** | Inventory PO draft deletion safety check |
| `process_night_audit(UUID, DATE)` | DEFINER | REVOKED | REVOKED | **GRANTED** | **GRANTED** | Phase 3 stub: throws explicit NOT_IMPLEMENTED |
| `handle_aiosell_webhook(UUID, JSONB)` | DEFINER | REVOKED | **GRANTED** | **GRANTED** | **GRANTED** | Phase 3 stub: throws explicit NOT_IMPLEMENTED |
| `process_payment_webhook(UUID, JSONB)` | DEFINER | REVOKED | **GRANTED** | **GRANTED** | **GRANTED** | Phase 3 stub: throws explicit NOT_IMPLEMENTED |
