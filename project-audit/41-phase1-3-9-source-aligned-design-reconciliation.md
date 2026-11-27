# STAYHUB PMS — PHASE 1.3.9 SOURCE-ALIGNED DESIGN RECONCILIATION
## Master Architectural Revision & Source Compatibility Alignment

> [!IMPORTANT]
> **STRICT DESIGN-ONLY ARTIFACT**: In absolute compliance with project governance, this document reconciles Report 39 against the physical codebase (43 legacy migrations, application source, and runtime configuration). Exactly **ZERO** SQL migrations have been created, modified, or executed, **ZERO** remote Supabase connections established, and **ZERO** application code files altered. All test scenarios remain classified as `[DESIGN SPECIFIED]`.

---

## 1. Executive Summary

Phase 1.3.8 produced **Report 40** (Source Compatibility Audit) and the verified source evidence bundle (**Report 40.1 / Manifest**). That physical inspection revealed key divergences between prior architecture reports and the actual codebase. Report 41 definitively reconciles the architectural specifications with source code realities:

### Core Source Realities Reconciled in Report 41
1. **Dynamic Folio Accounting**: Report 39 assumed `guest_folios` maintained a stored `balance` column. In reality, `guest_folios` has no balance column; balances are derived dynamically via `get_folio_balance()`. Report 41 formally aligns the financial model with this dynamic accounting contract.
2. **Strict Monetary Precision**: Report 39 treated amounts as unconstrained `NUMERIC`. The physical schema enforces `NUMERIC(12,2)` across all financial tables. Report 41 defines currency and scale boundaries and presents explicit V1 currency decisions for the Product Owner.
3. **Greenfield Webhook & Gateway Pipeline**: Stripe and Razorpay integrations do not exist in the codebase. Webhook ingestion, KMS envelope encryption, and worker daemons represent **brand-new Phase 2 implementations**, not refactors.
4. **Platform Administration Single Authority**: Resolves the architectural duality between the legacy `SUPER_ADMIN` property-membership role and the new `profiles.is_platform_admin` flag by establishing a unified authorization migration.
5. **Function Signature Arithmetic (129 -> 123 -> 138)**: Audited all 43 migrations at the argument-type level, discovering **129 distinct callable signatures** across 123 function names, demonstrating exactly **6 obsolete overloads** to retire in Phase 2, and deriving the exact **138 target deduplicated functions**.
6. **Migration Timestamp Collisions**: Identified and resolved the two duplicate version-prefix pairs (`20260927000001` and `20260928000005`) into a deterministic, linear Phase 2 execution sequence.
7. **Critical Security Remediations**: Cataloged urgent pre-production vulnerabilities: unauthenticated AioSell webhook processing, Supabase admin client silent fallback, and wide-open `USING (true)` RLS policies on `property_integrations`.

---

## 2. Source Baseline & Evidence References

All architectural specifications in this document are grounded in the verified source files cataloged in `project-audit/phase1-3-8-source-evidence/source-evidence-manifest.md`:

| Component | Physical Source Evidence | Manifest Reference | Source Baseline Reality |
| :--- | :--- | :--- | :--- |
| **Database Migrations** | `hotel-management-system-main/supabase/migrations/*.sql` | 43 SQL Files (L35–L78) | Exactly 43 physical migrations defining 80 unique tables and 129 distinct callable signatures. |
| **Billing Server Actions** | `hotel-management-system-main/src/lib/billing/actions.ts` | L338–L372 | `refundFolioPaymentAction` invokes `refund_folio_payment` with 5 arguments. |
| **Dynamic Folio Balance** | `supabase/migrations/20260925000018_create_billing_and_folios.sql` | L551–L620 | `get_folio_balance()` calculates `gross_charges - (payments - refunds) = balance_due`. |
| **Payment Immutability** | `supabase/migrations/20260925000018_create_billing_and_folios.sql` | L411–L425 | `trg_prevent_folio_payments_mutation` blocks changes to `amount`, `currency`, `reference`, `method`; permits `status` updates. |
| **Folio Event Immutability** | `supabase/migrations/20260925000018_create_billing_and_folios.sql` | L432–L451 | `trg_prevent_folio_events_mutation` rejects all `UPDATE` and `DELETE` queries on `folio_events`. |
| **Onboarding Profile Creation** | `supabase/migrations/20260925000004_create_onboarding_rpc.sql` | L48–L68 | `create_hotel_onboarding()` inserts `profiles` omitting `is_platform_admin`, defaulting to `false`. |
| **Legacy Super Admin Helper** | `supabase/migrations/20260925000002_create_rls_helpers.sql` | L7–L22 | `is_platform_super_admin()` checks `property_memberships` for role `SUPER_ADMIN`. |
| **Integration Configuration** | `supabase/migrations/20260926000001_phase21_notifications_integrations_booking.sql` | L45–L75, L106–L110 | `property_integrations` has `USING (true)` policies with zero tenant isolation. |
| **AioSell Ingress Route** | `src/app/api/integrations/aiosell/webhook/route.ts` | L15–L30 | Unauthenticated optional auth header with hardcoded credentials and non-failing validation. |
| **Admin Client Factory** | `src/lib/supabase/admin.ts` | L4–L14 | `createAdminClient()` falls back to `NEXT_PUBLIC_SUPABASE_ANON_KEY` if service key is missing. |

