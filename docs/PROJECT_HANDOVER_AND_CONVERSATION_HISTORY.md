# STAYHUB PMS — MASTER PROJECT HANDOVER & CONVERSATION HISTORY
## Comprehensive Session Record, Architectural Baseline & Resumption Guide

**Project:** StayHub Property Management System (PMS)  
**Current Milestone:** Phase 2A (Source-Authoring & Architecture Closure) — **COMPLETED & VERIFIED**  
**Next Milestone:** Phase 2B (Database Provisioning & Live Test Execution) — **STRICTLY BLOCKED & UNAUTHORIZED**  
**Latest Deliverable Archive:** `stayhub-phase2a-second-final-review.zip` (and `stayhub-phase2a-final-corrective-review(1).zip`)  
**Archive SHA-256:** `26c4a5c57a757b02b2c24d79dc8146c8bcd91fb7d353fc704b1b309e8315cfb8` (408,319 bytes)  
**Latest Evidence Manifest:** `phase2a-second-final-review-manifest.md` (116 verified package files)  
**Date of Handover:** 22 November 2026  

---

## 1. Executive Summary & Project Status

This document provides a comprehensive handover record and chronological conversation history for the StayHub PMS project. Over a series of rigorous engineering and review cycles, the system's database schema, financial settlement engine, webhook ingestion subsystem, KMS encryption module, multi-tenant access controls, and test harness have undergone complete architectural reconciliation and hardening.

### Current Working State
- **Phase 2A Source-Authoring:** 100% Complete. All migrations, application source files, security components, and test suites are statically authored and verified.
- **Zero Runtime Execution Guarantee:** All work strictly adhered to zero-runtime execution boundaries (zero database connections, zero SQL executions, zero migrations applied, zero test runs, zero builds, zero dependency installations).
- **Phase 2B Boundary:** Live database execution remains strictly blocked pending explicit authorization and provisioning of a disposable local PostgreSQL test environment.

---

## 2. Chronological History of Phases & Conversation Trajectory

The conversation and project evolution progressed through the following milestones:

### Phase 1.3.8: Source Evidence Collection & Compatibility Audit
- **Objective:** Collect an immutable source evidence bundle from the actual repository to independently verify Report 39 against the true codebase.
- **Key Realizations:**
  - Discovered 43 historical SQL migrations in `supabase/migrations/`.
  - Disproved several ungrounded assumptions from earlier reports: `guest_folios` does *not* possess a stored `balance` column (it uses dynamic ledger summation via `get_folio_balance`), and `folio_charge_taxes` does not exist (taxes are stored inline in `folio_charges.tax_amount`).
- **Deliverables:** `stayhub-source-evidence.zip`, Report 40 (`40-phase1-3-8-final-source-compatibility-audit.md`).

### Phase 1.3.9: Source-Aligned Design Reconciliation
- **Objective:** Reconcile system design with actual source evidence and address findings from independent review (Report 42).
- **Key Outcomes:** Corrected financial schemas, aligned RPC contracts with existing signatures, resolved timestamp semantics, and established webhook retention models.
- **Deliverables:** Report 41 (`41-phase1-3-9-source-aligned-design-reconciliation.md`), Report 42 (`42-phase1-3-9-report41-independent-review.md`).

### Phase 1.3.10: Design Closure & Product Owner Sign-Off (POD Decisions)
- **Objective:** Formally close architectural debates via Product Owner Decisions (POD-01 through POD-06):
  - **POD-01 (Option A):** Target 83 product domain tables (82 legacy business entities + 1 dedicated `property_tax_settings` table).
  - **POD-02 (Option A):** Support 8 major currencies (INR, USD, EUR, GBP, AED, SGD, AUD, CAD) using `NUMERIC(12,2)` precision.
  - **POD-03 (Option A):** Immediate settlement for confirmed cash refunds; pending settlement for bank transfers; asynchronous webhook lifecycle for gateway refunds.
  - **POD-04 (Option A):** Dedicated columns on `folio_payments` (`gateway`, `gateway_payment_id`, `gateway_order_id`) and `folio_refunds` (`gateway`, `gateway_refund_id`, `idempotency_key`).
  - **POD-05 (Option A - Conditional):** Re-index migrations for collision-free local replay in `supabase/migrations_replay/` while preserving all original 43 migration files byte-for-byte.
  - **POD-06 (UNRESOLVED):** Front Desk refund authority left open; default implementation restricts `FOLIO_REFUND` to `SUPER_ADMIN`, `HOTEL_OWNER`, `GENERAL_MANAGER`, and `ACCOUNTANT`.
- **Deliverables:** Report 43 (`43-phase1-3-10-design-closure-and-phase2-gate.md`).

### Phase 2A (Initial Implementation): Architecture Closure
- **Objective:** Author Migration 44, KMS envelope encryption subsystem, 9 test suites covering 51 scenarios, and technical inventories.
- **Deliverables:** Migration 44 (`20261120000001_phase2a_architecture_closure.sql`), Report 44, Report 45.

