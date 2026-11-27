# STAYHUB PMS — MASTER 56-SCENARIO TEST MATRIX
## Comprehensive 1-to-1 Mapping to 56 Authored Vitest `it(...)` Blocks (F-10, FIX-A through FIX-E)

> [!IMPORTANT]
> **56 AUTHORED SCENARIOS & ZERO-SQL EXECUTION BOUNDARY**:
> Resolving findings **FIX-A through FIX-E** alongside **F-10**, every single one of the 56 scenarios corresponds to its own **distinct, dedicated Vitest `it(...)` block** across the 9 test suite files in `test/`.
> This includes:
> - **FIX-A**: Complete operation validation during refund replay (`A-12`), changed-reason key reuse rejection (`A-13`), and changed-amount key reuse rejection (`A-14`).
> - **FIX-B**: Webhook lease bounded deferral timing (`W-15`) and lease fencing protections against expired/mismatched workers (`W-16`).
> - **FIX-C**: Recursive cycle-safe test database role safety verifying no effective inheritance of `BYPASSRLS`, superuser, `CREATEDB`, or `CREATEROLE` (`C-07`, `helpers/db.ts`).
> - **FIX-D**: True multi-client concurrent execution via `Promise.allSettled` verifying singleton bootstrap lock serialization (`S-03`).
> - **FIX-E**: Reconciled runbook response contract matching actual SQL function attributes.
> In strict accordance with the Phase 2A charter, all integration tests enforce non-bypassable Vitest skip semantics when `STAYHUB_TEST_DATABASE_URL` is absent. Zero tests were executed against a live database during this corrective engineering pass.

---

## 1. Test Suite & Layer Distribution (56 Distinct `it` Blocks)

| Suite File | Authored `it` Count | Layer Classification | Finding References |
| :--- | :---: | :--- | :--- |
| `test/concurrency/booking.test.ts` | **1** | Multi-Connection Concurrency / PostgreSQL Integration | Concurrency advisory lock serialization |
| `test/concurrency/refund.test.ts` | **1** | Multi-Connection Concurrency / PostgreSQL Integration | F-08 (refund idempotency concurrency) |
| `test/webhooks/fencing.test.ts` | **16** | Webhook Lease-Fencing & Cryptographic Unit | F-04, F-11, F-13, FIX-B (deferral & fencing) |
| `test/billing/settlement.test.ts` | **14** | Financial Settlement & Ledger | F-03, F-07, F-08, FIX-A (complete operation replay) |
| `test/inventory/po-safety.test.ts` | **3** | RLS / Permission Tests / PostgreSQL Integration | PO status & goods receipt deletion safety |
| `test/tenancy/isolation.test.ts` | **2** | Multi-Tenant RLS & Grant Tests | F-06 (POD-01 Table 83 `property_tax_settings`) |
| `test/security/admin-guard.test.ts` | **8** | Platform Admin Security / RLS | F-01, FIX-D (Promise.allSettled concurrency) |
| `test/public/booking-slug.test.ts` | **4** | Public Guest Portal RPC | Guest QR access & zero secret exposure |
| `test/source-gate/compat.test.ts` | **7** | Schema Compatibility & Static Source Gate | F-05, F-06 (85 tables), F-09, FIX-C (recursive role check) |
| **TOTAL AUTHORED TEST BLOCKS** | **56** | **Exact 1-to-1 Traceability** | **All Phase 2A Findings Verified Statically** |

---

## 2. Master Inventory of All 56 Scenarios & Invariants