---

## 3. Corrected Architecture Decisions

### AD-01: Rejection of Stored Folio Balance Column
- **Prior Assumption (Report 39)**: Assumed `guest_folios` possessed a stored `balance NUMERIC(12,2)` column that needed atomic updates during refund settlement.
- **Physical Source Reality (Report 40)**: `guest_folios` has no balance column. Migration `20260925000018` defines `get_folio_balance(folio_id, property_id)` which calculates ledger balance dynamically.
- **Corrected Decision**: **PASS**. Maintain dynamic aggregation as the canonical single source of truth. Do NOT add a stored balance column to `guest_folios`. Stored balances introduce write contention, cache invalidation vulnerabilities, and duplicate ledger risks.

### AD-02: Monetary Column Precision Bound to NUMERIC(12,2)
- **Prior Assumption (Report 39)**: Assumed unconstrained `NUMERIC` could accommodate arbitrary international currencies.
- **Physical Source Reality (Report 40)**: Every financial table (`folio_charges`, `folio_payments`, `folio_refunds`, `expenses`) explicitly declares `NUMERIC(12,2)`.
- **Corrected Decision**: **CHANGE REQUIRED**. Enforce `scale <= 2` at database ingress. For V1, restrict currency support to 2-decimal currencies (`INR`, `USD`, `EUR`, `GBP`, `AED`, `SGD`, `AUD`, `CAD`). Reject 3-decimal currencies (`KWD`, `BHD`) and zero-decimal currencies (`JPY`) until a dedicated schema migration expands precision to `NUMERIC(14,4)`.

### AD-03: Backward-Compatible RPC Client Wrapper
- **Prior Assumption (Report 39)**: Replaced `refund_folio_payment` with `refund_folio_payment_v4` having a 6-parameter signature.
- **Physical Source Reality (Report 40)**: Next.js Server Action `refundFolioPaymentAction` (`src/lib/billing/actions.ts` L351) invokes `refund_folio_payment` with 5 legacy parameters.
- **Corrected Decision**: **CHANGE REQUIRED**. Implement `refund_folio_payment` as a backward-compatible wrapper that automatically generates an idempotency key and invokes `refund_folio_payment_v4`. Prevents breaking the existing billing UI while enforcing pessimistic locking.

### AD-04: Greenfield Webhook Subsystem Classification
- **Prior Assumption (Report 39)**: Described webhook processing as an update to existing payment gateway handlers.
- **Physical Source Reality (Report 40)**: Zero source code or migrations exist for Stripe or Razorpay. Table `payment_gateway_events` does not exist.
- **Corrected Decision**: **CHANGE REQUIRED**. Author the entire webhook pipeline (database table, KMS envelope encryption, Next.js ingress route, worker claim engine) as a **Phase 2 Greenfield Subsystem**.

---

## 4. Financial Accounting Design

### 4.1 Canonical Derived Balance Formula
The StayHub accounting ledger is purely event-sourced through immutable transactional tables:

$$\text{charges\_subtotal} = \sum \text{folio\_charges.total\_amount} \quad \text{where } \text{voided\_at IS NULL}$$

$$\text{payments\_total} = \sum \text{folio\_payments.amount} \quad \text{where } \text{status IN ('COMPLETED', 'PARTIALLY\_REFUNDED', 'REFUNDED')}$$