### Phase 2A Corrective Pass 1 (Resolving R46-01 through R46-19)
- **Objective:** Address 19 findings from Report 46 independent review.
- **Key Fixes:** Preserved `get_folio_balance` JSONB return shape; corrected 6-parameter `refund_folio_payment` wrapper; hardened lease fencing tokens in `claim_unprocessed_payment_webhook_batch`; authored `test/helpers/db.ts`.
- **Deliverables:** Report 47 (`47-phase2a-corrective-implementation-report.md`), `stayhub-phase2a-corrected-review.zip`.

### Phase 2A Defect Closure Pass 2 (Resolving R48-01 through R48-24)
- **Objective:** Address 24 findings from Report 48 independent review.
- **Key Fixes:** Implemented physical replay directory `supabase/migrations_replay/` with 44 re-indexed migrations; resolved dual-authority platform admin checks; eliminated anonymous execution risks on audit RPCs.
- **Deliverables:** Report 49 (`49-phase2a-final-defect-closure.md`), `stayhub-phase2a-final-defect-closure.zip`.

### Phase 2A Corrective Engineering Pass 3 (Resolving 13 Static Review Findings)
- **Objective:** Correct 13 findings from static code inspection (F-01 through F-13).
- **Key Fixes:** Closed platform admin bootstrap cutover permanently; enforced gross accounting in `get_folio_balance` so completed refunds net correctly; fixed webhook expired-lease reclaiming; unified 51 test scenarios into distinct `it(...)` blocks.
- **Deliverables:** Report 50 (`50-phase2a-corrective-engineering-pass.md`).

### Phase 2A Final Corrective Pass (Report 51 — Current State)
- **Objective:** Final static defect closure across 9 operational areas.
- **Key Remediations Completed:**
  1. **Admin Bootstrap Token:** Removed hardcoded placeholder hash; authored `arm_platform_admin_bootstrap(p_hash)` for `service_role` out-of-band injection; wiped hash on cutover.
  2. **Audit Attribution Anti-Spoofing:** Bound audit actor strictly to `auth.uid()` or NULL (system provisioner); caller-supplied `p_initiator_actor_id` recorded only in reason text.
  3. **Webhook Callback Validation & SQL Null-Safety:** Mandatory non-nullable validation for provider status (whitelist validated), currency, IDs, and amount; replaced `!=` with `IS DISTINCT FROM`.
  4. **Pre-Query Test Database Safety:** `test/helpers/db.ts` queries `pg_roles` for `rolsuper=false`, `rolcreaterole=false`, `rolcreatedb=false` before exposing pool.
  5. **Vitest Skip Semantics:** Replaced silent `return;` passes with `ctx.skip()` across all 9 test suites; realigned KMS method calls to actual exported functions.
  6. **Refund Idempotency Lifecycle:** Preserved idempotency key across retries of the same attempt; refreshed on amount changes and modal open.
  7. **Gateway Refund UI Guard:** Blocked online gateway refunds in `refund-modal.tsx` with warning banner and disabled button pending Phase 3 dispatcher; server action rejects.
  8. **POD-06 Resolution:** Formally documented `FRONT_DESK` refund authority as UNRESOLVED.
  9. **Table Ground Truth:** Reconciled 83 domain target vs 85 physical base tables (80 legacy + 5 Phase 2A).
  10. **Archive Delivery:** `phase2a-final-corrective-review-manifest.md` included directly inside `stayhub-phase2a-final-corrective-review.zip`.
- **Deliverables:** Report 51 (`51-phase2a-final-corrective-pass.md`), `stayhub-phase2a-final-corrective-review.zip`.

---

## 3. Technical & Architectural Inventory Baseline

| Domain Entity / Component | Physical Count / Status | File Location / Reference |
| :--- | :---: | :--- |
| **Historical Migrations** | 44 files (01–44) | `supabase/migrations/` (Original 43 preserved byte-for-byte) |
| **Physical Replay Migrations** | 44 files (01–44) | `supabase/migrations_replay/` (100% byte-identical SHA-256) |
| **Physical Base Tables** | 85 tables | 80 legacy tables + 5 Phase 2A tables (Table 83 `property_tax_settings`, `platform_admin_audit_events`, `platform_admin_bootstrap_state`, `payment_gateway_events`, `payment_webhook_attempts`) |
| **Database Functions / RPCs** | 142 authored / 140 active | Documented in `docs/function-signature-and-grant-inventory.md` |
| **Vitest Test Suites** | 9 suites / 51 scenarios | `test/` (All 51 scenarios mapped 1-to-1 to `it(...)` blocks with `ctx.skip()`) |
| **Test Database Safety Helper** | 1 module (`createSafeTestPool`) | `test/helpers/db.ts` (Pre-query catalog assertions against `pg_roles`) |
| **KMS Cryptographic Subsystem** | 4 modules | `src/lib/security/kms/` (`types.ts`, `mock-provider.ts`, `envelope.ts`, `index.ts`) |
| **Billing Actions & UI Modal** | 4 modules | `src/lib/billing/` (`types.ts`, `actions.ts`, `permissions.ts`) & `src/components/billing/refund-modal.tsx` |
| **Final Review Archive** | 115 staged files | `stayhub-phase2a-final-corrective-review.zip` |

