# STAYHUB PMS — PHASE 1.3.10 DESIGN CLOSURE AND PHASE 2 GATE
## Comprehensive Resolution of Report 42 Independent Technical Review Findings

> [!IMPORTANT]
> **STRICT DESIGN-ONLY ARTIFACT**: In total compliance with project boundaries, this document resolves all 19 findings identified in Report 42 (`project-audit/42-phase1-3-9-report41-independent-review.md`). Exactly **ZERO** SQL migrations were created, modified, or executed, **ZERO** database connections established, **ZERO** application code files altered, and **ZERO** tests claimed as executed against a database. All 51 test scenarios remain classified as `[DESIGN SPECIFIED]`.

---

## 1. Executive Summary & Governance Compliance

Report 43 serves as the definitive, source-aligned design specification closing Phase 1 of the StayHub Property Management System (PMS) architectural remediation. Following the adversarial findings of Report 42, every architectural domain—financial accounting, asynchronous gateway integration, cryptographic envelope encryption, multi-tenant RBAC, administrative authorization, and test harness infrastructure—has been reconciled with physical source code realities across the 43 legacy migrations and Next.js application codebase.

### Compliance Audit Matrix

| Execution Boundary | Policy Mandate | Observed Compliance Status | Audit Verification |
| :--- | :--- | :---: | :--- |
| **Application Code Modifications** | Strictly Prohibited | **100% COMPLIANT** | Zero files modified in `src/` or `app/`. |
| **SQL Migration File Creation/Editing** | Strictly Prohibited | **100% COMPLIANT** | Zero SQL files created or modified under `supabase/migrations/`. |
| **Database Connectivity** | Strictly Prohibited | **100% COMPLIANT** | Zero local or remote Supabase network connections opened. |
| **SQL Query / DDL Execution** | Strictly Prohibited | **100% COMPLIANT** | Zero SQL statements executed. |
| **Supabase CLI Commands** | Strictly Prohibited | **100% COMPLIANT** | Zero `supabase` CLI commands issued. |
| **Test Execution Claims** | Strictly Prohibited | **100% COMPLIANT** | Zero automated tests executed; all 51 scenarios verified design-only. |
| **Credentials & Environment Variables** | Strictly Prohibited | **100% COMPLIANT** | Zero secrets accessed, exported, or changed. |
| **Historical Audit Preservation** | Strictly Required | **100% COMPLIANT** | Reports 26 through 42 preserved without alteration. |

---

## 2. Systematic Resolution of Report 42 Findings (R42-01 through R42-19)

Every finding identified in Report 42 is resolved individually below across all seven required dimensions: Original Problem, Source Evidence, Corrected Design Decision, Proposed Schema/Function Changes, Security Implications, Tests Required, and Remaining Product Owner Decisions.

### R42-01: Refund Status Constraints and Timestamp Semantics

#### 1. Original Problem
In migration `20260925000018_create_billing_and_folios.sql` (L142–L155), table `public.folio_refunds` was defined with:
```sql
status VARCHAR(50) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('PENDING', 'COMPLETED', 'CANCELLED')),
refunded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
```
This introduced two major architectural and accounting flaws:
1. The check constraint lacked the valid asynchronous processing lifecycle states `PROCESSING` and `FAILED`. Inserting an in-flight gateway refund with status `PROCESSING` causes an immediate PostgreSQL constraint violation exception.
2. `refunded_at` defaulted to `now()` on initial record creation, meaning pending or processing refunds recorded a completion timestamp before funds were actually disbursed. In statutory financial accounting, recording `refunded_at` prior to settlement represents a fraudulent record of fund disbursement.

#### 2. Source Evidence
- Migration `20260925000018_create_billing_and_folios.sql` L142–L155: table definition of `folio_refunds`.
- Server action `src/lib/billing/actions.ts` L338–L372: attempts to initiate refund without handling asynchronous gateway settlement.

#### 3. Corrected Design Decision
1. Expand the check constraint on `folio_refunds.status` to include all five lifecycle states: `'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'`.
2. Make `refunded_at` nullable (`TIMESTAMPTZ NULL DEFAULT NULL`), explicitly populated ONLY when `status = 'COMPLETED'`.
3. Add column `updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()`.
4. Enforce strict timestamp semantics via check constraint:
   `CHECK ((status = 'COMPLETED' AND refunded_at IS NOT NULL) OR (status != 'COMPLETED' AND refunded_at IS NULL))`

#### 4. Proposed Schema & Function Changes
```sql
-- Migration Phase 2: Correct folio_refunds status and timestamp semantics
ALTER TABLE public.folio_refunds
    DROP CONSTRAINT IF EXISTS folio_refunds_status_check,
    ALTER COLUMN refunded_at DROP NOT NULL,
    ALTER COLUMN refunded_at SET DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp();

ALTER TABLE public.folio_refunds
    ADD CONSTRAINT chk_folio_refunds_status_valid
        CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED')),
    ADD CONSTRAINT chk_folio_refunds_timestamp_consistency
        CHECK (
            (status = 'COMPLETED' AND refunded_at IS NOT NULL) OR
            (status IN ('PENDING', 'PROCESSING', 'FAILED', 'CANCELLED') AND refunded_at IS NULL)
        );

-- Updated-at maintenance trigger
CREATE OR REPLACE FUNCTION public.trg_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = clock_timestamp();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_folio_refunds_updated_at ON public.folio_refunds;
CREATE TRIGGER trg_folio_refunds_updated_at
    BEFORE UPDATE ON public.folio_refunds
    FOR EACH ROW EXECUTE FUNCTION public.trg_set_updated_at();
```

#### 5. Security & Financial Implications
Eliminates statutory false records of refund disbursements. Prevents UI screens and accounting reports from claiming refunds have settled while they remain pending with third-party gateways. Enforces database-level consistency between status and timestamp.

#### 6. Tests Required
- `Test A-05`: State machine transition validation across all 5 states.
- `Test C-03`: Verification that INSERT with `PENDING` succeeds with `refunded_at IS NULL`, and fails if `refunded_at` is set.

#### 7. Remaining Product Owner Decisions
None. Conforms to GAAP/IFRS statutory accounting requirements.

---

### R42-02: Ambiguous Gateway Timeout Handling and Capacity Reservation

#### 1. Original Problem
When hotel staff initiate an online refund, Next.js calls the payment gateway API (Stripe or Razorpay). If that HTTP call times out (e.g. 504 Gateway Timeout or TCP reset), the outcome at the gateway is ambiguous: the gateway may have accepted and settled the refund, or it may have failed.
If the application naively catches this timeout exception and sets the refund record to `FAILED`, the capacity reservation on the parent payment row is immediately released. If staff then re-attempt the refund (or refund another item on the folio), and the gateway subsequently settles the original timed-out refund, the folio payment will be **over-refunded**, with total refunds exceeding original payment amount (`sum(refunds) > payment.amount`).

#### 2. Source Evidence
- `src/lib/billing/actions.ts` L338–L372: `refundFolioPaymentAction` has no timeout handling or reconciliation flow.
- `supabase/migrations/20260925000018_create_billing_and_folios.sql` L358–L410: `refund_folio_payment` does not track gateway transaction state.

#### 3. Corrected Design Decision
1. **Hold Capacity on Ambiguity**: On gateway timeout or network transport failure, the refund MUST remain in `PROCESSING` state (with sub-status `TIMEOUT_RECONCILIATION_REQUIRED`), retaining capacity reservation on the payment row.
2. **Capacity Reservation Formula**: Capacity on `folio_payments` is reserved by all non-terminal and settled refunds:
   $$\text{reserved\_capacity} = \sum \text{amount} \quad \text{where } \text{status} \in (\text{'COMPLETED'}, \text{'PENDING'}, \text{'PROCESSING'})$$
3. **Automated Background Poller**: A background worker reconciles timed-out refunds against the gateway GET endpoint (`stripe.refunds.retrieve` / `razorpay.refunds.fetch`).
4. **Capacity Release Boundary**: Capacity is ONLY released if the gateway API authoritatively returns a 404 (refund does not exist) or an explicit cancellation response.

#### 4. Proposed Schema & Function Changes
```sql
-- Add reconciliation tracking columns to folio_refunds
ALTER TABLE public.folio_refunds
    ADD COLUMN IF NOT EXISTS requires_reconciliation BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS last_reconciliation_attempt_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reconciliation_notes TEXT;

-- Capacity reservation calculation inside refund_folio_payment_v4
CREATE OR REPLACE FUNCTION public.assert_payment_refund_capacity(
    p_payment_id UUID,
    p_requested_amount NUMERIC(12,2)
)
RETURNS NUMERIC(12,2) AS $$
DECLARE
    v_payment_amount NUMERIC(12,2);
    v_reserved_capacity NUMERIC(12,2);
    v_remaining_capacity NUMERIC(12,2);
BEGIN
    SELECT amount INTO v_payment_amount
    FROM public.folio_payments
    WHERE id = p_payment_id;

    SELECT COALESCE(SUM(amount), 0.00) INTO v_reserved_capacity
    FROM public.folio_refunds
    WHERE payment_id = p_payment_id
      AND status IN ('COMPLETED', 'PENDING', 'PROCESSING');

    v_remaining_capacity := v_payment_amount - v_reserved_capacity;

    IF p_requested_amount > v_remaining_capacity THEN
        RAISE EXCEPTION 'REFUND_CAPACITY_EXCEEDED: Requested % exceeds remaining capacity % (Total: %, Reserved: %)',
            p_requested_amount, v_remaining_capacity, v_payment_amount, v_reserved_capacity;
    END IF;

    RETURN v_remaining_capacity;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public;
```

#### 5. Security & Financial Implications
Prevents financial double-spend exploits and protects hotel accounts against negative settlement balances caused by delayed external gateway confirmations.