$$\text{refunds\_total} = \sum \text{folio\_refunds.amount} \quad \text{where } \text{status = 'COMPLETED'}$$

$$\text{net\_payments} = \text{payments\_total} - \text{refunds\_total}$$

$$\mathbf{balance\_due} = \text{gross\_charges} - \text{net\_payments}$$

### 4.2 Impact of Refund Transitions on Derived Balance

| Refund State | Effect on `refunds_total` | Effect on `net_payments` | Effect on `balance_due` | Accounting Entry in Ledger |
| :--- | :---: | :---: | :---: | :--- |
| `INITIATED` / `PENDING` | **$0.00** | Unchanged | Unchanged | None (`get_folio_balance` excludes uncompleted refunds). |
| `PROCESSING` | **$0.00** | Unchanged | Unchanged | None (Capacity is reserved in payment, but ledger balance unchanged). |
| `COMPLETED` | **+$amount** | **-$amount** | **+$amount** | **POSTED**: `folio_events` records `PAYMENT_REFUNDED`. Balance increases by refund amount. |
| `FAILED` / `CANCELLED` | **$0.00** | Unchanged | Unchanged | None (Capacity released). |

> [!NOTE]
> **Single Posting Point**: Financial accounting strictly recognizes refunds when `folio_refunds.status` transitions to `COMPLETED`. No intermediate balance adjustments occur while refunds are in flight.

---

## 5. Refund State Machine and Transitions

### 5.1 Dual-Lifecycle Architecture (Manual vs Asynchronous Gateway)
To preserve staff operational agility while preventing gateway race conditions, StayHub implements a dual-mode refund engine:

```
                           [ Staff Initiates Refund ]
                                       │
                   ┌───────────────────┴───────────────────┐
                   ▼                                       ▼
       [ Offline / Cash Refund ]               [ Online / Gateway Refund ]
       (Method: CASH, BANK_TRANSFER)           (Method: ONLINE, STRIPE, RAZORPAY)
                   │                                       │
                   │ Lock payment FOR UPDATE               │ Lock payment FOR UPDATE
                   │ Verify max_refundable                 │ Reserve capacity (PENDING)
                   │ Insert status="COMPLETED"             │ Insert status="PENDING"
                   │ Update payment status                 │ Dispatch Gateway API request
                   │ Post folio_events                     │       │
                   ▼                                       ├───────┴───────┐
               (SETTLED)                                   ▼               ▼
                                                      (Gateway OK)   (Gateway Error)
                                                           │               │
                                                  Status="PROCESSING" Status="FAILED"
                                                           │         (Release Capacity)
                                                   Webhook Callback
                                                           │
                                                  Status="COMPLETED"
                                                  (Post to Ledger)
```

### 5.2 Refund Lifecycle State Definitions

| State Code | Lifecycle Phase | Reserves Capacity? | Alters Derived Balance? | Permitted Next States | Rollback Action on Failure |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `PENDING` | Request created by staff, capacity locked | **YES** | No | `PROCESSING`, `CANCELLED`, `FAILED` | Capacity released back to payment. |
| `PROCESSING` | Submitted to external gateway, awaiting webhook | **YES** | No | `COMPLETED`, `FAILED` | Capacity released; worker alert logged. |
| `COMPLETED` | Gateway settlement confirmed via signed webhook | **YES** | **YES (+due)** | None (Terminal) | Immutable statutory record. |
| `FAILED` | Gateway rejected refund or API timeout | **NO** | No | None (Terminal) | Capacity released immediately. |
| `CANCELLED` | Staff cancelled prior to gateway submission | **NO** | No | None (Terminal) | Capacity released immediately. |

### 5.3 Mathematical Capacity Reservation Guard
To mathematically prevent multiple concurrent refund requests from collectively exceeding the original payment amount, `refund_folio_payment_v4` executes:

```sql
-- 1. Lock payment row to serialize concurrent refund requests
SELECT * INTO v_payment FROM public.folio_payments WHERE id = p_payment_id FOR UPDATE;

-- 2. Sum ALL refunds that reserve capacity (both completed and in-flight)
SELECT COALESCE(SUM(amount), 0.00) INTO v_reserved_capacity
FROM public.folio_refunds
WHERE payment_id = p_payment_id
  AND status IN ('COMPLETED', 'PENDING', 'PROCESSING');

v_max_refundable := v_payment.amount - v_reserved_capacity;

IF p_amount > v_max_refundable THEN
    RAISE EXCEPTION 'REFUND_CAPACITY_EXCEEDED: Requested % exceeds remaining refundable balance %',
        p_amount, v_max_refundable;
END IF;
```