---

## 4. Key Decisions & Policy Invariants

1. **Gross vs Net Ledger Accounting:**
   `get_folio_balance(UUID, UUID)` calculates gross charges and gross payments, then subtracts completed refunds from total payments (`total_payments - total_refunds`). When a payment is marked `REFUNDED`, it remains counted in `total_payments` so that subtracting the corresponding `COMPLETED` refund yields an exact net balance of zero.
2. **Webhook Lease-Fencing & Concurrency:**
   Batch claim generates a unique UUID `lease_token` per row and sets `lease_expires_at = now() + interval`. All subsequent state transitions (`complete_payment_webhook_event`, `fail_payment_webhook_event`) require matching both `p_event_id` AND `p_lease_token`. Expired leases are reclaimable by active workers.
3. **Ciphertext-Only Ingestion:**
   Incoming raw webhook payloads must be encrypted before hitting `ingest_payment_gateway_event`. The database strictly accepts ciphertext, IV, auth tag, and wrapped DEK, rejecting plaintext financial payloads.
4. **Platform Admin Provisioning:**
   The initial platform admin cannot be elevated by arbitrary callers. The database must first be armed out-of-band by `service_role` via `arm_platform_admin_bootstrap(p_hash)`. Elevation wipes the secret and sets `is_bootstrapped = true`, permanently closing bootstrap.
5. **Gateway Refund Safeguard:**
   Automated online gateway refunds are disabled in the UI and server actions pending the Phase 3 outbound dispatcher. Offline cash (immediate settlement) and bank transfers (pending settlement) operate normally.
6. **POD-06 Front Desk Authority:**
   Remains strictly **UNRESOLVED**. Front desk personnel do *not* currently have `FOLIO_REFUND` authority in `permissions.ts`.

---

## 5. Outstanding Open Questions for User / Product Owner

Before resuming work or advancing to Phase 2B/Phase 3, the following open questions require decisions:

1. **POD-06 Final Resolution (Front Desk Refund Authority):**
   - *Question:* Should `FRONT_DESK` staff be granted authority to process folio refunds?
   - *Options:*
     - **Option A (Current Implementation):** Restrict refund authority strictly to `SUPER_ADMIN`, `HOTEL_OWNER`, `GENERAL_MANAGER`, and `ACCOUNTANT`. Front desk must escalate refund requests.
     - **Option B (Capped Authority):** Grant front desk refund authority up to a configured threshold (e.g., \$50 / ₹5,000) for same-day cash/incidental adjustments.
     - **Option C (Manager Override):** Permit front desk to initiate refunds, but require dual-authorization manager approval before settlement.
2. **Phase 2B Live Execution Authorization:**
   - *Question:* When you return, should we proceed to Phase 2B (live database provisioning and running all 51 Vitest test suites against a disposable local PostgreSQL database), or submit `stayhub-phase2a-final-corrective-review.zip` for external third-party review first?
3. **Hosted KMS Provider for Phase 3:**
   - *Question:* What key management service will be deployed in production/staging (AWS KMS, HashiCorp Vault, Google Cloud KMS, or Azure Key Vault) so the production driver can be authored in Phase 3?

---

## 6. Exact Resumption Guide (How to Pick Up Work)

When resuming this conversation or starting a new session:

### Step 1: Verify Working Copy Integrity
Check that `stayhub-phase2a-final-corrective-review.zip` and the manifest match the documented SHA-256 hash:
\`\`\`powershell
Get-FileHash -Algorithm SHA256 stayhub-phase2a-final-corrective-review.zip
# Expected: a27eb3105910a7d9a0a4753daeab51f2b58b6871774ab0fffc9aae8c62d10ab8
\`\`\`

### Step 2: Review Authoritative Audit Documents
Read the latest reports and inventories in order:
1. `project-audit/51-phase2a-final-corrective-pass.md` (Report 51)
2. `phase2a-final-corrective-review-manifest.md`
3. `docs/updated-51-scenario-test-matrix.md`
4. `docs/table-inventory-reconciliation.md`
5. `docs/function-signature-and-grant-inventory.md`

### Step 3: Phase 2B Execution Checklist (Only When Explicitly Authorized)
Do NOT run tests or connect to databases until the user authorizes Phase 2B. When authorized:
1. Ensure a clean, disposable local PostgreSQL database is created:
   - Host: `127.0.0.1` or `localhost`
   - Role: `stayhub_test_runner` (Ensure `rolsuper = false`, `rolcreatedb = false`, `rolcreaterole = false`)
   - Database name: `stayhub_test_disposable_01`
2. Apply the 44 migrations from `supabase/migrations_replay/` in sequential order.
3. Export the test connection string:
   \`\`\`bash
   export STAYHUB_TEST_DATABASE_URL="postgres://stayhub_test_runner:password@127.0.0.1:5432/stayhub_test_disposable_01"
   \`\`\`
4. Run the 51 Vitest scenarios:
   \`\`\`bash
   npm test
   \`\`\`
5. Verify that all 51 scenarios pass cleanly with zero skipped tests.