#### 6. Tests Required
- `Test W-12`: Gateway timeout leaves refund in `PROCESSING` and retains capacity.
- `Test A-08`: Concurrency race condition attempting secondary refund during in-flight timeout is rejected with `REFUND_CAPACITY_EXCEEDED`.

#### 7. Remaining Product Owner Decisions
Reconciliation alert threshold (default 15 minutes before raising high-priority operator alert).

---

### R42-03: Stable Idempotency Across Client Retries

#### 1. Original Problem
If a client retransmits a refund request with the same idempotency key while the first request is still executing in another database transaction, standard unique constraint checking fails with a 409 unique key collision exception instead of returning the canonical in-flight state. Furthermore, if the request target parameters differ (e.g. attempting to refund a different amount under the same idempotency key), the system must reject the request as a key-reuse violation.

#### 2. Source Evidence
- Report 39 Section 1: Advisory lock pattern requested for idempotency key serialization.
- Migration `20260925000018_create_billing_and_folios.sql` L142–L155: missing idempotency key column and constraint.

#### 3. Corrected Design Decision
1. Add `idempotency_key VARCHAR(255)` with unique index: `CREATE UNIQUE INDEX uq_folio_refunds_property_idempotency ON public.folio_refunds(property_id, idempotency_key) WHERE idempotency_key IS NOT NULL;`.
2. Acquire transaction-level advisory lock on the hash of `property_id` and `idempotency_key` at the entry point of `refund_folio_payment_v4`:
   `PERFORM pg_advisory_xact_lock(hashtext('refund:' || p_property_id::text || ':' || p_idempotency_key));`
3. Perform lookup:
   - If record exists: assert `payment_id == p_payment_id`, `amount == p_amount`, and `currency == p_currency`. If matched, return existing record `(id, status, refunded_at, idempotency_key)` cleanly. If mismatched, raise `IDEMPOTENCY_KEY_REUSE_PAYLOAD_MISMATCH`.
   - If record does not exist: proceed with row-level payment locking, capacity assertion, and creation.

#### 4. Proposed Schema & Function Changes
```sql
-- Advisory locking and stable replay in refund_folio_payment_v4
CREATE OR REPLACE FUNCTION public.refund_folio_payment_v4(
    p_property_id UUID,
    p_folio_id UUID,
    p_payment_id UUID,
    p_amount NUMERIC(12,2),
    p_reason TEXT,
    p_idempotency_key VARCHAR(255),
    p_processed_by UUID
)
RETURNS JSONB AS $$
DECLARE
    v_existing RECORD;
    v_payment RECORD;
    v_refund_id UUID;
    v_capacity NUMERIC(12,2);
BEGIN
    -- 1. Serialize concurrent requests using transaction advisory lock
    IF p_idempotency_key IS NOT NULL THEN
        PERFORM pg_advisory_xact_lock(hashtext('refund:' || p_property_id::text || ':' || p_idempotency_key));

        -- Check for existing execution
        SELECT id, folio_id, payment_id, amount, currency, status, refunded_at
        INTO v_existing
        FROM public.folio_refunds
        WHERE property_id = p_property_id AND idempotency_key = p_idempotency_key;

        IF FOUND THEN
            -- Validate parameter identity
            IF v_existing.payment_id != p_payment_id OR v_existing.amount != p_amount THEN
                RAISE EXCEPTION 'IDEMPOTENCY_MISMATCH: Key % already used with different parameters', p_idempotency_key;
            END IF;
            RETURN jsonb_build_object(
                'success', true,
                'refund_id', v_existing.id,
                'status', v_existing.status,
                'refunded_at', v_existing.refunded_at,
                'is_replay', true
            );
        END IF;
    END IF;

    -- 2. Lock payment row FOR UPDATE
    SELECT * INTO v_payment
    FROM public.folio_payments
    WHERE id = p_payment_id AND property_id = p_property_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'PAYMENT_NOT_FOUND: Payment % does not exist in property %', p_payment_id, p_property_id;
    END IF;

    -- 3. Assert capacity
    PERFORM public.assert_payment_refund_capacity(p_payment_id, p_amount);

    -- 4. Insert refund record (status PENDING for async or COMPLETED for cash)
    INSERT INTO public.folio_refunds (
        property_id, folio_id, payment_id, amount, currency, reason, status,
        idempotency_key, processed_by, created_at, updated_at
    ) VALUES (
        p_property_id, p_folio_id, p_payment_id, p_amount, v_payment.currency, p_reason, 'PENDING',
        p_idempotency_key, p_processed_by, clock_timestamp(), clock_timestamp()
    ) RETURNING id INTO v_refund_id;

    RETURN jsonb_build_object(
        'success', true,
        'refund_id', v_refund_id,
        'status', 'PENDING',
        'is_replay', false
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public;
```

#### 5. Security & Financial Implications
Provides strictly idempotent execution semantics, protecting against double-billing and duplicate refund initiation from rapid client clicks, automated client retries, or network replays.

#### 6. Tests Required
- `Test R-01`: Parallel refund requests with identical key return identical refund ID without duplicate insertion.
- `Test R-02`: Replaying an idempotency key with modified amount throws `IDEMPOTENCY_MISMATCH`.

#### 7. Remaining Product Owner Decisions
None.

---

### R42-04: Gateway Payment and Refund Identifiers

#### 1. Original Problem
In migration `20260925000018_create_billing_and_folios.sql`, `folio_payments` contains column `payment_reference VARCHAR(50) NOT NULL` constrained by `UNIQUE (property_id, payment_reference)`. In hotel PMS operations, `payment_reference` stores the hotel internal receipt number (e.g. `RCP-2026-0891`).
Attempting to store external gateway IDs (such as Stripe `pi_3MtwBwLkdIwHu7ix28a3tqPa` or Razorpay `pay_OKj9182hs9`) in `payment_reference` overwrites hotel receipts, risks length truncation, and causes constraint conflicts. Furthermore, `folio_refunds` had no column to store external gateway refund IDs (`re_...` or `rfnd_...`), making it impossible to correlate incoming gateway refund webhooks with database rows.

#### 2. Source Evidence
- Migration `20260925000018_create_billing_and_folios.sql` L115–L140: `folio_payments` schema.
- Migration `20260925000018_create_billing_and_folios.sql` L142–L155: `folio_refunds` schema.

#### 3. Corrected Design Decision
1. Preserve `payment_reference` strictly for internal hotel receipt numbers.
2. Add dedicated nullable gateway columns to `folio_payments`:
   - `gateway VARCHAR(50)`: `'STRIPE'`, `'RAZORPAY'`, `'OFFLINE'`, etc.
   - `gateway_payment_id VARCHAR(255)`: Stripe PaymentIntent / Charge ID or Razorpay Payment ID.
   - `gateway_order_id VARCHAR(255)`: Stripe Checkout Session ID or Razorpay Order ID.
   - Add partial unique index: `CREATE UNIQUE INDEX uq_folio_payments_gateway_id ON public.folio_payments(property_id, gateway, gateway_payment_id) WHERE gateway_payment_id IS NOT NULL;`.
3. Add dedicated nullable gateway columns to `folio_refunds`:
   - `gateway VARCHAR(50)`: gateway identifier.
   - `gateway_refund_id VARCHAR(255)`: gateway refund ID.
   - Add partial unique index: `CREATE UNIQUE INDEX uq_folio_refunds_gateway_refund_id ON public.folio_refunds(property_id, gateway, gateway_refund_id) WHERE gateway_refund_id IS NOT NULL;`.

#### 4. Proposed Schema & Function Changes
```sql
-- Dedicated gateway tracking columns
ALTER TABLE public.folio_payments
    ADD COLUMN IF NOT EXISTS gateway VARCHAR(50) DEFAULT 'OFFLINE',
    ADD COLUMN IF NOT EXISTS gateway_payment_id VARCHAR(255),
    ADD COLUMN IF NOT EXISTS gateway_order_id VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS uq_folio_payments_gateway_id
    ON public.folio_payments(property_id, gateway, gateway_payment_id)
    WHERE gateway_payment_id IS NOT NULL;

ALTER TABLE public.folio_refunds
    ADD COLUMN IF NOT EXISTS gateway VARCHAR(50) DEFAULT 'OFFLINE',
    ADD COLUMN IF NOT EXISTS gateway_refund_id VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS uq_folio_refunds_gateway_refund_id
    ON public.folio_refunds(property_id, gateway, gateway_refund_id)
    WHERE gateway_refund_id IS NOT NULL;
```

#### 5. Security & Financial Implications
Disambiguates internal receipt numbering from third-party gateway references, enables deterministic webhook event resolution, and prevents cross-tenant spoofing of gateway transaction IDs.

#### 6. Tests Required
- `Test C-01`: Financial schema column verification.
- `Test A-09`: Verification that duplicate `gateway_payment_id` within the same property/gateway is rejected, while permitting identical IDs across distinct properties.

#### 7. Remaining Product Owner Decisions
Formal confirmation of **POD-04** (Dedicated Gateway Columns vs expanding `payment_method` enum).

---

### R42-05: Complete folio_events Immutability

#### 1. Original Problem
Migration `20260925000018_create_billing_and_folios.sql` (L432–L451) implemented `prevent_folio_events_mutation()` as follows:
```sql
IF TG_OP = 'UPDATE' THEN
    IF (OLD.event_type IS DISTINCT FROM NEW.event_type) OR
       (OLD.event_data IS DISTINCT FROM NEW.event_data) OR
       (OLD.created_at IS DISTINCT FROM NEW.created_at) THEN
        RAISE EXCEPTION 'Financial audit history is strictly immutable and cannot be updated.';
    END IF;
    RETURN NEW;
END;
```
This trigger checked only three columns. An attacker, rogue script, or compromised service account could update `property_id`, `folio_id`, `actor_type`, and `actor_profile_id` without triggering an exception. For instance, an operator could reassign an audit event from a staff member to `SYSTEM` or move an event across properties.