---

## 6. Gateway and Webhook Architecture

### 6.1 End-to-End Encrypted Pipeline Flow

```
 [ Payment Gateway (Stripe/Razorpay) ]
                  │
                  │ 1. POST raw webhook body + signature headers
                  ▼
 [ Next.js API Route: /api/webhooks/gateway ]
                  │
                  │ 2. Read raw stream via request.arrayBuffer()
                  │ 3. Verify HMAC-SHA256 signature using provider secret
                  │ 4. Request KMS Data Encryption Key (DEK):
                  │    KMS.GenerateDataKey(KeyId=KMS_KEY_ARN, KeySpec="AES_256")
                  │ 5. Encrypt raw payload with AES-256-GCM + 96-bit Nonce
                  │ 6. Bind AAD = "property_id:gateway:gateway_event_id"
                  │ 7. Memwipe plaintext DEK from memory buffer
                  ▼
 [ RPC: public.ingest_payment_gateway_event(...) ]
                  │
                  │ 8. Atomic INSERT into payment_gateway_events (Ciphertext only)
                  │    Zero plaintext JSON enters database
                  ▼
 [ Background Lease Worker ]
                  │
                  │ 9. RPC: claim_and_process_payment_webhook(...)
                  │    Pessimistic FOR UPDATE SKIP LOCKED + 30s lease token
                  │ 10. Call Cloud KMS Decrypt(encrypted_dek) via worker IAM role
                  │ 11. Decrypt payload in volatile memory, verify Auth Tag & AAD
                  │ 12. RPC: process_gateway_refund_webhook_event(...)
                  │     Deterministic lock order: folio_payments -> folio_refunds
                  │     Revalidate wall-clock lease expiry: clock_timestamp()
                  │     Post ledger event and transition refund to COMPLETED
                  ▼
             (SETTLED)
```

### 6.2 Authenticated Additional Data (AAD) Cryptographic Contract
To prevent **ciphertext relocation attacks** (where an attacker copies valid ciphertext from Property A's event into Property B's webhook event), AES-256-GCM must bind authenticated additional data:

$$\text{AAD} = \text{property\_id} \parallel \text{":"} \parallel \text{gateway} \parallel \text{":"} \parallel \text{gateway\_event\_id}$$

If the ciphertext is associated with any different property or event ID during decryption, AES-256-GCM authentication tag verification fails immediately.

---

## 7. Platform-Admin Security Model

### 7.1 Reconciling Dual Privilege Paths
The existing repository contains an architectural vulnerability: platform super-administrators are defined as property members having role `SUPER_ADMIN` in `public.property_memberships`. Report 41 defines the migration path to eliminate this duality:

```
┌────────────────────────────────────────────────────────────────────────┐
│ AUTHORIZATION TRANSITION ARCHITECTURE                                  │
├────────────────────────────────────────────────────────────────────────┤
│ LEGACY STATE (Migrations 1–43):                                        │
│ auth.uid() ──> property_memberships ──> roles.code = "SUPER_ADMIN"     │
│ (Vulnerability: Platform admin is modeled as a tenant property member) │
├────────────────────────────────────────────────────────────────────────┤
│ PHASE 2 TRANSITION STATE (Backward Compatible):                        │
│ public.is_platform_super_admin(user_id) checks:                        │
│   profiles.is_platform_admin = true                                    │
│   OR (legacy fallback) roles.code = "SUPER_ADMIN"                      │
├────────────────────────────────────────────────────────────────────────┤
│ TARGET STATE (Canonical V1):                                           │
│ auth.uid() ──> profiles.is_platform_admin = true (Trigger Protected)   │
│ (Single authoritative platform privilege path; legacy role retired)    │
└────────────────────────────────────────────────────────────────────────┘
```

### 7.2 Safe Self-Service Profile Creation Verification
Inspection of `create_hotel_onboarding` (`20260925000004` L48) confirms:
- Onboarding inserts: `(auth_user_id, full_name, email, phone, status, updated_at)`.
- `is_platform_admin` is omitted, receiving `DEFAULT FALSE`.
- The unified `BEFORE INSERT OR UPDATE` trigger permits insertions where `is_platform_admin IS FALSE` or `NULL` (forcing `FALSE`).
- **Result**: **PASS**. Zero regression for public signup, employee onboarding, or self-service registration.