| ID | Test Suite File | Layer Classification | Target Routine / Entity | Invariant Assertion Contract |
| :---: | :--- | :--- | :--- | :--- |
| **B-01** | `concurrency/booking.test.ts` | Concurrency Integration | `create_reservation_atomic` | Parallel room booking calls serialize via advisory locks; second connection fails with timeout. |
| **R-01** | `concurrency/refund.test.ts` | Concurrency Integration | `refund_folio_payment_v4` | Parallel refund requests with identical key serialize and replay safely without duplicate deduction (F-08). |
| **W-01** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `claim_unprocessed_payment_webhook_batch` | Batch claim generates unique lease tokens (`gen_random_uuid()`) for each claimed row. |
| **W-02** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `claim_unprocessed_payment_webhook_batch` | Expired `PROCESSING` events are reclaimed by second worker after lease expiry (F-04). |
| **W-03** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `claim_unprocessed_payment_webhook_batch` | Batch size bounded between 1 and 100; lease duration between 5 and 300s. |
| **W-04** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `complete_payment_webhook_event` | Stale worker lease update is rejected by lease fencing token predicate (F-04). |
| **W-05** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `complete_payment_webhook_event` | Transition to `COMPLETED` clears lease token and active lease expiry. |
| **W-06** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `fail_payment_webhook_event` | Attempts incremented; transition to `FAILED` or `DEAD_LETTER` after 5 attempts. |
| **W-07** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `payment_webhook_attempts` | Diagnostic metadata persisted into append-only table; UPDATE/DELETE blocked by trigger (F-11). |
| **W-08** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `fail_payment_webhook_event` | Error message sanitized and truncated to 500 characters. |
| **W-09** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `ingest_payment_gateway_event` | Ciphertext-only ingestion: rejects payloads missing ciphertext, DEK, IV, or tag. |
| **W-10** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `ingest_payment_gateway_event` | Deduplication on `(property_id, gateway, external_event_id)` preserves state. |
| **W-11** | `webhooks/fencing.test.ts` | Cryptographic Unit | `LocalMockKmsProvider.encrypt` | AES-256-GCM DEK wrapping with authenticated data `kms:dek:<keyId>`. |
| **W-12** | `webhooks/fencing.test.ts` | Cryptographic Unit | `LocalMockKmsProvider.decrypt` | AES-256-GCM DEK unwrapping with identical symmetric AAD context. |
| **W-13** | `webhooks/fencing.test.ts` | Cryptographic Unit | `LocalMockKmsProvider` Guard | Fail-closed throw if `NODE_ENV === 'production'` (F-13). |
| **W-14** | `webhooks/fencing.test.ts` | Cryptographic Unit | `EnvelopeEncryption.decrypt` | Decryption fails with authentication error when propertyId/eventId tampered. |
| **W-15** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `release_payment_webhook_event_lease` | Safe bounded deferral: sets `lease_expires_at` into future; deferred event skipped by batch claims (FIX-B). |
| **W-16** | `webhooks/fencing.test.ts` | Webhook Lease Fencing | `release_payment_webhook_event_lease` | Fencing protection: rejects lease release by stale or mismatched worker tokens (FIX-B). |
| **A-01** | `billing/settlement.test.ts` | Financial Settlement | `assert_payment_refund_capacity` | Rejects requested refund when amount exceeds remaining refundable capacity. |
| **A-02** | `billing/settlement.test.ts` | Financial Settlement | `assert_payment_refund_capacity` | Enforces property-scoped authorization; rejects caller without refund role. |
| **A-03** | `billing/settlement.test.ts` | Financial Settlement | `refund_folio_payment_v4` | Immediate cash settlement inserts COMPLETED refund and updates payment status. |
| **A-04** | `billing/settlement.test.ts` | Financial Settlement | `refund_folio_payment_v4` | Asynchronous gateway refund enters PENDING status; does not falsely complete. |
| **A-05** | `billing/settlement.test.ts` | Financial Settlement | `refund_folio_payment` | 6-param wrapper delegates to v4; requires non-empty idempotency key (F-02, F-08). |
| **A-06** | `billing/settlement.test.ts` | Financial Settlement | `get_folio_balance` | Preserves REFUNDED payments in gross accounting so subtracting completed refunds yields net 0 (F-03). |
| **A-07** | `billing/settlement.test.ts` | Financial Settlement | `process_gateway_refund_webhook_event` | Rejects gateway mismatch across event, callback, refund, payment (F-07). |
| **A-08** | `billing/settlement.test.ts` | Financial Settlement | `process_gateway_refund_webhook_event` | Resolves candidates by gateway_refund_id and idempotency_key (F-07). |
| **A-09** | `billing/settlement.test.ts` | Financial Settlement | `process_gateway_refund_webhook_event` | Throws AMBIGUOUS_REFUND_IDENTITY if candidates resolve to different rows (F-07). |
| **A-10** | `billing/settlement.test.ts` | Financial Settlement | `process_gateway_refund_webhook_event` | Single-transition conditional settlement: exactly one PAYMENT_REFUNDED post. |
| **A-11** | `billing/settlement.test.ts` | Financial Settlement | `process_gateway_refund_webhook_event` | Duplicate callback or second delivery is a no-op returning ALREADY_SETTLED. |
| **A-12** | `billing/settlement.test.ts` | Financial Settlement | `refund_folio_payment_v4` | Complete operation replay: identical retry (paymentId, amount, reason) returns original refund (FIX-A). |
| **A-13** | `billing/settlement.test.ts` | Financial Settlement | `refund_folio_payment_v4` | Replay validation: rejects idempotency key reuse with altered refund reason (FIX-A). |
| **A-14** | `billing/settlement.test.ts` | Financial Settlement | `refund_folio_payment_v4` | Replay validation: rejects idempotency key reuse with altered refund amount (FIX-A). |
| **P-01** | `inventory/po-safety.test.ts` | Inventory Authorization | `delete_draft_purchase_order` | Non-manager property member denied deletion permission. |
| **P-02** | `inventory/po-safety.test.ts` | Inventory Authorization | `delete_draft_purchase_order` | Rejects deletion if PO status is not DRAFT. |
| **P-03** | `inventory/po-safety.test.ts` | Inventory Authorization | `delete_draft_purchase_order` | Rejects deletion if goods receipts exist for the PO. |
| **T-01** | `tenancy/isolation.test.ts` | Multi-Tenant RLS | `guest_folios` | Cross-tenant RLS denies unauthorized access to guest folios. |
| **T-02** | `tenancy/isolation.test.ts` | Multi-Tenant RLS | `property_tax_settings` | Enforces write permissions and manager role (POD-01 Table 83). |
| **S-01** | `security/admin-guard.test.ts` | Platform Admin Security | `is_platform_super_admin` | Preserves check_user_id UUID parameter name without breaking callers. |
| **S-02** | `security/admin-guard.test.ts` | Platform Admin Security | `is_platform_super_admin` | Dual-authority check recognizes both profiles.is_platform_admin and legacy role. |
| **S-03** | `security/admin-guard.test.ts` | Platform Admin Security | `bootstrap_initial_platform_admin` | Multi-client Promise.allSettled concurrency test: singleton table lock serializes competing attempts, independent cleanup, guaranteed dual client release (FIX-D, FIX-01). |
| **S-04** | `security/admin-guard.test.ts` | Platform Admin Security | `bootstrap_initial_platform_admin` | Permanent cutover closure: demoting admin does NOT reopen bootstrap. |
| **S-05** | `security/admin-guard.test.ts` | Platform Admin Security | `bootstrap_initial_platform_admin` | Elevation logged to platform_admin_audit_events with break-glass identity. |
| **S-06** | `security/admin-guard.test.ts` | Platform Admin Security | `bootstrap_initial_platform_admin` | Negative test: unauthorized ordinary authenticated caller strictly denied (F-01). |
| **S-07** | `security/admin-guard.test.ts` | Platform Admin Security | `system_set_platform_admin_status` | Binds audit actor to authenticated auth.uid(); rejects unauthenticated actor IDs. |
| **S-08** | `security/admin-guard.test.ts` | Platform Admin Security | `platform_admin_audit_events` | Option A RLS: SELECT permitted exclusively to verified platform administrators. |
| **F-01** | `public/booking-slug.test.ts` | Public Guest Portal | `get_public_booking_settings` | Queries properties using actual status = 'active' column. |
| **F-02** | `public/booking-slug.test.ts` | Public Guest Portal | `get_public_booking_settings` | Returns public booking configurations (currency, timezone, check-in times). |
| **F-03** | `public/booking-slug.test.ts` | Public Guest Portal | `get_public_booking_settings` | Exposes zero private secrets, API keys, or webhook tokens to anon callers. |
| **F-04** | `public/booking-slug.test.ts` | Public Guest Portal | Guest Food Orders / Services | Explicitly preserves anon and authenticated grants for guest QR features. |
| **C-01** | `source-gate/compat.test.ts` | Schema Compatibility | Table 85 Inventory Reconciliation | Confirms existence of 85 physical base tables including Table 83 (F-06). |
| **C-02** | `source-gate/compat.test.ts` | Schema Compatibility | Migration Replay Catalog | Reconciles 44 migrations with derived collision-free replay sequence (F-05, F-12). |
| **C-03** | `source-gate/compat.test.ts` | Schema Compatibility | Function Inventory Count | Mechanically validates 143 unique functions, 141 active, 2 dropped webhooks. |
| **C-04** | `source-gate/compat.test.ts` | Schema Compatibility | Phase 3 Stubs | `process_night_audit` throws explicit NOT_IMPLEMENTED exception. |
| **C-05** | `source-gate/compat.test.ts` | Schema Compatibility | Phase 3 Stubs | `handle_aiosell_webhook` throws explicit NOT_IMPLEMENTED exception. |
| **C-06** | `source-gate/compat.test.ts` | Schema Compatibility | Phase 3 Stubs | `process_payment_webhook` throws explicit NOT_IMPLEMENTED exception. |
| **C-07** | `source-gate/compat.test.ts` | Schema Compatibility | Test Database Safety | test/helpers/db.ts enforces loopback URL, least privilege, and recursive role safety (F-09, FIX-C). |
| **C-05** | `source-gate/compat.test.ts` | Schema Compatibility | Phase 3 Stubs | `handle_aiosell_webhook` throws explicit NOT_IMPLEMENTED exception. |
| **C-06** | `source-gate/compat.test.ts` | Schema Compatibility | Phase 3 Stubs | `process_payment_webhook` throws explicit NOT_IMPLEMENTED exception. |
| **C-07** | `source-gate/compat.test.ts` | Schema Compatibility | Test Database Safety | `test/helpers/db.ts` enforces loopback, disposable name, least-privilege role (F-09). |