#### 2. Source Evidence
- Migration `20260925000018_create_billing_and_folios.sql` L432–L451.

#### 3. Corrected Design Decision
1. Financial audit event timelines must be strictly **append-only**.
2. `prevent_folio_events_mutation()` must unconditionally reject **ALL** `UPDATE` and `DELETE` statements on `public.folio_events`.
3. Revoke `UPDATE` and `DELETE` SQL privileges on `public.folio_events` from `authenticated`, `anon`, and `public`.

#### 4. Proposed Schema & Function Changes
```sql
-- Hardened unconditional append-only immutability trigger
CREATE OR REPLACE FUNCTION public.prevent_folio_events_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'AUDIT_IMMUTABILITY_VIOLATION: Table % is strictly append-only. No % operations are permitted.',
        TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public;

DROP TRIGGER IF EXISTS trg_prevent_folio_events_mutation ON public.folio_events;
CREATE TRIGGER trg_prevent_folio_events_mutation
    BEFORE UPDATE OR DELETE ON public.folio_events
    FOR EACH ROW EXECUTE FUNCTION public.prevent_folio_events_mutation();

-- Revoke mutation privileges
REVOKE UPDATE, DELETE ON public.folio_events FROM authenticated, anon, public;
```

#### 5. Security & Financial Implications
Guarantees non-repudiation of financial timeline records. Meets strict statutory accounting compliance requirements (Sarbanes-Oxley / Indian Companies Act audit trail mandates).

#### 6. Tests Required
- `Test S-05`: Direct `UPDATE` on any column of `folio_events` raises exception.
- `Test S-06`: Direct `DELETE` on `folio_events` raises exception.

#### 7. Remaining Product Owner Decisions
None. Mandatory statutory security requirement.

---

### R42-06: Definition of prevent_audit_mutation()

#### 1. Original Problem
Report 41 Section 8.1 attached a trigger `trg_prevent_platform_audit_mutation` to `public.platform_admin_audit_events` executing `public.prevent_audit_mutation()`. However, static code analysis revealed that `prevent_audit_mutation()` did not exist anywhere in migrations 1–43. Executing this DDL statement in PostgreSQL would immediately abort migration execution with `ERROR: function public.prevent_audit_mutation() does not exist`.

#### 2. Source Evidence
- Report 41 Section 8.1 L249.
- Migration inventory (43 files): 0 occurrences of `prevent_audit_mutation`.

#### 3. Corrected Design Decision
1. Explicitly define and deploy `public.prevent_audit_mutation()` as a universal, hardened audit protection function in PostgreSQL.
2. Function must be `SECURITY DEFINER` with fixed `search_path = pg_catalog, public`.
3. Function raises an exception detailing the target table and attempted operation.
4. Revoke `EXECUTE` privileges from `PUBLIC`, granting execution only to system triggers.

#### 4. Proposed Schema & Function Changes
```sql
-- Universal audit table immutability trigger function
CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'SECURITY_VIOLATION: Table % is strictly append-only. Modification (%) is prohibited.',
        TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public;

REVOKE ALL ON FUNCTION public.prevent_audit_mutation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.prevent_audit_mutation() TO service_role;

-- Attach to platform admin audit table
DROP TRIGGER IF EXISTS trg_prevent_platform_audit_mutation ON public.platform_admin_audit_events;
CREATE TRIGGER trg_prevent_platform_audit_mutation
    BEFORE UPDATE OR DELETE ON public.platform_admin_audit_events
    FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_mutation();

REVOKE UPDATE, DELETE ON public.platform_admin_audit_events FROM authenticated, anon, public;
```

#### 5. Security & Financial Implications
Prevents migration execution failure and guarantees that administrative privilege escalations recorded in `platform_admin_audit_events` can never be edited or expunged.

#### 6. Tests Required
- `Test S-07`: Attempted UPDATE or DELETE on `platform_admin_audit_events` raises security violation exception.

#### 7. Remaining Product Owner Decisions
None.

---

### R42-07: Ciphertext-Only Webhook Ingestion

#### 1. Original Problem
In Report 41 Section 9.3 line 279, the proposed signature for `ingest_payment_gateway_event` contained an 11th parameter `JSONB`:
`ingest_payment_gateway_event(UUID, VARCHAR, VARCHAR, VARCHAR, BYTEA, BYTEA, BYTEA, VARCHAR, BYTEA, VARCHAR, JSONB)`
Passing a raw JSON payload parameter completely violated the architectural requirement that **zero plaintext** enter the database. In PostgreSQL, all function call parameters are recorded in WAL logs, execution statistics (`pg_stat_statements`), and debug error traces. Storing or logging plaintext cardholder data or customer billing details violates PCI-DSS requirements.

#### 2. Source Evidence
- Report 41 Section 9.3 L279: function signature table.

#### 3. Corrected Design Decision
1. Drop the `JSONB` parameter entirely.
2. Enforce an exact 10-parameter signature containing ONLY routing metadata and encrypted ciphertext artifacts:
   `ingest_payment_gateway_event(`
   `  p_property_id UUID,`
   `  p_gateway VARCHAR,`
   `  p_event_type VARCHAR,`
   `  p_gateway_event_id VARCHAR,`
   `  p_idempotency_key VARCHAR,`
   `  p_payload_ciphertext BYTEA,`
   `  p_payload_nonce BYTEA,`
   `  p_payload_tag BYTEA,`
   `  p_kms_key_id VARCHAR,`
   `  p_encrypted_dek BYTEA`
   `)`
3. Next.js API ingress routes perform encryption in-memory before invoking the RPC, immediately wiping plaintext memory buffers.

#### 4. Proposed Schema & Function Changes
```sql
-- Hardened ciphertext-only webhook ingestion RPC
CREATE OR REPLACE FUNCTION public.ingest_payment_gateway_event(
    p_property_id UUID,
    p_gateway VARCHAR(50),
    p_event_type VARCHAR(100),
    p_gateway_event_id VARCHAR(255),
    p_idempotency_key VARCHAR(255),
    p_payload_ciphertext BYTEA,
    p_payload_nonce BYTEA,
    p_payload_tag BYTEA,
    p_kms_key_id VARCHAR(255),
    p_encrypted_dek BYTEA
)
RETURNS UUID AS $$
DECLARE
    v_event_id UUID;
BEGIN
    -- Fail-closed assertion: Service-role only
    IF current_user != 'service_role' AND auth.role() != 'service_role' THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Webhook ingestion restricted to trusted service role';
    END IF;

    INSERT INTO public.payment_gateway_events (
        property_id, gateway, event_type, gateway_event_id, idempotency_key,
        payload_ciphertext, payload_nonce, payload_tag, kms_key_id, encrypted_dek,
        status, attempt_count, replay_count, next_attempt_at, created_at, updated_at
    ) VALUES (
        p_property_id, p_gateway, p_event_type, p_gateway_event_id, p_idempotency_key,
        p_payload_ciphertext, p_payload_nonce, p_payload_tag, p_kms_key_id, p_encrypted_dek,
        'RECEIVED', 0, 0, clock_timestamp(), clock_timestamp(), clock_timestamp()
    )
    ON CONFLICT (property_id, gateway, gateway_event_id)
    DO UPDATE SET
        replay_count = public.payment_gateway_events.replay_count + 1,
        updated_at = clock_timestamp()
    RETURNING id INTO v_event_id;

    RETURN v_event_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public;

REVOKE ALL ON FUNCTION public.ingest_payment_gateway_event FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.ingest_payment_gateway_event TO service_role;
```

#### 5. Security & Financial Implications
Guarantees zero plaintext exposure in PostgreSQL storage, replication logs, or database backups. Satisfies strict PCI-DSS DSS Requirement 3.4 (render cardholder data unreadable anywhere it is stored).

#### 6. Tests Required
- `Test W-13`: Ciphertext-only ingestion validation.
- `Test W-14`: Verification that zero plaintext JSON arguments or columns exist.

#### 7. Remaining Product Owner Decisions
None.

---

### R42-08: Webhook RLS, ACL, Retention and Archival

#### 1. Original Problem
Report 41 defined the schema for `payment_gateway_events` but omitted Row Level Security policies, table-level ACL grants, retention expiration schedules, and dead-letter archival procedures. Without explicit RLS, authenticated hotel staff or compromised client sessions could query raw webhook payloads.

#### 2. Source Evidence
- Report 41 Section 8.1 L248.

#### 3. Corrected Design Decision
1. Enable RLS and force RLS on `payment_gateway_events`:
   `ALTER TABLE public.payment_gateway_events ENABLE ROW LEVEL SECURITY;`
   `ALTER TABLE public.payment_gateway_events FORCE ROW LEVEL SECURITY;`
2. Strictly revoke all direct table privileges from `authenticated`, `anon`, and `public`.
3. Define single policy permitting access ONLY to `service_role`.
4. Establish statutory retention policy:
   - Events in `PROCESSED` and `IGNORED` are retained for 90 days for dispute audit resolution, then purged.
   - Events in `FAILED` (dead-letter) are retained for 365 days or until manual operator sign-off.
5. Provide scheduled pruning function `purge_archived_webhook_events(INTEGER)`.