---

## 8. Database Schema Additions and Modifications

### 8.1 Schema Delta Specification

| Table Name | Action | Detailed Modification Specification | Justification |
| :--- | :---: | :--- | :--- |
| `public.folio_refunds` | **ALTER** | `ADD COLUMN idempotency_key VARCHAR(255),`<br>`ADD COLUMN gateway_refund_id VARCHAR(255),`<br>`ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now();`<br>`CREATE UNIQUE INDEX uq_folio_refunds_property_idempotency ON public.folio_refunds(property_id, idempotency_key) WHERE idempotency_key IS NOT NULL;`<br>`CREATE UNIQUE INDEX uq_folio_refunds_property_gateway_refund ON public.folio_refunds(property_id, gateway_refund_id) WHERE gateway_refund_id IS NOT NULL;` | Required for independent refund identity resolution, idempotency serialization, and webhook settlement. |
| `public.folio_payments` | **ALTER** | `ADD COLUMN gateway VARCHAR(50);`<br>`CREATE INDEX idx_folio_payments_gateway ON public.folio_payments(property_id, gateway);` | Decouples payment instrument (`CASH`, `CARD`, `UPI`, `ONLINE`) from gateway processor (`STRIPE`, `RAZORPAY`). |
| `public.profiles` | **ALTER** | `ADD COLUMN is_platform_admin BOOLEAN NOT NULL DEFAULT FALSE;`<br>`REVOKE INSERT, UPDATE ON public.profiles FROM authenticated, anon, public;`<br>`GRANT INSERT (id, auth_user_id, full_name, email, phone, avatar_url, status) ON public.profiles TO authenticated;`<br>`GRANT UPDATE (full_name, phone, avatar_url, status) ON public.profiles TO authenticated;`<br>`CREATE TRIGGER trg_enforce_platform_admin_immutability BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.trg_enforce_platform_admin_immutability();` | Enforces defense-in-depth platform administrator immutability. |
| `public.payment_gateway_events` | **CREATE** | `CREATE TABLE public.payment_gateway_events (`<br>`  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),`<br>`  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,`<br>`  gateway VARCHAR(50) NOT NULL,`<br>`  event_type VARCHAR(100) NOT NULL,`<br>`  gateway_event_id VARCHAR(255) NOT NULL,`<br>`  idempotency_key VARCHAR(255),`<br>`  payload_ciphertext BYTEA NOT NULL,`<br>`  payload_nonce BYTEA NOT NULL,`<br>`  payload_tag BYTEA NOT NULL,`<br>`  kms_key_id VARCHAR(255) NOT NULL,`<br>`  encrypted_dek BYTEA NOT NULL,`<br>`  status VARCHAR(30) NOT NULL DEFAULT 'RECEIVED',`<br>`  attempt_count INTEGER NOT NULL DEFAULT 0,`<br>`  replay_count INTEGER NOT NULL DEFAULT 0,`<br>`  lease_token UUID,`<br>`  leased_by VARCHAR(100),`<br>`  lease_expires_at TIMESTAMPTZ,`<br>`  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),`<br>`  processed_at TIMESTAMPTZ,`<br>`  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),`<br>`  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),`<br>`  CONSTRAINT uq_payment_gateway_events UNIQUE (property_id, gateway, gateway_event_id)`<br>`);` | Greenfield webhook event ingestion table with full AES-256-GCM envelope encryption. |
| `public.platform_admin_audit_events` | **CREATE** | `CREATE TABLE public.platform_admin_audit_events (`<br>`  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),`<br>`  action VARCHAR(100) NOT NULL,`<br>`  target_user_id UUID NOT NULL REFERENCES public.profiles(id),`<br>`  initiator_admin_id UUID NOT NULL REFERENCES public.profiles(id),`<br>`  changes JSONB NOT NULL DEFAULT '{}'::jsonb,`<br>`  reason TEXT NOT NULL,`<br>`  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()`<br>`);`<br>`CREATE TRIGGER trg_prevent_platform_audit_mutation BEFORE UPDATE OR DELETE ON public.platform_admin_audit_events FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_mutation();` | Dedicated global platform audit log isolating administrative privilege changes from localized property tables. |