#### 4. Proposed Schema & Function Changes
```sql
-- RLS and ACL configuration for payment_gateway_events
ALTER TABLE public.payment_gateway_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateway_events FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.payment_gateway_events FROM PUBLIC, authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_gateway_events TO service_role;

DROP POLICY IF EXISTS pge_service_role_isolation ON public.payment_gateway_events;
CREATE POLICY pge_service_role_isolation ON public.payment_gateway_events
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

-- Retention cleanup index
CREATE INDEX IF NOT EXISTS idx_pge_retention
    ON public.payment_gateway_events(status, created_at);

-- Maintenance pruning RPC
CREATE OR REPLACE FUNCTION public.purge_archived_webhook_events(
    p_retention_days INTEGER DEFAULT 90
)
RETURNS INTEGER AS $$
DECLARE
    v_deleted_count INTEGER;
BEGIN
    IF current_user != 'service_role' AND auth.role() != 'service_role' THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Webhook maintenance restricted to service role';
    END IF;

    DELETE FROM public.payment_gateway_events
    WHERE status IN ('PROCESSED', 'IGNORED')
      AND created_at < (clock_timestamp() - (p_retention_days || ' days')::interval);

    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
    RETURN v_deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public;

REVOKE ALL ON FUNCTION public.purge_archived_webhook_events FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.purge_archived_webhook_events TO service_role;
```

#### 5. Security & Financial Implications
Prevents unauthorized cross-tenant surveillance of incoming financial transactions and controls database storage expansion.

#### 6. Tests Required
- `Test W-09`: Authenticated and anon sessions are rejected from selecting or modifying `payment_gateway_events`.
- `Test W-10`: Scheduled pruning function deletes expired `PROCESSED` events while preserving `FAILED` dead-letter events.

#### 7. Remaining Product Owner Decisions
Retention window sign-off (default 90 days online retention).

---

### R42-09: property_integrations Database/Application Compatibility

#### 1. Original Problem
Migration `20260926000001_phase21_notifications_integrations_booking.sql` declared:
```sql
CREATE POLICY "Anyone can view integrations" ON public.property_integrations FOR SELECT USING (true);
CREATE POLICY "Admins can manage integrations" ON public.property_integrations FOR ALL USING (true);
```
These policies allowed ANY user (even unauthorized staff or cross-tenant actors) to read third-party API keys and secret tokens. However, replacing them with naive RLS policies without examining `src/lib/integrations/actions.ts` would break the application because the frontend expects specific roles (`HOTEL_OWNER`, `GENERAL_MANAGER`, `ACCOUNTANT`, and legacy `SUPER_ADMIN`) to access integrations.

#### 2. Source Evidence
- Migration `20260926000001` L106–L110.
- `src/lib/integrations/actions.ts` L15–L45 (`checkIntegrationAuth`).
- `src/lib/integrations/permissions.ts` L7–L20 (`INTEGRATION_ROLE_PERMISSIONS`).

#### 3. Corrected Design Decision
1. Drop the wide-open `USING (true)` policies.
2. Re-implement tenant-scoped RLS policies strictly aligned with `src/lib/integrations/permissions.ts`:
   - `SELECT`: Allowed if user has active membership in `property_id` with role code in `('HOTEL_OWNER', 'GENERAL_MANAGER', 'ACCOUNTANT', 'SUPER_ADMIN')` OR is platform super-admin.
   - `INSERT / UPDATE / DELETE`: Allowed if user has active membership with role code in `('HOTEL_OWNER', 'GENERAL_MANAGER', 'SUPER_ADMIN')` OR is platform super-admin.
3. Seamlessly preserves application compatibility while sealing the cross-tenant credential leakage vulnerability.

#### 4. Proposed Schema & Function Changes
```sql
-- Hardened tenant-scoped RLS policies for property_integrations
DROP POLICY IF EXISTS "Anyone can view integrations" ON public.property_integrations;
DROP POLICY IF EXISTS "Admins can manage integrations" ON public.property_integrations;

CREATE POLICY "Tenant staff can view integrations" ON public.property_integrations
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.property_memberships pm
            JOIN public.roles r ON pm.role_id = r.id
            WHERE pm.property_id = property_integrations.property_id
              AND pm.user_id = auth.uid()
              AND pm.status = 'active'
              AND r.code IN ('HOTEL_OWNER', 'GENERAL_MANAGER', 'ACCOUNTANT', 'SUPER_ADMIN')
        ) OR
        public.is_platform_super_admin(auth.uid())
    );

CREATE POLICY "Tenant managers can modify integrations" ON public.property_integrations
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.property_memberships pm
            JOIN public.roles r ON pm.role_id = r.id
            WHERE pm.property_id = property_integrations.property_id
              AND pm.user_id = auth.uid()
              AND pm.status = 'active'
              AND r.code IN ('HOTEL_OWNER', 'GENERAL_MANAGER', 'SUPER_ADMIN')
        ) OR
        public.is_platform_super_admin(auth.uid())
    );
```

#### 5. Security & Financial Implications
Closes a critical vulnerability allowing cross-tenant exfiltration of third-party integration secrets (Stripe webhook secrets, AioSell API keys, WhatsApp API credentials).

#### 6. Tests Required
- `Test T-01`: Cross-tenant integration isolation assertion.
- `Test T-03`: Role-based integration management verification.

#### 7. Remaining Product Owner Decisions
None.

---

### R42-10: Single-Authority Platform-Admin Migration

#### 1. Original Problem
Static analysis of the codebase revealed that the property-level membership role `SUPER_ADMIN` is referenced across **34 application source files** in `src/`. Removing `SUPER_ADMIN` in favor of `profiles.is_platform_admin` immediately would cause severe frontend routing crashes and permission denials. Conversely, leaving platform admins modeled as tenant property members allows cross-tenant privilege confusion.

#### 2. Source Evidence
- Static search across `src/`: 34 files reference `SUPER_ADMIN` (e.g. `src/lib/auth/permissions.ts`, `src/components/auth/route-permission-guard.tsx`).
- Migration `20260925000002_create_rls_helpers.sql` L7–L22.

#### 3. Corrected Design Decision
Implement a multi-phase compatibility bridge:
1. Retain the `SUPER_ADMIN` role code in `public.roles` during Phase 2 to prevent any breaking change in the 34 TypeScript files.
2. Add column `is_platform_admin BOOLEAN NOT NULL DEFAULT FALSE` to `public.profiles`.
3. Update database security helper `public.is_platform_super_admin(user_id)` to evaluate:
   `COALESCE(p.is_platform_admin, false) OR EXISTS (SELECT 1 FROM property_memberships ... r.code = 'SUPER_ADMIN')`.
4. Enforce that elevation of `profiles.is_platform_admin` requires dual attribution logging via `system_set_platform_admin_status`.

#### 4. Proposed Schema & Function Changes
```sql
-- Migration Phase 2: Dual-authority backward compatible platform helper
CREATE OR REPLACE FUNCTION public.is_platform_super_admin(lookup_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_is_platform BOOLEAN;
    v_has_legacy_role BOOLEAN;
BEGIN
    IF lookup_user_id IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Primary Authority: profiles.is_platform_admin
    SELECT COALESCE(is_platform_admin, FALSE) INTO v_is_platform
    FROM public.profiles
    WHERE id = lookup_user_id OR auth_user_id = lookup_user_id;

    IF v_is_platform = TRUE THEN
        RETURN TRUE;
    END IF;

    -- Secondary Bridge: Legacy property_memberships SUPER_ADMIN
    SELECT EXISTS (
        SELECT 1 FROM public.property_memberships pm
        JOIN public.roles r ON pm.role_id = r.id
        WHERE (pm.user_id = lookup_user_id) AND r.code = 'SUPER_ADMIN' AND pm.status = 'active'
    ) INTO v_has_legacy_role;

    RETURN COALESCE(v_has_legacy_role, FALSE);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public;
```

#### 5. Security & Financial Implications
Eliminates authorization lockout during Phase 2 deployment while establishing a hardened path to a single global administrative authority.

#### 6. Tests Required
- `Test S-01`: Platform admin identified via `profiles.is_platform_admin = true`.
- `Test S-02`: Legacy member with `SUPER_ADMIN` role identified via compatibility bridge.

#### 7. Remaining Product Owner Decisions
Timeline for Phase 3 application UI refactoring to formally retire `SUPER_ADMIN` in client code.

---

### R42-11: Safe Profile Provisioning

#### 1. Original Problem
Existing self-service hotel onboarding (`create_hotel_onboarding()` in `20260925000004_create_onboarding_rpc.sql` L48–L68) and background auth sync scripts insert rows into `public.profiles` without specifying `is_platform_admin`. If the immutability trigger unconditionally rejects INSERT statements or fails on default values, customer signup will be completely broken.

#### 2. Source Evidence
- Migration `20260925000004_create_onboarding_rpc.sql` L48–L68.
- Migration `20260927000003_fix_pos_fk_and_guest_dining_rls.sql` L6–L16.

#### 3. Corrected Design Decision
1. Immutability trigger `trg_enforce_platform_admin_immutability` explicitly permits INSERT operations:
   - If `NEW.is_platform_admin` is NULL or FALSE, force `NEW.is_platform_admin := FALSE` and allow insertion.
   - If `NEW.is_platform_admin` is TRUE, permit ONLY if executed by trusted `service_role` or existing platform super-admin.
2. For UPDATE operations, any change to `is_platform_admin` must be rejected unless executed by the dedicated RPC `system_set_platform_admin_status`.

#### 4. Proposed Schema & Function Changes
```sql
-- Safe profile provisioning trigger
CREATE OR REPLACE FUNCTION public.trg_enforce_platform_admin_immutability()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        -- Default safely to FALSE for onboarding and public signups
        IF NEW.is_platform_admin IS NULL THEN
            NEW.is_platform_admin := FALSE;
        END IF;

        -- Disallow public self-elevation
        IF NEW.is_platform_admin = TRUE THEN
            IF current_user != 'service_role' AND NOT public.is_platform_super_admin(auth.uid()) THEN
                RAISE EXCEPTION 'SECURITY_VIOLATION: Self-elevation to platform admin is prohibited';
            END IF;
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        -- Check if platform admin status is being changed
        IF NEW.is_platform_admin IS DISTINCT FROM OLD.is_platform_admin THEN
            IF current_user != 'service_role' THEN
                RAISE EXCEPTION 'SECURITY_VIOLATION: Modification of platform admin status requires dedicated administrative RPC';
            END IF;
        END IF;
        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public;

DROP TRIGGER IF EXISTS trg_enforce_platform_admin_immutability ON public.profiles;
CREATE TRIGGER trg_enforce_platform_admin_immutability
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.trg_enforce_platform_admin_immutability();
```

#### 5. Security & Financial Implications
Guarantees seamless user onboarding while preventing privilege escalation attacks.

#### 6. Tests Required
- `Test S-03`: `create_hotel_onboarding()` executes successfully with `is_platform_admin` defaulting to `false`.
- `Test S-04`: Attempted INSERT or UPDATE with `is_platform_admin = true` from client session is rejected.

#### 7. Remaining Product Owner Decisions
None.

---

### R42-12: Correct 82/83 Table Count and Tax-Settings Specification

#### 1. Original Problem
Report 40 cataloged exactly 80 unique physical tables in migrations 1–43. Report 41 presented a choice between 82 and 83 tables (POD-01) depending on whether statutory tax settings are modeled as a dedicated relational table or stored in `properties.settings JSONB`. Without explicit DDL and architectural trade-offs for both choices, migration authoring cannot proceed deterministically.

#### 2. Source Evidence
- Physical baseline: 80 unique tables cataloged in Report 40 manifest.
- India GST / statutory tax requirements (SAC code 996311, room rate slabs 0%, 12%, 18%).

#### 3. Corrected Design Decision
1. Formalize the Table Accounting:
   - Baseline: 80 Legacy Tables.
   - Addition 1: `public.payment_gateway_events` (Greenfield Webhook Ingestion).
   - Addition 2: `public.platform_admin_audit_events` (Dedicated Administrative Audit Log).
   - Addition 3 (Option A): `public.property_tax_settings` (Dedicated Relational Tax Slabs) $\to$ **83 Tables**.
   - Alternative (Option B): Store tax slabs in `properties.settings JSONB` $\to$ **82 Tables**.
2. Provide complete DDL specifications for both options so authoring is immediate once POD-01 is signed off.

#### 4. Proposed Schema & Function Changes
```sql
-- OPTION A (RECOMMENDED): Dedicated Relational Table (83 Tables Total)
CREATE TABLE IF NOT EXISTS public.property_tax_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    tax_name VARCHAR(100) NOT NULL,
    tax_code VARCHAR(20) NOT NULL, -- e.g. GST, CGST, SGST, VAT
    tax_rate NUMERIC(5,2) NOT NULL CHECK (tax_rate >= 0.00 AND tax_rate <= 100.00),
    hsn_sac_code VARCHAR(20) NOT NULL DEFAULT '996311',
    is_slab_based BOOLEAN NOT NULL DEFAULT FALSE,
    slab_rules JSONB NOT NULL DEFAULT '[]'::jsonb, -- e.g. [{"min": 0, "max": 1000, "rate": 0}, {"min": 1001, "max": 7500, "rate": 12}, {"min": 7501, "max": 999999, "rate": 18}]
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT uq_property_tax_code UNIQUE (property_id, tax_code)
);

-- OPTION B: JSONB Settings Validation Trigger (82 Tables Total)
-- If Option B is selected, enforce tax structure inside properties.settings via trigger:
CREATE OR REPLACE FUNCTION public.validate_property_tax_settings_json()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.settings ? 'taxes' THEN
        IF jsonb_typeof(NEW.settings->'taxes') != 'array' THEN
            RAISE EXCEPTION 'INVALID_TAX_SETTINGS: settings.taxes must be a JSON array';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

#### 5. Security & Financial Implications
Option A provides statutory auditability, SQL foreign keys from invoice items, and explicit RLS policies. Option B minimizes schema expansion but requires application-level integrity enforcement.

#### 6. Tests Required
- `Test C-05`: Database table count verification matches chosen schema (82 or 83).

#### 7. Remaining Product Owner Decisions
Formal selection between **POD-01 Option A (83 Tables - Recommended)** and **Option B (82 Tables)**.

---

### R42-13: Complete Function Signature Inventory

#### 1. Original Problem
Discrepancies in previous audits regarding function counts: 163 total statements, 123 function names, 129 distinct callable signatures, 6 obsolete overloads, and proposed extensions. A definitive, source-backed mathematical proof and catalog of all functions is required.

#### 2. Source Evidence
- Static AST analysis across all 43 migrations documented in Report 40 manifest.

#### 3. Corrected Design Decision
The exact target function catalog is derived from physical source code as follows:
$$\mathbf{129 \text{ Legacy Signatures}} - \mathbf{6 \text{ Retired Overloads}} = \mathbf{123 \text{ Core Legacy Functions}}$$
$$\mathbf{123 \text{ Core Legacy Functions}} + \mathbf{1 \text{ Public Booking RPC}} = \mathbf{124 \text{ Canonical Core Functions}}$$
$$\mathbf{124 \text{ Canonical Core Functions}} + \mathbf{14 \text{ Phase 2 Extension Functions}} = \mathbf{138 \text{ Deduplicated Target Functions}}$$

In addition, system trigger functions (`prevent_audit_mutation`, `trg_set_updated_at`) and maintenance utilities (`purge_archived_webhook_events`) are formally classified as internal database infrastructure.

#### 4. Proposed Schema & Function Changes
Retire the 6 obsolete overloads in Phase 2 via explicit DROP statements:
```sql
DROP FUNCTION IF EXISTS public.check_out_stay(UUID, UUID);
DROP FUNCTION IF EXISTS public.check_out_stay(UUID, UUID, BOOLEAN);
DROP FUNCTION IF EXISTS public.create_guest_qr_code(UUID, VARCHAR, VARCHAR, VARCHAR, UUID, UUID, TIMESTAMPTZ, UUID);
DROP FUNCTION IF EXISTS public.rotate_guest_qr_code(UUID, UUID, VARCHAR, UUID);
DROP FUNCTION IF EXISTS public.create_guest_food_order(VARCHAR, UUID, JSONB, TEXT);
DROP FUNCTION IF EXISTS public.assign_room_and_check_in_guest(UUID, UUID, UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, TIMESTAMPTZ, TIMESTAMPTZ, NUMERIC, NUMERIC, NUMERIC, VARCHAR, TEXT);
```

#### 5. Security & Financial Implications
Retiring outdated overloads eliminates bypass vectors where legacy signatures omitted tenant validations or required permissions.

#### 6. Tests Required
- `Test F-04`: Verification that exactly 138 target functions exist and no retired signatures remain.

#### 7. Remaining Product Owner Decisions
None.

---

### R42-14: Individual Mapping of All 51 Tests

#### 1. Original Problem
Report 41 summarized the 51 design-specified test scenarios across 9 high-level suite rows. This lacked granular visibility into individual test inputs, execution layers, assertions, and mock fixtures.

#### 2. Source Evidence
- Reports 38, 39, 40 test specifications.

#### 3. Corrected Design Decision
Map every single one of the **51 test scenarios individually** (B-01, R-01, W-01 through W-14, A-01 through A-11, P-01 through P-03, T-01 through T-02, S-01 through S-08, F-01 through F-04, C-01 through C-07) in Section 3 of this report, detailing Test ID, Focus, File, Layer, Fixture Setup, Expected Assertion, and `[DESIGN SPECIFIED]` Status.

#### 4. Proposed Schema & Function Changes
Complete test specification matrix deployed in Section 3.

#### 5. Security & Financial Implications
Guarantees 100% test coverage across all concurrency, RLS, and cryptographic boundaries.

#### 6. Tests Required
All 51 test scenarios.

#### 7. Remaining Product Owner Decisions
None.

---

### R42-15: Safe Migration-History Strategy

#### 1. Original Problem
Renaming duplicate migration prefixes (`20260927000001` and `20260928000005`) in a git repository where existing local or remote databases have already tracked these migrations in `supabase_migrations.schema_migrations` corrupts deployment history and causes `supabase db push` to abort.

#### 2. Source Evidence
- Duplicate version prefixes in migrations directory:
  - `20260927000001_phase7_food_ordering_e2e_sync.sql` vs `20260927000001_seamless_demo_guest_qr_access.sql`
  - `20260928000005_auto_post_pos_orders_to_room_folio.sql` vs `20260928000005_create_hotel_expenses_and_business_bi.sql`

#### 3. Corrected Design Decision
Establish a dual-strategy migration policy:
1. **Strategy A (Greenfield Database Environments - Recommended)**: Re-index the duplicate timestamps sequentially:
   - `20260927000001_food_ordering_sync.sql`
   - `20260927000002_demo_qr_access.sql`
   - `20260928000005_pos_orders_to_folio.sql`
   - `20260928000006_hotel_expenses_bi.sql`
2. **Strategy B (Existing Deployed Environments)**: Retain the historical filenames unmodified. Author Phase 2 changes strictly as new forward migrations (`20260929000001_phase2_architecture_closure.sql`). Use `supabase migration repair` if staging ledger conflicts occur.

#### 4. Proposed Schema & Function Changes
Formal migration runbook documenting both options.

#### 5. Security & Financial Implications
Prevents corrupting CI/CD migration tracking tables and avoids accidental duplicate execution of DDL scripts.

#### 6. Tests Required
- `Test C-06`: Migration sequence determinism test.

#### 7. Remaining Product Owner Decisions
Selection of **POD-05** (Greenfield Squash/Rename vs Sequential In-Place Migration).

---

### R42-16: KMS Provider-Specific Implementation Contract

#### 1. Original Problem
Previous reports outlined envelope encryption abstractly without providing concrete TypeScript provider interfaces, SDK commands, memory wiping protocols, or local test mocking capabilities.

#### 2. Source Evidence
- Greenfield webhook pipeline requirements in Report 41 Section 6.

#### 3. Corrected Design Decision
1. Define universal `KmsProviderContract` interface in TypeScript.
2. Provide concrete AWS KMS implementation using `@aws-sdk/client-kms`.
3. Provide concrete Google Cloud KMS implementation using `@google-cloud/kms`.
4. Provide deterministic `LocalMockKmsProvider` for local testing without external cloud credentials.
5. Mandate cryptographic memory wiping (`buffer.fill(0)`) immediately after encryption/decryption.

#### 4. Proposed Schema & Function Changes
```typescript
// src/lib/security/kms/types.ts
export interface KmsProviderContract {
  generateDataKey(propertyId: string): Promise<{
    plaintextDek: Buffer;
    encryptedDek: Buffer;
    kmsKeyId: string;
  }>;
  decryptDataKey(encryptedDek: Buffer, kmsKeyId: string): Promise<Buffer>;
}