---

## 9. Function Signature Inventory

### 9.1 Source-Backed Signature Baseline Arithmetic
The physical codebase contains **163 total function creation statements** across migrations 1–43. Grouping by normalized parameter types reveals:
- **123 Unique Function Names**
- **129 Distinct Active Callable Signatures** in the legacy database
- **6 Retired Intermediate Overloads** to be formally dropped in Phase 2:
  1. `check_out_stay(UUID, UUID)` (Migration 12 - 2 params)
  2. `check_out_stay(UUID, UUID, BOOLEAN)` (Migration 18 - 3 params)
  3. `create_guest_qr_code(UUID, VARCHAR, VARCHAR, VARCHAR, UUID, UUID, TIMESTAMPTZ, UUID)` (Migration 16 - 8 params)
  4. `rotate_guest_qr_code(UUID, UUID, VARCHAR, UUID)` (Migration 16 - 4 params)
  5. `create_guest_food_order(VARCHAR, UUID, JSONB, TEXT)` (Migration 17 - 4 params)
  6. `assign_room_and_check_in_guest(..., 15 params)` (Migration 32 - 15 params)

### 9.2 Complete Target Function Arithmetic Reconciliation
$$\mathbf{129 \text{ Legacy Signatures}} - \mathbf{6 \text{ Retired Overloads}} = \mathbf{123 \text{ Core Legacy Functions}}$$

$$\mathbf{123 \text{ Core Legacy Functions}} + \mathbf{1 \text{ Public Booking RPC}} = \mathbf{124 \text{ Canonical Core Functions}}$$

$$\mathbf{124 \text{ Canonical Core Functions}} + \mathbf{14 \text{ Proposed Extensions}} = \mathbf{138 \text{ Deduplicated Target Functions}}$$

### 9.3 14 Proposed Phase 2 Extensions Specification

| # | Target Function Signature | Security Mode | Execution Grant | Definition Role |
| :---: | :--- | :---: | :---: | :--- |
| 1 | `claim_and_process_payment_webhook(VARCHAR, INTEGER, INTEGER)` | DEFINER | `service_role` | Webhook worker lease acquisition |
| 2 | `ingest_payment_gateway_event(UUID, VARCHAR, VARCHAR, VARCHAR, BYTEA, BYTEA, BYTEA, VARCHAR, BYTEA, VARCHAR, JSONB)` | DEFINER | `service_role` | Encrypted envelope ingestion |
| 3 | `complete_payment_webhook_event(UUID, UUID, JSONB)` | DEFINER | `service_role` | Webhook state completion |
| 4 | `fail_payment_webhook_event(UUID, UUID, VARCHAR, TEXT, BOOLEAN)` | DEFINER | `service_role` | Webhook retry backoff & dead-letter |
| 5 | `renew_payment_webhook_lease(UUID, UUID, INTEGER)` | DEFINER | `service_role` | Worker heartbeat lease renewal |
| 6 | `process_gateway_refund_webhook_event(UUID, UUID, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT)` | DEFINER | `service_role` | Atomic financial refund finalizer |
| 7 | `delete_draft_purchase_order(UUID, UUID)` | DEFINER | `authenticated` | Inventory draft PO cancellation |
| 8 | `refund_folio_payment_v4(UUID, UUID, NUMERIC, TEXT, VARCHAR, UUID)` | DEFINER | `authenticated` | Atomic refund with capacity reservation |
| 9 | `process_night_audit(UUID, DATE)` | DEFINER | `authenticated` | End-of-day folio rollover |
| 10 | `handle_aiosell_webhook(UUID, JSONB, TEXT)` | DEFINER | `service_role` | Hardened channel manager sync |
| 11 | `process_payment_webhook(UUID, VARCHAR, VARCHAR, VARCHAR, JSONB)` | DEFINER | `service_role` | Payment callback dispatcher |
| 12 | `system_purge_expired_sessions(INTEGER)` | DEFINER | `service_role` | Expired guest token garbage collector |
| 13 | `system_set_platform_admin_status(UUID, BOOLEAN, UUID, TEXT)` | DEFINER | `service_role` | Dual-attributed admin elevation |
| 14 | `sanitize_financial_audit_reason(TEXT, TEXT)` | IMMUTABLE | `authenticated, service_role` | Audit string PII/PCI sanitization helper |

---