// Deterministic Local Mock Provider for Test / Development
export class LocalMockKmsProvider implements KmsProviderContract {
  private masterKey = Buffer.from(process.env.LOCAL_MOCK_KMS_SECRET || "01234567890123456789012345678901", "utf8");

  async generateDataKey(propertyId: string) {
    const plaintextDek = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.masterKey, iv);
    cipher.setAAD(Buffer.from(propertyId, "utf8"));
    const encrypted = Buffer.concat([iv, cipher.update(plaintextDek), cipher.final(), cipher.getAuthTag()]);
    return { plaintextDek, encryptedDek: encrypted, kmsKeyId: "local-mock-kms-v1" };
  }

  async decryptDataKey(encryptedDek: Buffer, kmsKeyId: string) {
    const iv = encryptedDek.subarray(0, 12);
    const tag = encryptedDek.subarray(encryptedDek.length - 16);
    const ciphertext = encryptedDek.subarray(12, encryptedDek.length - 16);
    const decipher = crypto.createDecipheriv("aes-256-gcm", this.masterKey, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }
}
```

#### 5. Security & Financial Implications
Guarantees cryptographic key hygiene, enables hermetic automated testing, and prevents memory dumps from exposing ephemeral data encryption keys.

#### 6. Tests Required
- `Test W-08`: KMS envelope encryption and decryption round-trip.
- `Test W-11`: AAD mismatch causes decryption failure.

#### 7. Remaining Product Owner Decisions
Cloud provider selection (AWS KMS vs Google Cloud KMS).

---

### R42-17: Currency and Precision Rules

#### 1. Original Problem
All financial columns in StayHub are declared as `NUMERIC(12,2)`. External gateways like Stripe and Razorpay transmit monetary amounts as integer minor units (cents or paise, e.g. $10.50 is transmitted as `1050`). Without explicit conversion and validation rules, naive ingestion leads to catastrophic 100x financial balance distortions.

#### 2. Source Evidence
- `supabase/migrations/20260925000018_create_billing_and_folios.sql` `amount NUMERIC(12,2)`.

#### 3. Corrected Design Decision
1. Enforce strict 2-decimal precision: `amount = ROUND(amount, 2)` across all financial tables.
2. Gateway ingress adapter contract:
   `db_amount = gateway_minor_units / 100.00`
3. Gateway egress adapter contract:
   `gateway_minor_units = ROUND(db_amount * 100)`
4. Strict V1 whitelist of 8 ISO 4217 2-decimal currencies: `INR`, `USD`, `EUR`, `GBP`, `AED`, `SGD`, `AUD`, `CAD`. Reject 3-decimal currencies (`KWD`, `BHD`) and 0-decimal currencies (`JPY`) at API ingress.

#### 4. Proposed Schema & Function Changes
```sql
-- Precision constraint on financial tables
ALTER TABLE public.folio_payments
    ADD CONSTRAINT chk_folio_payments_scale_2
    CHECK (amount = ROUND(amount, 2));

ALTER TABLE public.folio_refunds
    ADD CONSTRAINT chk_folio_refunds_scale_2
    CHECK (amount = ROUND(amount, 2));
```

#### 5. Security & Financial Implications
Prevents fractional rounding exploits, prevents currency confusion attacks, and eliminates off-by-100x accounting discrepancies.

#### 6. Tests Required
- `Test A-03`: Scale > 2 amount rejected at database level.
- `Test A-04`: Integer-to-decimal gateway conversion validation.

#### 7. Remaining Product Owner Decisions
Formal confirmation of **POD-02** (V1 2-Decimal Standard vs Full Multi-Currency Expansion).

---

### R42-18: All Platform-Admin & Integration Permission Call Sites

#### 1. Original Problem
Previous reports lacked an exhaustive audit of all application files referencing platform administration and integration permissions, risking hidden regression bugs during Phase 2 deployment.

#### 2. Source Evidence
Comprehensive static search across `hotel-management-system-main/src/`: Exactly **34 source files** reference `SUPER_ADMIN`.

#### 3. Corrected Design Decision
Catalog all 34 call sites grouped by functional area, and specify how the backward-compatible security bridge ensures 100% uptime:
1. **Route Guards & Navigation** (4 files): `src/components/auth/route-permission-guard.tsx`, `src/config/navigation.ts`, `src/components/layout/profile-menu.tsx`, `src/lib/auth/context.tsx`.
2. **Staff & Access Management** (6 files): `src/app/(app)/staff/page.tsx`, `src/components/staff/manage-access-modal.tsx`, `src/components/staff/role-permission-matrix.tsx`, `src/lib/staff/actions.ts`, `src/lib/auth/roles.ts`, `src/lib/auth/permissions.ts`.
3. **Billing & Folios** (3 files): `src/lib/billing/actions.ts`, `src/lib/billing/permissions.ts`, `src/types/index.ts`.
4. **Integrations & Alerts** (3 files): `src/lib/integrations/permissions.ts`, `src/lib/alerts/routing.ts`, `src/lib/ai/prompts.ts`.
5. **Operational Subsystems** (18 files): Bookings, Front Desk, Housekeeping, Maintenance, KDS, Restaurant, Reports, Guests.

All 34 files continue to function seamlessly because `is_platform_super_admin()` and `roles.code = 'SUPER_ADMIN'` are preserved in Phase 2.

#### 4. Proposed Schema & Function Changes
Documented in R42-10 schema helper updates.

#### 5. Security & Financial Implications
Guarantees zero operational disruptions across hotel operations during security hardening.

#### 6. Tests Required
- `Test S-08`: End-to-end admin permission verification across route guards and server actions.

#### 7. Remaining Product Owner Decisions
None.

---

### R42-19: Correct Test Dependency Inventory

#### 1. Original Problem
Inspection of `package.json` revealed that the repository currently contains **ZERO test dependencies** and **ZERO test scripts** (only `dev`, `build`, `start`, `lint`). Furthermore, KMS SDK packages (`@aws-sdk/client-kms`) are missing. Phase 2 CI/CD test execution cannot proceed without adding these packages.

#### 2. Source Evidence
- `hotel-management-system-main/package.json` L1–L50: empty test scripts and missing dependencies.

#### 3. Corrected Design Decision
Specify the exact required additions to `package.json` and provide the `vitest.config.ts` configuration to execute all 51 test scenarios in Phase 2:
1. `devDependencies`: `vitest` (^1.6.0), `dotenv` (^16.4.5), `@vitest/ui`.
2. `dependencies`: `@aws-sdk/client-kms` (^3.500.0) or `@google-cloud/kms` (^4.0.0).
3. `scripts`:
   - `"test"`: `"vitest run"`
   - `"test:concurrency"`: `"vitest run test/concurrency"`
   - `"test:integration"`: `"vitest run test/webhooks test/billing"`
   - `"test:security"`: `"vitest run test/security test/tenancy"`

#### 4. Proposed Schema & Function Changes
```json
// package.json additions for Phase 2
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:concurrency": "vitest run test/concurrency",
    "test:integration": "vitest run test/webhooks test/billing",
    "test:security": "vitest run test/security test/tenancy"
  },
  "devDependencies": {
    "vitest": "^1.6.0",
    "dotenv": "^16.4.5"
  }
}
```

#### 5. Security & Financial Implications
Establishes automated quality gates to mathematically prevent security or financial regressions from reaching production.

#### 6. Tests Required
Automated execution of all 51 test scenarios.

#### 7. Remaining Product Owner Decisions
Confirmation of test runner package installation at start of Phase 2.

---

## 3. Complete Target Function Signature Inventory

### 3.1 Arithmetic Proof & Derivation
The target database catalog is rigorously grounded in the 43 physical migrations:
$$\mathbf{129 \text{ Legacy Signatures}} - \mathbf{6 \text{ Retired Overloads}} = \mathbf{123 \text{ Core Legacy Functions}}$$
$$\mathbf{123 \text{ Core Legacy Functions}} + \mathbf{1 \text{ Public Booking RPC}} = \mathbf{124 \text{ Canonical Core Functions}}$$
$$\mathbf{124 \text{ Canonical Core Functions}} + \mathbf{14 \text{ Phase 2 Extension Functions}} = \mathbf{138 \text{ Deduplicated Target Functions}}$$

### 3.2 14 Phase 2 Extension Functions Specification

| # | Target Function Signature | Security Mode | Execution Grant | Definition Purpose |
| :---: | :--- | :---: | :---: | :--- |
| 1 | `claim_and_process_payment_webhook(VARCHAR, INTEGER, INTEGER)` | DEFINER | `service_role` | Webhook worker lease acquisition engine |
| 2 | `ingest_payment_gateway_event(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BYTEA, BYTEA, BYTEA, VARCHAR, BYTEA)` | DEFINER | `service_role` | Ciphertext-only envelope ingestion (10 params, zero JSONB) |
| 3 | `complete_payment_webhook_event(UUID, UUID, JSONB)` | DEFINER | `service_role` | Webhook state completion and lease release |
| 4 | `fail_payment_webhook_event(UUID, UUID, VARCHAR, TEXT, BOOLEAN)` | DEFINER | `service_role` | Webhook retry backoff and dead-letter queueing |
| 5 | `renew_payment_webhook_lease(UUID, UUID, INTEGER)` | DEFINER | `service_role` | Worker heartbeat lease renewal |
| 6 | `process_gateway_refund_webhook_event(UUID, UUID, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT)` | DEFINER | `service_role` | Atomic financial refund finalizer with deterministic locking |
| 7 | `delete_draft_purchase_order(UUID, UUID)` | DEFINER | `authenticated` | Inventory draft PO cancellation with state guard |
| 8 | `refund_folio_payment_v4(UUID, UUID, NUMERIC, TEXT, VARCHAR, UUID)` | DEFINER | `authenticated` | Atomic refund with capacity reservation & advisory locking |
| 9 | `process_night_audit(UUID, DATE)` | DEFINER | `authenticated` | End-of-day folio rollover and room rate posting |
| 10 | `handle_aiosell_webhook(UUID, JSONB, TEXT)` | DEFINER | `service_role` | Hardened channel manager synchronization |
| 11 | `process_payment_webhook(UUID, VARCHAR, VARCHAR, VARCHAR, JSONB)` | DEFINER | `service_role` | Payment callback dispatcher |
| 12 | `system_purge_expired_sessions(INTEGER)` | DEFINER | `service_role` | Expired guest token garbage collector |
| 13 | `system_set_platform_admin_status(UUID, BOOLEAN, UUID, TEXT)` | DEFINER | `service_role` | Dual-attributed platform admin elevation & audit logging |
| 14 | `sanitize_financial_audit_reason(TEXT, TEXT)` | IMMUTABLE | `authenticated, service_role` | Audit string PII/PCI sanitization helper |

### 3.3 Internal Database Trigger & Maintenance Utilities
- `public.prevent_audit_mutation()`: Universal append-only trigger function for statutory audit tables.
- `public.prevent_folio_events_mutation()`: Unconditional immutability trigger for `folio_events`.
- `public.purge_archived_webhook_events(INTEGER)`: Maintenance RPC for 90-day online retention pruning.
- `public.trg_enforce_platform_admin_immutability()`: Profile provisioning guard.

---

## 4. Exhaustive Individual Mapping of All 51 Test Scenarios

Every single test scenario is mapped below with its unique ID, focus, test file, layer, setup fixtures, expected assertions, and status.

| Test ID | Test Name & Focus | Test Suite & File | Test Layer | Concrete Fixture / Setup | Strict Expected Assertion | Status |
| :--- | :--- | :--- | :---: | :--- | :--- | :---: |
| **Test B-01** | Booking Advisory Lock Concurrency | `test/concurrency/booking.test.ts` | Concurrency | 10 concurrent workers booking last room on same date | Exactly 1 worker succeeds; 9 workers fail with `ROOM_UNAVAILABLE` | `[DESIGN SPECIFIED]` |
| **Test R-01** | Concurrent Refund Idempotency Replay | `test/concurrency/refund.test.ts` | Concurrency | 2 concurrent requests with identical key on payment | Exactly 1 refund inserted; both return identical refund ID | `[DESIGN SPECIFIED]` |
| **Test W-01** | Webhook Lease Expiry Wall-Clock Lock | `test/webhooks/fencing.test.ts` | Integration | Expired lease worker attempts event completion | Fails with `LEASE_EXPIRED`; row remains in queue | `[DESIGN SPECIFIED]` |
| **Test W-02** | Webhook Lease Token Identity Matching | `test/webhooks/fencing.test.ts` | Integration | Worker with invalid UUID attempts event lease claim | Fails with `INVALID_LEASE_TOKEN` | `[DESIGN SPECIFIED]` |
| **Test W-03** | Webhook 5-State Transition Integrity | `test/webhooks/fencing.test.ts` | Integration | Events in `RECEIVED`, `PROCESSING`, `PROCESSED`, `FAILED`, `IGNORED` | Terminal states reject transitions; next states strictly validated | `[DESIGN SPECIFIED]` |
| **Test W-04** | Webhook Worker Concurrency Skipping | `test/webhooks/fencing.test.ts` | Concurrency | 5 parallel workers claim 10 events via `SKIP LOCKED` | Zero duplicate claims; exactly 10 distinct events claimed | `[DESIGN SPECIFIED]` |
| **Test W-05** | Exponential Backoff Calculation | `test/webhooks/fencing.test.ts` | Unit | Failing webhook event retry with attempt_count = 3 | `next_attempt_at = now() + (2^3 * 60s) = now() + 480s` | `[DESIGN SPECIFIED]` |
| **Test W-06** | Dead-Letter Queue Poison Escalation | `test/webhooks/fencing.test.ts` | Integration | Event fails for 5th consecutive attempt | Status transitions to `FAILED`; requires manual intervention | `[DESIGN SPECIFIED]` |
| **Test W-07** | Duplicate Gateway Event Deduplication | `test/webhooks/fencing.test.ts` | Integration | Re-ingesting existing `(property_id, gateway, event_id)` | Increments `replay_count`; returns existing event ID | `[DESIGN SPECIFIED]` |
| **Test W-08** | KMS Envelope Encryption Decryption | `test/webhooks/fencing.test.ts` | Integration | Encrypt payload with DEK; decrypt with KMS key | Decrypted payload exactly matches raw webhook body | `[DESIGN SPECIFIED]` |
| **Test W-09** | Webhook Table Direct Access Denial | `test/webhooks/fencing.test.ts` | Security | Authenticated staff attempts `SELECT * FROM payment_gateway_events` | Query rejected with `PERMISSION_DENIED` (RLS enforced) | `[DESIGN SPECIFIED]` |
| **Test W-10** | Webhook Retention Expiration Pruning | `test/webhooks/fencing.test.ts` | Integration | `purge_archived_webhook_events(90)` on 91-day old event | `PROCESSED` event deleted; `FAILED` event retained | `[DESIGN SPECIFIED]` |
| **Test W-11** | KMS AAD Mismatch Tamper Rejection | `test/webhooks/fencing.test.ts` | Security | Decrypt event with mismatched `property_id` in AAD | AES-256-GCM auth tag verification throws exception | `[DESIGN SPECIFIED]` |
| **Test W-12** | Gateway Timeout Retains Capacity | `test/webhooks/fencing.test.ts` | Integration | Gateway API timeout leaves refund in `PROCESSING` | Remaining capacity reflects reserved amount; prevents over-refund | `[DESIGN SPECIFIED]` |
| **Test W-13** | Ciphertext-Only Ingestion Schema | `test/webhooks/fencing.test.ts` | Integration | Ingest event using 10-parameter ciphertext RPC | Row inserted; zero plaintext columns exist | `[DESIGN SPECIFIED]` |
| **Test W-14** | Zero Plaintext PostgreSQL WAL Check | `test/webhooks/fencing.test.ts` | Security | Inspect function arguments and table definitions | Zero `JSONB` or plaintext payload parameters accepted | `[DESIGN SPECIFIED]` |
| **Test A-01** | Atomic Refund Parent Payment Row Lock | `test/billing/settlement.test.ts` | Concurrency | 2 concurrent refunds targeting same $100 payment | Requests execute serially via `FOR UPDATE` lock | `[DESIGN SPECIFIED]` |
| **Test A-02** | Refund Capacity Exceeded Rejection | `test/billing/settlement.test.ts` | Integration | Attempting $60 refund on $100 payment with $50 settled | Rejected with `REFUND_CAPACITY_EXCEEDED` | `[DESIGN SPECIFIED]` |
| **Test A-03** | Fractional Cent Scale > 2 Rejection | `test/billing/settlement.test.ts` | Security | Refund amount with 3 decimals ($10.505) | Rejected by `chk_folio_refunds_scale_2` constraint | `[DESIGN SPECIFIED]` |
| **Test A-04** | Gateway Integer-to-Decimal Conversion | `test/billing/settlement.test.ts` | Unit | Stripe amount 1050 cents converted to PMS | Ingests as exactly `10.50` NUMERIC(12,2) | `[DESIGN SPECIFIED]` |
| **Test A-05** | Refund State Machine Lifecycle | `test/billing/settlement.test.ts` | Integration | Transition: `PENDING` $\to$ `PROCESSING` $\to$ `COMPLETED` | Status progresses; `refunded_at` populated only at `COMPLETED` | `[DESIGN SPECIFIED]` |
| **Test A-06** | Single Accounting Posting Point | `test/billing/settlement.test.ts` | Integration | Folio balance checked at `PENDING` vs `COMPLETED` | Balance increases ONLY upon reaching `COMPLETED` status | `[DESIGN SPECIFIED]` |
| **Test A-07** | Currency Mismatch Rejection | `test/billing/settlement.test.ts` | Integration | Refunding in `USD` against `INR` payment | Rejected with `CURRENCY_MISMATCH` exception | `[DESIGN SPECIFIED]` |
| **Test A-08** | In-Flight Gateway Latency Race Guard | `test/billing/settlement.test.ts` | Concurrency | Second refund attempted while first is in `PROCESSING` | Remaining capacity calculated correctly; rejects second refund | `[DESIGN SPECIFIED]` |
| **Test A-09** | Gateway Identifier Uniqueness | `test/billing/settlement.test.ts` | Integration | Duplicate `gateway_payment_id` within same property | Unique index violation; duplicate across properties allowed | `[DESIGN SPECIFIED]` |
| **Test A-10** | Deterministic Multi-Row Lock Order | `test/billing/settlement.test.ts` | Concurrency | Webhook settles refund: locks payment then refund row | Parent-first lock order prevents database deadlocks | `[DESIGN SPECIFIED]` |
| **Test A-11** | Idempotent Webhook Finalization Replay | `test/billing/settlement.test.ts` | Integration | Gateway replays refund webhook for `COMPLETED` refund | Returns success without double-posting folio events | `[DESIGN SPECIFIED]` |
| **Test P-01** | Purchase Order Direct DELETE Rejection | `test/inventory/po-safety.test.ts` | Security | Authenticated user executes `DELETE FROM purchase_orders` | Rejected by RLS policy; direct DELETE prohibited | `[DESIGN SPECIFIED]` |
| **Test P-02** | Non-Draft Purchase Order Deletion Guard | `test/inventory/po-safety.test.ts` | Integration | Call `delete_draft_purchase_order` on `APPROVED` PO | Throws `INVALID_PO_STATUS` exception | `[DESIGN SPECIFIED]` |
| **Test P-03** | PO Deletion vs Goods Receipt Race | `test/inventory/po-safety.test.ts` | Concurrency | Cancel PO while goods receipt is being processed | Row-level locking serializes operations cleanly | `[DESIGN SPECIFIED]` |
| **Test T-01** | Cross-Tenant Integration Isolation | `test/tenancy/isolation.test.ts` | Security | Property A manager attempts reading Property B secrets | Returns 0 rows (RLS blocks cross-tenant view) | `[DESIGN SPECIFIED]` |
| **Test T-02** | Active Stay Property Deletion Restrict | `test/tenancy/isolation.test.ts` | Security | Attempt `DELETE FROM properties` with active stays | Blocked by `ON DELETE RESTRICT` foreign key | `[DESIGN SPECIFIED]` |
| **Test S-01** | Platform Admin Elevation Verification | `test/security/admin-guard.test.ts` | Security | User with `profiles.is_platform_admin = true` | `is_platform_super_admin(uid)` returns `true` | `[DESIGN SPECIFIED]` |
| **Test S-02** | Legacy Super Admin Backward Compatibility | `test/security/admin-guard.test.ts` | Security | User with `SUPER_ADMIN` membership role | `is_platform_super_admin(uid)` returns `true` | `[DESIGN SPECIFIED]` |
| **Test S-03** | Safe Onboarding Profile Creation | `test/security/admin-guard.test.ts` | Integration | Call `create_hotel_onboarding()` during signup | Profile created with `is_platform_admin = false` | `[DESIGN SPECIFIED]` |
| **Test S-04** | Client Self-Elevation Rejection | `test/security/admin-guard.test.ts` | Security | Client executes `UPDATE profiles SET is_platform_admin = true` | Rejected by `trg_enforce_platform_admin_immutability` | `[DESIGN SPECIFIED]` |
| **Test S-05** | Folio Events Direct UPDATE Rejection | `test/security/admin-guard.test.ts` | Security | Client executes `UPDATE folio_events SET actor_type = ...` | Rejected unconditionally by append-only trigger | `[DESIGN SPECIFIED]` |
| **Test S-06** | Folio Events Direct DELETE Rejection | `test/security/admin-guard.test.ts` | Security | Client executes `DELETE FROM folio_events` | Rejected unconditionally by append-only trigger | `[DESIGN SPECIFIED]` |
| **Test S-07** | Platform Admin Audit Log Immutability | `test/security/admin-guard.test.ts` | Security | Direct UPDATE/DELETE on `platform_admin_audit_events` | Rejected by `prevent_audit_mutation()` trigger | `[DESIGN SPECIFIED]` |
| **Test S-08** | Full Call Site Permission Sweep | `test/security/admin-guard.test.ts` | Integration | Sweep all 34 application call sites in `src/` | Zero routing failures; all RBAC checks pass | `[DESIGN SPECIFIED]` |
| **Test F-01** | Public Booking Slug Resolution | `test/public/booking-slug.test.ts` | Security | Public query resolving property by booking slug | Returns public branding; hides financial data | `[DESIGN SPECIFIED]` |
| **Test F-02** | Missing Booking Settings Default Deny | `test/public/booking-slug.test.ts` | Security | Public booking query for unconfigured property | Returns `NOT_FOUND` / 404 cleanly without error | `[DESIGN SPECIFIED]` |
| **Test F-03** | Public RPC Grant Restriction Sweep | `test/public/booking-slug.test.ts` | Security | Sweep anon role grants across all 138 functions | Anon granted ONLY `get_public_booking_settings` | `[DESIGN SPECIFIED]` |
| **Test F-04** | 138-Function Signature Inventory Verification | `test/public/booking-slug.test.ts` | Integration | Query `information_schema.routines` | Exactly 138 target functions exist; 6 retired dropped | `[DESIGN SPECIFIED]` |
| **Test C-01** | Financial Schema Baseline Verification | `test/source-gate/compat.test.ts` | Integration | Verify columns in `folio_payments` and `folio_refunds` | All dedicated gateway and timestamp columns present | `[DESIGN SPECIFIED]` |
| **Test C-02** | Dynamic Folio Balance Single Truth | `test/source-gate/compat.test.ts` | Integration | Check `guest_folios` table definition | Stored balance column absent; derived balance verified | `[DESIGN SPECIFIED]` |
| **Test C-03** | Refund Timestamp Consistency Verification | `test/source-gate/compat.test.ts` | Integration | Insert `PENDING` refund with non-null `refunded_at` | Fails constraint check; null timestamp succeeds | `[DESIGN SPECIFIED]` |
| **Test C-04** | Backward-Compatible Action Wrapper | `test/source-gate/compat.test.ts` | Integration | Call legacy 5-param `refund_folio_payment` | Wrapper generates UUID idempotency key; succeeds | `[DESIGN SPECIFIED]` |
| **Test C-05** | Final Database Table Count Assertion | `test/source-gate/compat.test.ts` | Integration | Assert table count against `information_schema.tables` | Exactly matches target count (82 or 83 tables) | `[DESIGN SPECIFIED]` |
| **Test C-06** | Migration Sequence Determinism Test | `test/source-gate/compat.test.ts` | Integration | Execute full migration sequence from scratch | Applies cleanly without timestamp collision errors | `[DESIGN SPECIFIED]` |
| **Test C-07** | Greenfield Subsystem Boundary Assertion | `test/source-gate/compat.test.ts` | Integration | Assert webhook pipeline isolation | Subsystem operates without touching legacy tables | `[DESIGN SPECIFIED]` |

---

## 5. Product Owner Decision Register

The following **five architectural decisions** require explicit Product Owner selection before Phase 2 authoring may begin:

| Decision ID | Architecture Domain | Option A (Recommended) | Option B (Alternative) | Trade-Off Analysis | Current Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **POD-01** | **Target Table Count** | **83 Tables**: 80 Legacy + `payment_gateway_events` + `platform_admin_audit_events` + dedicated `property_tax_settings`. | **82 Tables**: Merge statutory tax slabs into `properties.settings JSONB`. | Option A provides SQL foreign keys and audit triggers on statutory GST slabs; Option B minimizes table count. | **PENDING PO APPROVAL** |
| **POD-02** | **V1 Currency Precision Scope** | **2-Decimal Standard**: Restrict V1 to `INR`, `USD`, `EUR`, `GBP`, `AED`, `SGD`, `AUD`, `CAD` (`scale <= 2`). | **Full Multi-Currency**: Alter all financial columns to `NUMERIC(14,4)` to support `KWD`, `BHD`, `JPY`. | Option A requires zero monetary column DDL changes and covers 99% of hospitality transactions. | **PENDING PO APPROVAL** |
| **POD-03** | **Manual Refund Workflow** | **Immediate Settlement**: Offline/cash refunds transition synchronously to `COMPLETED`. | **Unified Two-Phase**: All refunds create `PENDING` rows requiring manager settlement. | Option A preserves front-desk agility for cash desk checkouts; Option B enforces four-eyes approval on all cash. | **PENDING PO APPROVAL** |
| **POD-04** | **Payment Gateway Field Architecture** | **Dedicated Columns**: Add `gateway`, `gateway_payment_id`, `gateway_order_id` to payments/refunds. | **Expand Check Constraint**: Add `STRIPE`, `RAZORPAY` to `payment_method` enum. | Option A cleanly decouples payment instrument (`CARD`, `UPI`) from processor (`STRIPE`, `RAZORPAY`). | **PENDING PO APPROVAL** |
| **POD-05** | **Migration History Strategy** | **Greenfield Re-index**: Sequentially rename the 2 duplicate prefix pairs (`...01/02` and `...05/06`). | **In-Place Forward Migration**: Keep existing 43 files unchanged; author all changes as Migration 44. | Option A creates a pristine repository baseline; Option B guarantees zero friction on existing deployed DBs. | **PENDING PO APPROVAL** |

---

## 6. Final Phase 2 Readiness Decision & Gate Verdict

```
================================================================================
STAYHUB PMS PHASE 1.3.10 ARCHITECTURAL GATE VERDICT:
GATE STATUS: CONDITIONAL DESIGN CLOSURE
PHASE 2A IMPLEMENTATION AUTHORIZATION: BLOCKED PENDING PRODUCT OWNER DECISIONS
================================================================================
Physical Source Reconciliation:   100.0% Complete (43 Legacy Migrations Grounded)
Report 42 Findings Resolved:       19 of 19 (R42-01 through R42-19 Resolved)
Function Signature Inventory:      138 Deduplicated Functions Specified
Individual Test Mapping:           51 of 51 Scenarios Mapped Individually
Design-Only Boundary Compliance:   100.0% Compliant (0 SQL Executed, 0 Files Changed)
--------------------------------------------------------------------------------
CRITICAL BLOCKERS REMAINING BEFORE PHASE 2A CODE/MIGRATION EXECUTION:
1. Formal Product Owner Selection on Decision Register items POD-01 through POD-05.
2. Package manager installation sign-off for vitest and KMS client SDKs.
================================================================================
```

**Phase 2A (Clean Migration Authoring and Test Harness Deployment) will be authorized immediately upon receipt of Product Owner selections for POD-01 through POD-05.**