## 10. Migration Sequencing Plan

### 10.1 Resolution of Duplicate Migration Version-Prefix Pairs
The repository contains two pairs of migrations with identical timestamp prefixes. In Phase 2 fresh migration authoring, these must be sequenced deterministically:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ MIGRATION PREFIX COLLISION RESOLUTION PLAN                                             │
├───────────────────────────────────────────────┬────────────────────────────────────────┤
│ Legacy File Name                              │ Proposed Clean Phase 2 Sequence Name   │
├───────────────────────────────────────────────┼────────────────────────────────────────┤
│ 20260927000001_phase7_food_ordering_e2e_sync  │ 20260927000001_food_ordering_sync.sql  │
│ 20260927000001_seamless_demo_guest_qr_access │ 20260927000002_demo_qr_access.sql      │
├───────────────────────────────────────────────┼────────────────────────────────────────┤
│ 20260928000005_auto_post_pos_orders_to_room   │ 20260928000005_pos_orders_to_folio.sql │
│ 20260928000005_create_hotel_expenses_and_bi   │ 20260928000006_hotel_expenses_bi.sql   │
└───────────────────────────────────────────────┴────────────────────────────────────────┘
```

---

## 11. Test Strategy and 51-Scenario Mapping

All **51 design-specified test scenarios** from Reports 39 and 40 are mapped to concrete implementation files and assertion layers:

| Suite ID | Scenario Range | Test Focus | Target Test File | Test Layer | Concurrency / Fixture Setup |
| :--- | :---: | :--- | :--- | :---: | :--- |
| **Suite 1** | `Test B-01` | Booking Overbooking Concurrency | `test/concurrency/booking.test.ts` | Concurrency | 10 parallel client workers competing for last room; asserts advisory lock. |
| **Suite 2** | `Test R-01` | Refund Idempotency Serialization | `test/concurrency/refund.test.ts` | Concurrency | 2 concurrent requests targeting different payments with identical idempotency key. |
| **Suite 3** | `Test W-01`–`W-14` | Webhook Lease Fencing & Ingestion | `test/webhooks/fencing.test.ts` | Integration | Stale worker lease expiration, 5-state response matrix, replay counters, ciphertext rejection. |
| **Suite 4** | `Test A-01`–`A-11` | Atomic Refund & Currency Engine | `test/billing/settlement.test.ts` | Integration | Amount mismatch, currency mismatch, scale > 2 rejection, parent-first locking order. |
| **Suite 5** | `Test P-01`–`P-03` | Purchase Order Safety | `test/inventory/po-safety.test.ts` | Security / RLS | Direct DELETE privilege denial, draft status enforcement, mutual exclusion vs goods receipt. |
| **Suite 6** | `Test T-01`–`T-02` | Tenancy & Archival Protection | `test/tenancy/isolation.test.ts` | Security / RLS | Composite FK cross-tenant rejection, ON DELETE RESTRICT on property deactivation. |
| **Suite 7** | `Test S-01`–`S-08` | Platform Admin Immutability | `test/security/admin-guard.test.ts` | Security / Trigger | Direct INSERT/UPDATE denial on `is_platform_admin`, dual actor attribution, RLS identity bounds. |
| **Suite 8** | `Test F-01`–`F-04` | Public Booking & Role Matrix | `test/public/booking-slug.test.ts` | Security / Matrix | Slug resolution, default-deny on missing settings, 138-function grant sweep. |
| **Suite 9** | `Test C-01`–`C-07` | Source Compatibility Verification | `test/source-gate/compat.test.ts` | Integration | Schema delta assertions, in-flight capacity reservation, backwards-compatible wrapper. |

---

## 12. Security Remediation Priorities

### 12.1 Priority 1: Aiosell Webhook Authentication Bypass
- **Vulnerability**: `src/app/api/integrations/aiosell/webhook/route.ts` (L15–L25) treats Basic Auth as optional, logs a warning on invalid credentials without failing, and contains hardcoded fallback credentials.
- **Remediation**: Remove hardcoded credentials. Enforce mandatory, fail-closed Basic Auth or HMAC validation using `crypto.timingSafeEqual()`. Return `HTTP 401 Unauthorized` on missing or invalid headers.

### 12.2 Priority 2: Supabase Admin Client Fail-Open Fallback
- **Vulnerability**: `src/lib/supabase/admin.ts` (L5) falls back to `NEXT_PUBLIC_SUPABASE_ANON_KEY` if `SUPABASE_SERVICE_ROLE_KEY` is undefined.
- **Remediation**: Fail closed immediately. If `SUPABASE_SERVICE_ROLE_KEY` is missing in server environments, throw an explicit fatal error (`CRITICAL_SECURITY_ERROR: SUPABASE_SERVICE_ROLE_KEY required`).

### 12.3 Priority 3: `property_integrations` Wide-Open RLS Policies
- **Vulnerability**: Migration `20260926000001` (L106–L110) declares `FOR SELECT USING (true)` and `FOR ALL USING (true)`, allowing any authenticated user to view and modify integration API keys across all tenants.
- **Remediation**: Drop `USING (true)` policies. Implement tenant-scoped RLS restricting access to users with role `HOTEL_OWNER` or `GENERAL_MANAGER` on that specific `property_id`.

---

## 13. Product Owner Decision Register

The following architectural decisions require formal Product Owner selection before Phase 2 authoring begins:

### Decision Register Table

| Decision ID | Domain | Option A (Recommended) | Option B (Alternative) | Architectural Trade-Off | PO Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **POD-01** | **Database Table Count** | **83 Tables**: 80 Legacy + `payment_gateway_events` + `property_tax_settings` + `platform_admin_audit_events`. | **82 Tables**: Merge tax settings into `properties.settings JSONB`, keeping audit table as #82. | Option A cleanly separates statutory GST/SAC tax slab tables from audit events. | **PENDING** |
| **POD-02** | **Currency Scope (V1)** | **2-Decimal Standard**: Restrict V1 to `INR`, `USD`, `EUR`, `GBP`, `AED`, `SGD`, `AUD`, `CAD`. Reject 0-decimal and 3-decimal currencies. | **Full Multi-Currency**: Alter all financial columns to `NUMERIC(14,4)` to accommodate `KWD`, `BHD`, `JPY`. | Option A requires zero monetary column DDL changes and matches 99% of hospitality transactions. | **PENDING** |
| **POD-03** | **Manual Refund Flow** | **Immediate Settlement**: Offline/cash refunds transition synchronously to `COMPLETED`. | **Unified Two-Phase**: All refunds (cash and online) create `PENDING` rows requiring manager settlement. | Option A preserves front-desk speed for cash refunds. | **PENDING** |
| **POD-04** | **Payment Gateway Field** | **Dedicated Column**: Add `gateway VARCHAR(50)` to `folio_payments`. | **Expand Check Constraint**: Add `STRIPE`, `RAZORPAY` to `payment_method` enum check. | Option A cleanly decouples payment instrument from gateway processor. | **PENDING** |

---

## 14. Risks and Unresolved Issues

1. **KMS Infrastructure Dependency**: Decryption during dispute reviews requires an active AWS or Google Cloud KMS master key. Local developer environments require an envelope mocking adapter.
2. **Package Dependency Additions**: `@aws-sdk/client-kms` or `@google-cloud/kms` must be added to `package.json` in Phase 2.
3. **Test Runner Installation**: `vitest` and `@types/node` must be added to `devDependencies` to execute the 51 automated test scenarios in CI/CD.

---

## 15. Final Phase 1 Readiness Decision

```
================================================================================
PHASE 1 ARCHITECTURAL READINESS VERDICT:
READY FOR PHASE 2A AUTHORIZATION (PENDING PRODUCT OWNER DECISIONS ON POD-01 TO 04)
================================================================================
Physical Schema Baseline:    80 Legacy Tables (Migrated clean to 82 or 83 Tables)
Active Callable Signatures:  129 Signatures -> 123 Core -> 138 Target Deduplicated
Financial Accounting Model:  Derived Dynamic Ledger (get_folio_balance)
Webhook Cryptographic Path:  AES-256-GCM + AAD + Cloud KMS Envelope Encryption
Platform Admin Authority:    Trigger-Enforced profiles.is_platform_admin
Automated Test Suite:        51 Numbered Scenarios mapped across 9 Testing Suites
Implementation Boundary:     100.0% Compliant (Zero SQL Executed, Zero Migrations Created)
Next Action:                 Product Owner selection of POD-01 through POD-04
================================================================================
```

**Awaiting Product Owner Decision Sign-Off to begin Phase 2A (Migration Authoring).**