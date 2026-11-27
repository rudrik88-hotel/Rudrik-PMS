-- ============================================================
-- STAYHUB PMS — MIGRATION 44: ARCHITECTURE CLOSURE
-- File: 20261120000001_phase2a_architecture_closure.sql
-- Scope: Table 83 (property_tax_settings), Immutability Triggers, Platform Admin,
--        Refund Concurrency & Idempotency, Encrypted Webhooks, PO Guards,
--        and Guest RPC Permissions (Resolving F-01 through F-13)
-- ============================================================

BEGIN;

-- ============================================================
-- SECTION 1: STATUTORY AUDIT & IMMUTABILITY TRIGGERS
-- Resolves: F-11 (webhook diagnostics immutability)
-- ============================================================

CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'IMMUTABLE_LOG: Deletion of audit logs is prohibited by statutory compliance (GDPR/PCI-DSS)';
    ELSIF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'IMMUTABLE_LOG: Updating audit logs is prohibited by statutory compliance (GDPR/PCI-DSS)';
    END IF;
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_audit_mutation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prevent_audit_mutation() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.prevent_folio_events_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'IMMUTABLE_LEDGER: Deletion of folio financial events is prohibited (PCI-DSS DSS-10.2)';
    ELSIF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'IMMUTABLE_LEDGER: Modification of folio financial events is prohibited (PCI-DSS DSS-10.2)';
    END IF;
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_folio_events_mutation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prevent_folio_events_mutation() TO authenticated, service_role;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'trg_lock_folio_events_immutability'
    ) THEN
        CREATE TRIGGER trg_lock_folio_events_immutability
            BEFORE UPDATE OR DELETE ON public.folio_events
            FOR EACH ROW
            EXECUTE FUNCTION public.prevent_folio_events_mutation();
    END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.trg_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = clock_timestamp();
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_set_updated_at() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trg_set_updated_at() TO authenticated, service_role;

-- ============================================================
-- SECTION 2: PLATFORM ADMINISTRATION SECURITY MODEL & BOOTSTRAP
-- Resolves: F-01 (secure platform admin bootstrap authorization)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.platform_admin_audit_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    target_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    operation VARCHAR(50) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_platform_admin_audit_target ON public.platform_admin_audit_events (target_id);
CREATE INDEX IF NOT EXISTS idx_platform_admin_audit_created ON public.platform_admin_audit_events (created_at DESC);

ALTER TABLE public.platform_admin_audit_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'trg_lock_platform_admin_audit_immutability'
    ) THEN
        CREATE TRIGGER trg_lock_platform_admin_audit_immutability
            BEFORE UPDATE OR DELETE ON public.platform_admin_audit_events
            FOR EACH ROW
            EXECUTE FUNCTION public.prevent_audit_mutation();
    END IF;
END; $$;

-- Dedicated singleton state table for platform admin bootstrap
CREATE TABLE IF NOT EXISTS public.platform_admin_bootstrap_state (
    singleton_id BOOLEAN PRIMARY KEY DEFAULT TRUE,
    is_bootstrapped BOOLEAN NOT NULL DEFAULT FALSE,
    bootstrapped_at TIMESTAMPTZ,
    initial_admin_id UUID REFERENCES public.profiles(id),
    bootstrapped_by TEXT NOT NULL,
    provisioning_token_hash TEXT, -- Securely injected out-of-band via arm_platform_admin_bootstrap; wiped upon cutover
    CONSTRAINT chk_singleton CHECK (singleton_id = TRUE)
);

INSERT INTO public.platform_admin_bootstrap_state (singleton_id, is_bootstrapped, bootstrapped_by, provisioning_token_hash)
VALUES (TRUE, FALSE, 'SYSTEM_INIT', NULL)
ON CONFLICT (singleton_id) DO NOTHING;

ALTER TABLE public.platform_admin_bootstrap_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_admin_bootstrap_state FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.platform_admin_bootstrap_state TO service_role;

-- R48-01: Preserve original input parameter name check_user_id UUID
CREATE OR REPLACE FUNCTION public.is_platform_super_admin(check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_is_platform_admin BOOLEAN := FALSE;
    v_has_legacy_role BOOLEAN := FALSE;
BEGIN
    IF check_user_id IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Authority Path 1: profiles.is_platform_admin
    SELECT COALESCE(p.is_platform_admin, FALSE) INTO v_is_platform_admin
    FROM public.profiles p
    WHERE p.id = check_user_id;

    IF v_is_platform_admin THEN
        RETURN TRUE;
    END IF;

    -- Authority Path 2: legacy property_memberships SUPER_ADMIN
    SELECT EXISTS (
        SELECT 1
        FROM public.property_memberships pm
        JOIN public.roles r ON r.id = pm.role_id
        WHERE pm.user_id = check_user_id
          AND pm.status = 'active'
          AND r.code = 'SUPER_ADMIN'
    ) INTO v_has_legacy_role;

    RETURN v_has_legacy_role;
END;
$$;

REVOKE ALL ON FUNCTION public.is_platform_super_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_super_admin(UUID) TO authenticated, service_role;

-- Option A RLS: Platform admins only can read audit events
DROP POLICY IF EXISTS "Platform admins can view audit logs" ON public.platform_admin_audit_events;
CREATE POLICY "Platform admins can view audit logs" ON public.platform_admin_audit_events
    FOR SELECT TO authenticated
    USING (public.is_platform_super_admin(auth.uid()));

REVOKE ALL ON public.platform_admin_audit_events FROM PUBLIC, anon;
GRANT SELECT ON public.platform_admin_audit_events TO authenticated;
GRANT ALL ON public.platform_admin_audit_events TO service_role;

-- Safe profile provisioning trigger
CREATE OR REPLACE FUNCTION public.trg_enforce_platform_admin_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_is_service_caller BOOLEAN;
BEGIN
    v_is_service_caller := (
        auth.role() = 'service_role'
        OR session_user IN ('postgres', 'supabase_admin')
    );

    IF TG_OP = 'INSERT' THEN
        IF NEW.is_platform_admin = TRUE THEN
            IF NOT v_is_service_caller AND NOT public.is_platform_super_admin(auth.uid()) THEN
                RAISE EXCEPTION 'SECURITY_VIOLATION: Self-elevation to platform administrator is prohibited';
            END IF; 
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.is_platform_admin IS DISTINCT FROM OLD.is_platform_admin THEN
            IF NOT v_is_service_caller AND NOT public.is_platform_super_admin(auth.uid()) THEN
                RAISE EXCEPTION 'SECURITY_VIOLATION: Direct modification of is_platform_admin is prohibited. Use administrative RPC.';
            END IF;
        END IF;
        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_enforce_platform_admin_immutability() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trg_enforce_platform_admin_immutability() TO authenticated, service_role;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'trg_protect_profile_platform_admin'
    ) THEN
        CREATE TRIGGER trg_protect_profile_platform_admin
            BEFORE INSERT OR UPDATE OF is_platform_admin ON public.profiles
            FOR EACH ROW
            EXECUTE FUNCTION public.trg_enforce_platform_admin_immutability();
    END IF;
END; $$;

-- F-01: Arming procedure for secure out-of-band provisioning credential injection
-- Prohibits source-controlled placeholder hashes; requires explicit service_role configuration
CREATE OR REPLACE FUNCTION public.arm_platform_admin_bootstrap(
    p_provisioning_token_hash TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    -- Strictly restricted to service_role provisioning callers
    IF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Arming bootstrap token is restricted to service_role provisioners';
    END IF;

    IF p_provisioning_token_hash IS NULL OR length(trim(p_provisioning_token_hash)) < 32 THEN
        RAISE EXCEPTION 'INVALID_HASH: Provisioning token hash must be a valid non-empty cryptographic hash (min 32 chars)';
    END IF;

    UPDATE public.platform_admin_bootstrap_state
    SET provisioning_token_hash = trim(p_provisioning_token_hash),
        bootstrapped_by = 'ARMED_BY_SERVICE_ROLE'
    WHERE singleton_id = TRUE AND is_bootstrapped = FALSE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'BOOTSTRAP_ALREADY_COMPLETED: Cannot arm bootstrap state that is already locked or missing';
    END IF;

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.arm_platform_admin_bootstrap(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arm_platform_admin_bootstrap(TEXT) TO service_role;

-- F-01: Corrected Secure Initial Platform Admin Bootstrap Procedure
-- Strictly restricted to service_role with trusted provisioning credential verification & anti-spoofing
CREATE OR REPLACE FUNCTION public.bootstrap_initial_platform_admin(
    p_target_user_id UUID,
    p_provisioning_secret TEXT,
    p_initiator_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_bootstrap_rec RECORD;
    v_target_profile RECORD;
    v_provided_hash TEXT;
    v_effective_actor_id UUID := NULL;
BEGIN
    -- 1. Strictly enforce service_role execution: ordinary authenticated users cannot call this
    IF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Initial bootstrap is strictly restricted to service_role provisioning callers';
    END IF;

    -- 2. Validate parameters
    IF p_provisioning_secret IS NULL OR trim(p_provisioning_secret) = '' THEN
        RAISE EXCEPTION 'INVALID_CREDENTIAL: Provisioning secret token must be non-empty';
    END IF;

    IF p_target_user_id IS NULL THEN
        RAISE EXCEPTION 'INVALID_TARGET: Target user UUID is required';
    END IF;

    -- 3. Prevent self-elevation: initiator actor cannot elevate their own account
    IF auth.uid() IS NOT NULL AND auth.uid() = p_target_user_id THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Self-elevation prohibited during initial bootstrap';
    END IF;
    IF p_initiator_actor_id IS NOT NULL AND p_initiator_actor_id = p_target_user_id THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Self-elevation prohibited during initial bootstrap';
    END IF;

    -- 4. Audit Actor Attribution: Prevent caller from spoofing arbitrary user profiles as the actor
    IF auth.uid() IS NOT NULL THEN
        v_effective_actor_id := auth.uid();
    ELSE
        -- Out-of-band service_role key execution: verified system actor is NULL (service_role provisioner)
        v_effective_actor_id := NULL;
    END IF;

    -- 5. Lock singleton row and check if already consumed or armed
    SELECT * INTO v_bootstrap_rec
    FROM public.platform_admin_bootstrap_state
    WHERE singleton_id = TRUE
    FOR UPDATE;

    IF v_bootstrap_rec.is_bootstrapped THEN
        RAISE EXCEPTION 'BOOTSTRAP_ALREADY_COMPLETED: Initial platform administrator has already been established';
    END IF;

    IF v_bootstrap_rec.provisioning_token_hash IS NULL OR length(trim(v_bootstrap_rec.provisioning_token_hash)) = 0 THEN
        RAISE EXCEPTION 'BOOTSTRAP_NOT_ARMED: Provisioning token hash has not been securely injected out-of-band';
    END IF;

    -- 6. Cryptographic credential verification (SHA-256 match)
    v_provided_hash := encode(digest(p_provisioning_secret, 'sha256'), 'hex');
    IF v_provided_hash != v_bootstrap_rec.provisioning_token_hash THEN
        RAISE EXCEPTION 'INVALID_CREDENTIAL: Provided bootstrap token does not match provisioning credential';
    END IF;

    -- 7. Validate target profile exists
    SELECT * INTO v_target_profile
    FROM public.profiles
    WHERE id = p_target_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'TARGET_PROFILE_NOT_FOUND: Profile % does not exist', p_target_user_id;
    END IF;

    -- 8. Elevate target profile
    UPDATE public.profiles
    SET is_platform_admin = TRUE,
        updated_at = clock_timestamp()
    WHERE id = p_target_user_id;

    -- 9. Permanently lock singleton bootstrap state AND RETIRE the secret hash (wiped from storage)
    UPDATE public.platform_admin_bootstrap_state
    SET is_bootstrapped = TRUE,
        bootstrapped_at = clock_timestamp(),
        initial_admin_id = p_target_user_id,
        bootstrapped_by = CASE
            WHEN v_effective_actor_id IS NOT NULL THEN 'OPERATOR:' || v_effective_actor_id::text
            ELSE 'SERVICE_ROLE_PROVISIONER'
        END,
        provisioning_token_hash = NULL -- RETIRED: Immediately wipe token hash upon successful cutover
    WHERE singleton_id = TRUE;

    -- 10. Record event in immutable platform admin audit log
    INSERT INTO public.platform_admin_audit_events (
        actor_id, target_id, operation, reason
    ) VALUES (
        v_effective_actor_id,
        p_target_user_id,
        'BOOTSTRAP',
        format('Initial platform administrator verified cutover (permanent closure; declared operator: %s)', COALESCE(p_initiator_actor_id::text, 'none'))
    );

    RETURN jsonb_build_object(
        'success', true,
        'target_user_id', p_target_user_id,
        'bootstrapped_at', clock_timestamp(),
        'initial_admin_id', p_target_user_id,
        'audit_logged', true,
        'message', 'Initial platform administrator successfully provisioned and bootstrap permanently closed'
    );
END;
$$;

-- F-01: Remove unrestricted authenticated execute; strictly permit service_role only
REVOKE ALL ON FUNCTION public.bootstrap_initial_platform_admin(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_initial_platform_admin(UUID, TEXT, UUID) TO service_role;

-- Platform Admin Elevation / Demotion Procedure
CREATE OR REPLACE FUNCTION public.system_set_platform_admin_status(
    p_target_user_id UUID,
    p_is_admin BOOLEAN,
    p_reason TEXT,
    p_initiator_admin_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_effective_actor_id UUID;
    v_is_authorized BOOLEAN := FALSE;
    v_clean_reason TEXT;
    v_target_profile RECORD;
    v_operation VARCHAR(50);
BEGIN
    IF (auth.role() = 'service_role' OR session_user IN ('service_role', 'supabase_admin', 'postgres')) THEN
        v_effective_actor_id := p_initiator_admin_id;
        v_is_authorized := TRUE;
    ELSE
        v_effective_actor_id := auth.uid();
        IF v_effective_actor_id IS NULL THEN
            RAISE EXCEPTION 'AUTHENTICATION_REQUIRED: Caller must be authenticated';
        END IF;
        v_is_authorized := public.is_platform_super_admin(v_effective_actor_id);
    END IF;

    IF NOT v_is_authorized THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Elevation requires platform administrator privileges';
    END IF;

    SELECT * INTO v_target_profile
    FROM public.profiles
    WHERE id = p_target_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'TARGET_PROFILE_NOT_FOUND: Target profile % does not exist', p_target_user_id;
    END IF;

    v_clean_reason := substring(trim(p_reason) from 1 for 500);
    IF length(v_clean_reason) < 10 THEN
        RAISE EXCEPTION 'INVALID_REASON: Reason must be at least 10 characters long';
    END IF;

    IF p_is_admin = TRUE THEN
        v_operation := 'ELEVATION';
    ELSE
        v_operation := 'DEMOTION';
    END IF;

    UPDATE public.profiles
    SET is_platform_admin = p_is_admin,
        updated_at = clock_timestamp()
    WHERE id = p_target_user_id;

    INSERT INTO public.platform_admin_audit_events (
        actor_id, target_id, operation, reason
    ) VALUES (
        v_effective_actor_id,
        p_target_user_id,
        v_operation,
        v_clean_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'target_user_id', p_target_user_id,
        'is_platform_admin', p_is_admin,
        'operation', v_operation,
        'updated_at', clock_timestamp()
    );
END;
$$;

REVOKE ALL ON FUNCTION public.system_set_platform_admin_status(UUID, BOOLEAN, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.system_set_platform_admin_status(UUID, BOOLEAN, TEXT, UUID) TO authenticated, service_role;

-- ============================================================
-- SECTION 3: STATUTORY TAX SETTINGS (POD-01 OPTION A, TABLE 83)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.property_tax_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE RESTRICT,
    tax_identification_number VARCHAR(100),
    tax_system_type VARCHAR(50) NOT NULL DEFAULT 'STANDARD',
    is_tax_inclusive BOOLEAN NOT NULL DEFAULT FALSE,
    default_tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    hsn_sac_code VARCHAR(50),
    reporting_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT uq_property_tax_settings_property UNIQUE (property_id),
    CONSTRAINT chk_tax_rate_positive CHECK (default_tax_rate >= 0.00 AND default_tax_rate <= 100.00),
    CONSTRAINT chk_reporting_currency_len CHECK (length(reporting_currency) = 3)
);

CREATE INDEX IF NOT EXISTS idx_property_tax_settings_property ON public.property_tax_settings (property_id);

ALTER TABLE public.property_tax_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Property staff can view tax settings" ON public.property_tax_settings;
CREATE POLICY "Property staff can view tax settings" ON public.property_tax_settings
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.property_memberships pm
            WHERE pm.property_id = property_tax_settings.property_id
              AND pm.user_id = auth.uid()
              AND pm.status = 'active'
        ) OR public.is_platform_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "Managers can manage tax settings" ON public.property_tax_settings;
CREATE POLICY "Managers can manage tax settings" ON public.property_tax_settings
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.property_memberships pm
            JOIN public.roles r ON r.id = pm.role_id
            WHERE pm.property_id = property_tax_settings.property_id
              AND pm.user_id = auth.uid()
              AND pm.status = 'active'
              AND r.code IN ('HOTEL_OWNER', 'GENERAL_MANAGER', 'SUPER_ADMIN')
        ) OR public.is_platform_super_admin(auth.uid())
    );

REVOKE ALL ON public.property_tax_settings FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_tax_settings TO authenticated;
GRANT ALL ON public.property_tax_settings TO service_role;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'trg_property_tax_settings_updated_at'
    ) THEN
        CREATE TRIGGER trg_property_tax_settings_updated_at
            BEFORE UPDATE ON public.property_tax_settings
            FOR EACH ROW
            EXECUTE FUNCTION public.trg_set_updated_at();
    END IF;
END; $$;

-- ============================================================
-- SECTION 4: FINANCIAL ACCOUNTING & REFUND ENGINE
-- Resolves: F-02 (retire legacy 5-param refund),
--           F-03 (correct folio balance with refunded payments),
--           F-08 (durable client request identity, remove 1h fallback)
-- ============================================================

-- F-02: Explicitly drop legacy 5-parameter routine from Migration 18
DROP FUNCTION IF EXISTS public.refund_folio_payment(UUID, UUID, NUMERIC, TEXT, UUID);

-- F-03: Corrected get_folio_balance
-- Fully refunded payments are preserved in gross payments so subtracting completed refunds yields net 0
CREATE OR REPLACE FUNCTION public.get_folio_balance(
    p_folio_id UUID,
    p_property_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_charges_subtotal NUMERIC(12, 2) := 0.00;
    v_discounts_total  NUMERIC(12, 2) := 0.00;
    v_taxes_total      NUMERIC(12, 2) := 0.00;
    v_gross_charges    NUMERIC(12, 2) := 0.00;
    v_payments_total   NUMERIC(12, 2) := 0.00;
    v_refunds_total    NUMERIC(12, 2) := 0.00;
    v_net_payments     NUMERIC(12, 2) := 0.00;
    v_balance_due      NUMERIC(12, 2) := 0.00;
BEGIN
    -- 1. Active charges and line items (voided charges excluded)
    SELECT
        COALESCE(SUM(subtotal), 0.00),
        COALESCE(SUM(discount_amount), 0.00),
        COALESCE(SUM(tax_amount), 0.00),
        COALESCE(SUM(total_amount), 0.00)
    INTO v_charges_subtotal, v_discounts_total, v_taxes_total, v_gross_charges
    FROM public.folio_charges
    WHERE folio_id = p_folio_id AND property_id = p_property_id AND voided_at IS NULL;

    -- 3. Gross completed payments (F-03: must include REFUNDED so subtracting settled refunds leaves net zero)
    SELECT COALESCE(SUM(amount), 0.00)
    INTO v_payments_total
    FROM public.folio_payments
    WHERE folio_id = p_folio_id
      AND property_id = p_property_id
      AND status IN ('COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED');

    -- 4. Settled refunds only (F-03: pending refunds reserve capacity but do NOT alter settled folio balance)
    SELECT COALESCE(SUM(r.amount), 0.00)
    INTO v_refunds_total
    FROM public.folio_refunds r
    JOIN public.folio_payments p ON p.id = r.payment_id
    WHERE p.folio_id = p_folio_id
      AND r.property_id = p_property_id
      AND r.status = 'COMPLETED';

    v_net_payments := v_payments_total - v_refunds_total;
    v_balance_due := v_gross_charges - v_net_payments;

    RETURN jsonb_build_object(
        'charges_subtotal', COALESCE(v_charges_subtotal, 0.00),
        'discounts_total',  COALESCE(v_discounts_total, 0.00),
        'taxes_total',      COALESCE(v_taxes_total, 0.00),
        'gross_charges',    COALESCE(v_gross_charges, 0.00),
        'payments_total',   COALESCE(v_payments_total, 0.00),
        'refunds_total',    COALESCE(v_refunds_total, 0.00),
        'net_payments',     COALESCE(v_net_payments, 0.00),
        'balance_due',      COALESCE(v_balance_due, 0.00)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_folio_balance(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_folio_balance(UUID, UUID) TO authenticated, service_role;

-- Tenant-authorized refund capacity assertion
CREATE OR REPLACE FUNCTION public.assert_payment_refund_capacity(
    p_payment_id UUID,
    p_property_id UUID,
    p_amount NUMERIC
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_payment_record RECORD;
    v_reserved_refunds NUMERIC(12, 2) := 0.00;
    v_remaining_capacity NUMERIC(12, 2);
BEGIN
    -- 1. Tenant Authorization Enforcement
    IF auth.uid() IS NOT NULL THEN
        IF NOT (
            EXISTS (
                SELECT 1 FROM public.property_memberships pm
                JOIN public.roles r ON r.id = pm.role_id
                WHERE pm.property_id = p_property_id
                  AND pm.user_id = auth.uid()
                  AND pm.status = 'active'
                  AND r.code IN ('HOTEL_OWNER', 'GENERAL_MANAGER', 'ACCOUNTANT', 'SUPER_ADMIN')
            ) OR public.is_platform_super_admin(auth.uid())
        ) THEN
            RAISE EXCEPTION 'PERMISSION_DENIED: Caller does not have refund authority for property %', p_property_id;
        END IF;
    ELSIF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'AUTHENTICATION_REQUIRED: Unauthenticated capacity check denied';
    END IF;

    SELECT * INTO v_payment_record
    FROM public.folio_payments
    WHERE id = p_payment_id AND property_id = p_property_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'PAYMENT_NOT_FOUND: Payment % does not exist in property %', p_payment_id, p_property_id;
    END IF;

    IF v_payment_record.status NOT IN ('COMPLETED', 'PARTIALLY_REFUNDED') THEN
        RAISE EXCEPTION 'INVALID_PAYMENT_STATUS: Cannot refund payment with status %', v_payment_record.status;
    END IF;

    -- F-03: Both COMPLETED and active PENDING/PROCESSING refunds reserve capacity
    SELECT COALESCE(SUM(amount), 0.00) INTO v_reserved_refunds
    FROM public.folio_refunds
    WHERE payment_id = p_payment_id
      AND property_id = p_property_id
      AND status IN ('COMPLETED', 'PENDING', 'PROCESSING');

    v_remaining_capacity := v_payment_record.amount - v_reserved_refunds;

    IF p_amount > v_remaining_capacity THEN
        RAISE EXCEPTION 'REFUND_EXCEEDS_CAPACITY: Requested refund % exceeds remaining refundable amount % on payment %',
            p_amount, v_remaining_capacity, p_payment_id;
    END IF;

    RETURN v_remaining_capacity;
END;
$$;

REVOKE ALL ON FUNCTION public.assert_payment_refund_capacity(UUID, UUID, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assert_payment_refund_capacity(UUID, UUID, NUMERIC) TO authenticated, service_role;

-- F-08: Canonical refund_folio_payment_v4
CREATE OR REPLACE FUNCTION public.refund_folio_payment_v4(
    p_payment_id UUID,
    p_property_id UUID,
    p_amount NUMERIC,
    p_reason TEXT,
    p_idempotency_key TEXT,
    p_performed_by UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_clean_key TEXT;
    v_existing_refund RECORD;
    v_payment RECORD;
    v_folio_id UUID;
    v_effective_actor_id UUID;
    v_new_payment_status VARCHAR(50);
    v_total_settled NUMERIC(12, 2);
    v_refund_record RECORD;
    v_is_cash_settled BOOLEAN := FALSE;
BEGIN
    -- 1. F-08: Strictly require stable non-empty client-supplied idempotency key
    IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) = 0 THEN
        RAISE EXCEPTION 'INVALID_IDEMPOTENCY_KEY: p_idempotency_key is required and must be a non-empty string';
    END IF;
    v_clean_key := trim(p_idempotency_key);

    -- 2. Validate refund amount bounds
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Refund amount must be positive');
    END IF;

    -- 3. Actor Validation & Tenant Authorization
    IF auth.uid() IS NOT NULL THEN
        v_effective_actor_id := auth.uid();
        IF NOT (
            EXISTS (
                SELECT 1 FROM public.property_memberships pm
                JOIN public.roles r ON r.id = pm.role_id
                WHERE pm.property_id = p_property_id
                  AND pm.user_id = v_effective_actor_id
                  AND pm.status = 'active'
                  AND r.code IN ('HOTEL_OWNER', 'GENERAL_MANAGER', 'ACCOUNTANT', 'SUPER_ADMIN')
            ) OR public.is_platform_super_admin(v_effective_actor_id)
        ) THEN
            RETURN jsonb_build_object('success', false, 'error', 'Access denied: insufficient refund permissions');
        END IF;
    ELSE
        IF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
            RETURN jsonb_build_object('success', false, 'error', 'Unauthorized caller');
        END IF;
        v_effective_actor_id := p_performed_by;
    END IF;

    -- 4. Acquire Transaction Advisory Lock on Idempotency Key
    PERFORM pg_advisory_xact_lock(hashtext('refund:' || p_property_id::text || ':' || v_clean_key));

    -- 5. F-08 / FIX-A: Idempotent Replay Check (Key scoped by tenant)
    -- Must validate complete immutable refund operation: payment_id, amount, and reason
    SELECT * INTO v_existing_refund
    FROM public.folio_refunds
    WHERE property_id = p_property_id AND idempotency_key = v_clean_key;

    IF FOUND THEN
        IF v_existing_refund.payment_id = p_payment_id
           AND v_existing_refund.amount = p_amount
           AND v_existing_refund.reason = substring(trim(COALESCE(p_reason, '')) from 1 for 500) THEN
            SELECT status INTO v_new_payment_status FROM public.folio_payments WHERE id = p_payment_id;
            RETURN jsonb_build_object(
                'success', true,
                'refund', row_to_json(v_existing_refund),
                'payment_status', v_new_payment_status,
                'balance', public.get_folio_balance(v_existing_refund.folio_id, p_property_id)
            );
        ELSE
            RAISE EXCEPTION 'IDEMPOTENCY_KEY_REUSE: Key % has already been used for a different refund operation (payment, amount, or reason mismatch)', v_clean_key;
        END IF;
    END IF;

    -- 6. Lock Payment Row Deterministically & Derive folio_id
    SELECT * INTO v_payment
    FROM public.folio_payments
    WHERE id = p_payment_id AND property_id = p_property_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Payment not found or does not belong to property');
    END IF;
    v_folio_id := v_payment.folio_id;

    -- 7. Assert Capacity
    PERFORM public.assert_payment_refund_capacity(p_payment_id, p_property_id, p_amount);

    -- 8. Determine Settlement Lifecycle based on Payment Method (POD-03)
    IF v_payment.payment_method IN ('CASH', 'OFFLINE') THEN
        v_is_cash_settled := TRUE;
    END IF;

    -- 9. Insert Refund Record
    INSERT INTO public.folio_refunds (
        property_id,
        folio_id,
        payment_id,
        amount,
        currency,
        reason,
        status,
        idempotency_key,
        gateway,
        gateway_refund_id,
        created_by,
        settled_at,
        created_at,
        updated_at
    ) VALUES (
        p_property_id,
        v_folio_id,
        p_payment_id,
        p_amount,
        v_payment.currency,
        substring(trim(p_reason) from 1 for 500),
        CASE WHEN v_is_cash_settled THEN 'COMPLETED' ELSE 'PENDING' END,
        v_clean_key,
        v_payment.gateway,
        NULL,
        v_effective_actor_id,
        CASE WHEN v_is_cash_settled THEN clock_timestamp() ELSE NULL END,
        clock_timestamp(),
        clock_timestamp()
    )
    RETURNING * INTO v_refund_record;

    -- 10. Ledger updates for immediate settlement
    IF v_is_cash_settled THEN
        SELECT COALESCE(SUM(amount), 0.00) INTO v_total_settled
        FROM public.folio_refunds
        WHERE payment_id = p_payment_id AND status = 'COMPLETED';

        IF v_total_settled >= v_payment.amount THEN
            v_new_payment_status := 'REFUNDED';
        ELSE
            v_new_payment_status := 'PARTIALLY_REFUNDED';
        END IF;

        UPDATE public.folio_payments
        SET status = v_new_payment_status,
            updated_at = clock_timestamp()
        WHERE id = p_payment_id;

        INSERT INTO public.folio_events (
            property_id, folio_id, event_type, amount, metadata, performed_by
        ) VALUES (
            p_property_id,
            v_folio_id,
            'PAYMENT_REFUNDED',
            p_amount,
            jsonb_build_object(
                'payment_id', p_payment_id,
                'refund_id', v_refund_record.id,
                'idempotency_key', v_clean_key,
                'settlement', 'IMMEDIATE_CASH'
            ),
            v_effective_actor_id
        );
    ELSE
        -- Asynchronous gateway flow: payment remains in current state until webhook confirmation
        v_new_payment_status := v_payment.status;
    END IF;

    -- 11. Return exact response keys expected by application callers
    RETURN jsonb_build_object(
        'success', true,
        'refund', row_to_json(v_refund_record),
        'payment_status', v_new_payment_status,
        'balance', public.get_folio_balance(v_folio_id, p_property_id)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.refund_folio_payment_v4(UUID, UUID, NUMERIC, TEXT, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refund_folio_payment_v4(UUID, UUID, NUMERIC, TEXT, TEXT, UUID) TO authenticated, service_role;

-- F-02: Secure 6-parameter wrapper with exact signature and strict forwarding
DROP FUNCTION IF EXISTS public.refund_folio_payment(UUID, UUID, NUMERIC, TEXT, UUID);
DROP FUNCTION IF EXISTS public.refund_folio_payment(UUID, UUID, NUMERIC, TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS public.refund_folio_payment(UUID, UUID, NUMERIC, TEXT, UUID, TEXT);

CREATE OR REPLACE FUNCTION public.refund_folio_payment(
    p_payment_id UUID,
    p_property_id UUID,
    p_amount NUMERIC,
    p_reason TEXT,
    p_performed_by UUID DEFAULT NULL,
    p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    RETURN public.refund_folio_payment_v4(
        p_payment_id,
        p_property_id,
        p_amount,
        p_reason,
        p_idempotency_key,
        p_performed_by
    );
END;
$$;

REVOKE ALL ON FUNCTION public.refund_folio_payment(UUID, UUID, NUMERIC, TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refund_folio_payment(UUID, UUID, NUMERIC, TEXT, UUID, TEXT) TO authenticated, service_role;

-- ============================================================
-- SECTION 5: GREENFIELD ENCRYPTED WEBHOOK INGESTION ENGINE
-- Resolves: F-04 (expired lease reclamation),
--           F-07 (identity, amount, currency validation),
--           F-11 (append-only diagnostics immutability)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.payment_gateway_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE RESTRICT,
    gateway VARCHAR(50) NOT NULL,
    external_event_id VARCHAR(255) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    attempts INT NOT NULL DEFAULT 0,
    lease_token UUID,
    lease_expires_at TIMESTAMPTZ,
    worker_id VARCHAR(100),
    payload_ciphertext TEXT NOT NULL,
    payload_dek_wrapped TEXT NOT NULL,
    payload_iv TEXT NOT NULL,
    payload_tag TEXT NOT NULL,
    error_message VARCHAR(500),
    is_legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT uq_payment_gateway_event UNIQUE (property_id, gateway, external_event_id),
    CONSTRAINT chk_webhook_status CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'DEAD_LETTER'))
);

CREATE INDEX IF NOT EXISTS idx_payment_gateway_events_queue ON public.payment_gateway_events (status, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_payment_gateway_events_lease ON public.payment_gateway_events (lease_expires_at);

ALTER TABLE public.payment_gateway_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_gateway_events FROM PUBLIC, anon;
GRANT ALL ON public.payment_gateway_events TO service_role;

-- F-11: Append-only diagnostics table with statutory immutability protection
CREATE TABLE IF NOT EXISTS public.payment_webhook_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.payment_gateway_events(id) ON DELETE CASCADE,
    attempt_number INT NOT NULL,
    error_code VARCHAR(100),
    error_detail VARCHAR(500),
    state_transition VARCHAR(50) NOT NULL,
    worker_id VARCHAR(100),
    execution_metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_payment_webhook_attempts_event ON public.payment_webhook_attempts (event_id, created_at DESC);
ALTER TABLE public.payment_webhook_attempts ENABLE ROW LEVEL SECURITY;

-- F-11: Attach immutability trigger preventing UPDATE and DELETE
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'trg_lock_payment_webhook_attempts_immutability'
    ) THEN
        CREATE TRIGGER trg_lock_payment_webhook_attempts_immutability
            BEFORE UPDATE OR DELETE ON public.payment_webhook_attempts
            FOR EACH ROW
            EXECUTE FUNCTION public.prevent_audit_mutation();
    END IF;
END; $$;

REVOKE ALL ON public.payment_webhook_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.payment_webhook_attempts TO service_role;

-- Ciphertext-only ingestion RPC
CREATE OR REPLACE FUNCTION public.ingest_payment_gateway_event(
    p_property_id UUID,
    p_gateway VARCHAR(50),
    p_external_event_id VARCHAR(255),
    p_event_type VARCHAR(100),
    p_payload_ciphertext TEXT,
    p_payload_dek_wrapped TEXT,
    p_payload_iv TEXT,
    p_payload_tag TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_event_id UUID;
BEGIN
    IF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Ingestion is restricted to service_role callers';
    END IF;

    IF p_payload_ciphertext IS NULL OR p_payload_dek_wrapped IS NULL OR p_payload_iv IS NULL OR p_payload_tag IS NULL THEN
        RAISE EXCEPTION 'INVALID_PAYLOAD: Plaintext ingestion prohibited. All envelope cipher fields required.';
    END IF;

    INSERT INTO public.payment_gateway_events (
        property_id, gateway, external_event_id, event_type,
        payload_ciphertext, payload_dek_wrapped, payload_iv, payload_tag
    ) VALUES (
        p_property_id, p_gateway, p_external_event_id, p_event_type,
        p_payload_ciphertext, p_payload_dek_wrapped, p_payload_iv, p_payload_tag
    )
    ON CONFLICT (property_id, gateway, external_event_id) DO UPDATE
        SET attempts = payment_gateway_events.attempts,
            updated_at = clock_timestamp()
    RETURNING id INTO v_event_id;

    RETURN v_event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ingest_payment_gateway_event(UUID, VARCHAR, VARCHAR, VARCHAR, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ingest_payment_gateway_event(UUID, VARCHAR, VARCHAR, VARCHAR, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- F-04: Batch Claim with Expired PROCESSING Event Recovery
CREATE OR REPLACE FUNCTION public.claim_unprocessed_payment_webhook_batch(
    p_worker_id VARCHAR(100),
    p_batch_size INT DEFAULT 10,
    p_lease_seconds INT DEFAULT 60
)
RETURNS TABLE (
    id UUID,
    property_id UUID,
    gateway VARCHAR(50),
    external_event_id VARCHAR(255),
    event_type VARCHAR(100),
    payload_ciphertext TEXT,
    payload_dek_wrapped TEXT,
    payload_iv TEXT,
    payload_tag TEXT,
    lease_token UUID,
    lease_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Webhook batch claiming restricted to service_role';
    END IF;

    IF p_batch_size < 1 OR p_batch_size > 100 THEN
        RAISE EXCEPTION 'INVALID_BATCH_SIZE: Batch size must be between 1 and 100';
    END IF;

    IF p_lease_seconds < 5 OR p_lease_seconds > 300 THEN
        RAISE EXCEPTION 'INVALID_LEASE_DURATION: Lease seconds must be between 5 and 300';
    END IF;

    RETURN QUERY
    UPDATE public.payment_gateway_events e
    SET lease_token = gen_random_uuid(),
        status = 'PROCESSING',
        lease_expires_at = clock_timestamp() + (p_lease_seconds || ' seconds')::INTERVAL,
        worker_id = p_worker_id,
        attempts = e.attempts + 1,
        updated_at = clock_timestamp()
    FROM (
        SELECT q.id FROM public.payment_gateway_events q
        WHERE (
            -- FIX-B: Select pending or failed events whose deferral period (if any) has elapsed
            (q.status IN ('PENDING', 'FAILED') AND (q.lease_expires_at IS NULL OR q.lease_expires_at <= clock_timestamp()))
            -- F-04: ALSO select abandoned/expired PROCESSING events for second-worker reclamation
            OR (q.status = 'PROCESSING' AND q.lease_expires_at < clock_timestamp())
        )
          AND q.attempts < 5
        ORDER BY q.created_at ASC
        LIMIT p_batch_size
        FOR UPDATE SKIP LOCKED
    ) sub
    WHERE e.id = sub.id
    RETURNING
        e.id,
        e.property_id,
        e.gateway,
        e.external_event_id,
        e.event_type,
        e.payload_ciphertext,
        e.payload_dek_wrapped,
        e.payload_iv,
        e.payload_tag,
        e.lease_token,
        e.lease_expires_at;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_unprocessed_payment_webhook_batch(VARCHAR, INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_unprocessed_payment_webhook_batch(VARCHAR, INT, INT) TO service_role;

-- Complete webhook event with lease token validation
CREATE OR REPLACE FUNCTION public.complete_payment_webhook_event(
    p_event_id UUID,
    p_lease_token UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_updated INT;
BEGIN
    IF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Restricted to service_role callers';
    END IF;

    UPDATE public.payment_gateway_events
    SET status = 'COMPLETED',
        lease_token = NULL,
        lease_expires_at = NULL,
        error_message = NULL,
        updated_at = clock_timestamp()
    WHERE id = p_event_id
      AND lease_token = p_lease_token
      AND status = 'PROCESSING'
      AND lease_expires_at >= clock_timestamp();

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN (v_updated > 0);
END;
$$;

REVOKE ALL ON FUNCTION public.complete_payment_webhook_event(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_payment_webhook_event(UUID, UUID) TO service_role;

-- Fail webhook event with failure diagnostics persistence
CREATE OR REPLACE FUNCTION public.fail_payment_webhook_event(
    p_event_id UUID,
    p_lease_token UUID,
    p_error_code VARCHAR(100),
    p_error_message TEXT,
    p_execution_metadata JSONB DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_event RECORD;
    v_new_status VARCHAR(50);
    v_clean_msg VARCHAR(500);
BEGIN
    IF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Restricted to service_role callers';
    END IF;

    SELECT * INTO v_event
    FROM public.payment_gateway_events
    WHERE id = p_event_id
      AND lease_token = p_lease_token
      AND status = 'PROCESSING'
      AND lease_expires_at >= clock_timestamp()
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    v_clean_msg := substring(trim(p_error_message) from 1 for 500);

    IF v_event.attempts >= 5 THEN
        v_new_status := 'DEAD_LETTER';
    ELSE
        v_new_status := 'FAILED';
    END IF;

    -- Persist diagnostics to append-only attempts table
    INSERT INTO public.payment_webhook_attempts (
        event_id, attempt_number, error_code, error_detail, state_transition, worker_id, execution_metadata
    ) VALUES (
        p_event_id,
        v_event.attempts,
        substring(trim(p_error_code) from 1 for 100),
        v_clean_msg,
        v_new_status,
        v_event.worker_id,
        p_execution_metadata
    );

    UPDATE public.payment_gateway_events
    SET status = v_new_status,
        error_message = v_clean_msg,
        lease_token = NULL,
        lease_expires_at = NULL,
        updated_at = clock_timestamp()
    WHERE id = p_event_id
      AND lease_token = p_lease_token
      AND status = 'PROCESSING'
      AND lease_expires_at >= clock_timestamp();

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.fail_payment_webhook_event(UUID, UUID, VARCHAR, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fail_payment_webhook_event(UUID, UUID, VARCHAR, TEXT, JSONB) TO service_role;

-- F-07: Concurrency-Safe Gateway Refund Finalizer with Mandatory Identity, Currency & Status Validation
-- Enforces non-nullable provider status, currency, provider payment ID, provider refund ID, and tenant matching
CREATE OR REPLACE FUNCTION public.process_gateway_refund_webhook_event(
    p_event_id UUID,
    p_lease_token UUID,
    p_gateway VARCHAR(50),
    p_gateway_refund_id VARCHAR(255),
    p_idempotency_key TEXT,
    p_provider_status VARCHAR(50),
    p_amount NUMERIC(12, 2),
    p_currency VARCHAR(3),
    p_gateway_payment_id VARCHAR(255),
    p_failure_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_event RECORD;
    v_refund_id_by_gw UUID := NULL;
    v_refund_id_by_key UUID := NULL;
    v_resolved_refund_id UUID := NULL;
    v_refund RECORD;
    v_payment RECORD;
    v_rows_affected INT := 0;
    v_total_settled NUMERIC(12, 2) := 0.00;
    v_new_payment_status VARCHAR(50);
    v_clean_status VARCHAR(50);
BEGIN
    -- 1. Validate service role caller
    IF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Webhook processing restricted to service_role callers';
    END IF;

    -- 2. Mandatory Parameter Validation: Provider Status (reject NULL, empty, blank, unsupported)
    -- Whitelist explicitly: succeeded, failed, canceled, pending
    IF p_provider_status IS NULL OR length(trim(p_provider_status)) = 0 THEN
        RAISE EXCEPTION 'INVALID_PROVIDER_STATUS: Mandatory provider status is required and cannot be NULL or blank';
    END IF;
    v_clean_status := lower(trim(p_provider_status));
    IF v_clean_status NOT IN ('succeeded', 'failed', 'canceled', 'pending') THEN
        RAISE EXCEPTION 'INVALID_PROVIDER_STATUS: Unrecognized provider status %. Permitted values are succeeded, failed, canceled, pending', p_provider_status;
    END IF;

    -- 3. Mandatory Parameter Validation: Currency (reject NULL, empty, blank)
    IF p_currency IS NULL OR length(trim(p_currency)) != 3 THEN
        RAISE EXCEPTION 'INVALID_CURRENCY: Mandatory callback currency is required and must be a 3-character ISO code';
    END IF;

    -- 4. Mandatory Parameter Validation: Amount (reject NULL, non-positive)
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION 'INVALID_AMOUNT: Mandatory callback refund amount must be a positive number';
    END IF;

    -- 5. Mandatory Parameter Validation: Gateway & Provider Identities (reject NULL, blank)
    IF p_gateway IS NULL OR length(trim(p_gateway)) = 0 THEN
        RAISE EXCEPTION 'INVALID_GATEWAY: Gateway identifier is required';
    END IF;
    IF p_gateway_refund_id IS NULL OR length(trim(p_gateway_refund_id)) = 0 THEN
        RAISE EXCEPTION 'INVALID_PROVIDER_REFUND_ID: Gateway refund ID is required in callback payload';
    END IF;
    IF p_gateway_payment_id IS NULL OR length(trim(p_gateway_payment_id)) = 0 THEN
        RAISE EXCEPTION 'INVALID_PROVIDER_PAYMENT_ID: Provider payment identity is required for gateway refund finalization';
    END IF;

    -- 6. Lock and validate webhook event record
    SELECT * INTO v_event
    FROM public.payment_gateway_events
    WHERE id = p_event_id
      AND lease_token = p_lease_token
      AND status = 'PROCESSING'
      AND lease_expires_at >= clock_timestamp()
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'LEASE_EXPIRED_OR_INVALID: Event % lease is invalid or expired', p_event_id;
    END IF;

    -- 7. Cross-validate gateway identity
    IF v_event.gateway IS DISTINCT FROM p_gateway THEN
        RAISE EXCEPTION 'GATEWAY_MISMATCH: Event gateway % does not match callback gateway %', v_event.gateway, p_gateway;
    END IF;

    -- 8. Explicit Typed Candidate Resolution with Mutual Agreement Check
    SELECT id INTO v_refund_id_by_gw
    FROM public.folio_refunds
    WHERE property_id = v_event.property_id
      AND gateway = p_gateway
      AND gateway_refund_id = trim(p_gateway_refund_id);

    IF p_idempotency_key IS NOT NULL AND length(trim(p_idempotency_key)) > 0 THEN
        SELECT id INTO v_refund_id_by_key
        FROM public.folio_refunds
        WHERE property_id = v_event.property_id
          AND gateway = p_gateway
          AND idempotency_key = trim(p_idempotency_key);
    END IF;

    IF v_refund_id_by_gw IS NULL AND v_refund_id_by_key IS NULL THEN
        RAISE EXCEPTION 'REFUND_NOT_FOUND: No refund record matches gateway_refund_id % or idempotency_key % in property %',
            p_gateway_refund_id, p_idempotency_key, v_event.property_id;
    END IF;

    IF v_refund_id_by_gw IS NOT NULL AND v_refund_id_by_key IS NOT NULL THEN
        IF v_refund_id_by_gw IS DISTINCT FROM v_refund_id_by_key THEN
            RAISE EXCEPTION 'AMBIGUOUS_REFUND_IDENTITY: gateway_refund_id and idempotency_key identify different refund records';
        END IF;
    END IF;

    v_resolved_refund_id := COALESCE(v_refund_id_by_gw, v_refund_id_by_key);

    -- 9. Row Lock Refund and Associated Payment
    SELECT * INTO v_refund
    FROM public.folio_refunds
    WHERE id = v_resolved_refund_id
    FOR UPDATE;

    SELECT * INTO v_payment
    FROM public.folio_payments
    WHERE id = v_refund.payment_id
    FOR UPDATE;

    -- 10. Rigorous Null-Safe Integrity Checks (IS DISTINCT FROM)
    IF v_refund.property_id IS DISTINCT FROM v_event.property_id THEN
        RAISE EXCEPTION 'CROSS_PROPERTY_REFUND_MISMATCH: Refund property % does not match event property %',
            v_refund.property_id, v_event.property_id;
    END IF;

    IF v_payment.property_id IS DISTINCT FROM v_event.property_id THEN
        RAISE EXCEPTION 'CROSS_PROPERTY_REFUND_MISMATCH: Payment property % does not match event property %',
            v_payment.property_id, v_event.property_id;
    END IF;

    IF v_refund.gateway IS DISTINCT FROM p_gateway OR v_payment.gateway IS DISTINCT FROM p_gateway THEN
        RAISE EXCEPTION 'GATEWAY_IDENTITY_MISMATCH: Refund/Payment gateway does not match %', p_gateway;
    END IF;

    -- Enforce provider payment ID match
    IF v_payment.gateway_payment_id IS NULL OR trim(p_gateway_payment_id) IS DISTINCT FROM trim(v_payment.gateway_payment_id) THEN
        RAISE EXCEPTION 'PAYMENT_IDENTITY_MISMATCH: Provider payment ID % does not match payment record %',
            p_gateway_payment_id, v_payment.gateway_payment_id;
    END IF;

    -- Enforce amount match
    IF p_amount IS DISTINCT FROM v_refund.amount THEN
        RAISE EXCEPTION 'AMOUNT_MISMATCH: Callback amount % does not match refund record %', p_amount, v_refund.amount;
    END IF;

    -- Enforce currency match (callback vs refund vs payment)
    IF upper(trim(p_currency)) IS DISTINCT FROM upper(trim(v_refund.currency)) THEN
        RAISE EXCEPTION 'CURRENCY_MISMATCH: Callback currency % does not match refund currency %', p_currency, v_refund.currency;
    END IF;

    IF upper(trim(p_currency)) IS DISTINCT FROM upper(trim(v_payment.currency)) OR v_refund.currency IS DISTINCT FROM v_payment.currency THEN
        RAISE EXCEPTION 'CURRENCY_MISMATCH: Refund currency % does not match payment currency %', v_refund.currency, v_payment.currency;
    END IF;

    -- 11. Single-Transition Settlement State Progression
    IF v_clean_status = 'succeeded' THEN
        IF v_refund.status = 'COMPLETED' THEN
            -- Already settled by previous event: no-op idempotent return
            -- Must verify lease completion succeeds; raise exception if lease lost
            IF NOT public.complete_payment_webhook_event(p_event_id, p_lease_token) THEN
                RAISE EXCEPTION 'WEBHOOK_LEASE_LOST: Event % lease token % has expired or was acquired by another worker',
                    p_event_id, p_lease_token;
            END IF;
            RETURN jsonb_build_object('success', true, 'status', 'ALREADY_SETTLED', 'refund_id', v_refund.id);
        END IF;

        IF v_refund.status NOT IN ('PENDING', 'PROCESSING') THEN
            RAISE EXCEPTION 'INVALID_REFUND_STATE: Cannot settle refund in % state', v_refund.status;
        END IF;

        UPDATE public.folio_refunds
        SET status = 'COMPLETED',
            gateway_refund_id = COALESCE(p_gateway_refund_id, gateway_refund_id),
            settled_at = clock_timestamp(),
            updated_at = clock_timestamp()
        WHERE id = v_resolved_refund_id
          AND status IN ('PENDING', 'PROCESSING');

        -- Recalculate total completed refunds on payment
        SELECT COALESCE(SUM(amount), 0.00) INTO v_total_settled
        FROM public.folio_refunds
        WHERE payment_id = v_refund.payment_id
          AND property_id = v_refund.property_id
          AND status = 'COMPLETED';

        IF v_total_settled >= v_payment.amount THEN
            v_new_payment_status := 'REFUNDED';
        ELSE
            v_new_payment_status := 'PARTIALLY_REFUNDED';
        END IF;

        UPDATE public.folio_payments
        SET status = v_new_payment_status,
            updated_at = clock_timestamp()
        WHERE id = v_refund.payment_id;

        -- Record Audit Event
        INSERT INTO public.folio_events (
            property_id, folio_id, event_type, actor_type, event_data
        ) VALUES (
            v_event.property_id,
            v_payment.folio_id,
            'PAYMENT_REFUNDED',
            'SYSTEM',
            jsonb_build_object(
                'refund_id', v_resolved_refund_id,
                'payment_id', v_refund.payment_id,
                'amount', p_amount,
                'gateway', p_gateway,
                'gateway_refund_id', p_gateway_refund_id,
                'payment_status', v_new_payment_status
            )
        );

        -- FIX-01: Never ignore Boolean result of complete_payment_webhook_event.
        -- Roll back entire transaction if lease completion failed (e.g. lease expired, stale worker)
        IF NOT public.complete_payment_webhook_event(p_event_id, p_lease_token) THEN
            RAISE EXCEPTION 'WEBHOOK_LEASE_LOST: Event % lease token % has expired or was acquired by another worker',
                p_event_id, p_lease_token;
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'status', 'COMPLETED',
            'refund_id', v_resolved_refund_id,
            'payment_id', v_refund.payment_id,
            'new_payment_status', v_new_payment_status
        );

    ELSIF v_clean_status IN ('failed', 'canceled') THEN
        IF v_refund.status = 'COMPLETED' THEN
            RAISE EXCEPTION 'SETTLEMENT_ALREADY_COMMITTED: Cannot fail refund that has already settled';
        END IF;

        UPDATE public.folio_refunds
        SET status = 'FAILED',
            failure_reason = COALESCE(p_failure_reason, 'Provider reported refund failure'),
            updated_at = clock_timestamp()
        WHERE id = v_resolved_refund_id
          AND status IN ('PENDING', 'PROCESSING');

        -- FIX-01: Check lease completion result
        IF NOT public.complete_payment_webhook_event(p_event_id, p_lease_token) THEN
            RAISE EXCEPTION 'WEBHOOK_LEASE_LOST: Event % lease token % has expired or was acquired by another worker',
                p_event_id, p_lease_token;
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'status', 'FAILED',
            'refund_id', v_resolved_refund_id,
            'reason', p_failure_reason
        );

    ELSE
        -- FIX-01: Provider status is 'pending'
        -- Provider acknowledged refund receipt, but banking settlement is pending.
        -- Link gateway refund ID if provided.
        UPDATE public.folio_refunds
        SET gateway_refund_id = COALESCE(p_gateway_refund_id, gateway_refund_id),
            updated_at = clock_timestamp()
        WHERE id = v_resolved_refund_id
          AND status IN ('PENDING', 'PROCESSING');

        -- Complete this webhook event lease so it does NOT remain stuck in PROCESSING
        IF NOT public.complete_payment_webhook_event(p_event_id, p_lease_token) THEN
            RAISE EXCEPTION 'WEBHOOK_LEASE_LOST: Event % lease token % has expired or was acquired by another worker',
                p_lease_token, p_event_id;
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'status', 'PENDING',
            'refund_id', v_resolved_refund_id,
            'message', 'Provider reported refund pending; awaiting terminal settlement callback'
        );
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.process_gateway_refund_webhook_event(UUID, UUID, VARCHAR, VARCHAR, TEXT, VARCHAR, NUMERIC, VARCHAR, VARCHAR, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_gateway_refund_webhook_event(UUID, UUID, VARCHAR, VARCHAR, TEXT, VARCHAR, NUMERIC, VARCHAR, VARCHAR, TEXT) TO service_role;

-- Release unfinalized webhook lease back to queue (deferral / graceful release)
CREATE OR REPLACE FUNCTION public.release_payment_webhook_event_lease(
    p_event_id UUID,
    p_lease_token UUID,
    p_defer_seconds INT DEFAULT 60
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_updated INT;
    v_clean_defer INT;
BEGIN
    IF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'PERMISSION_DENIED: Restricted to service_role callers';
    END IF;

    -- FIX-B: Safe, bounded deferral duration (1 to 3600 seconds, default 60)
    v_clean_defer := GREATEST(1, LEAST(COALESCE(p_defer_seconds, 60), 3600));

    -- FIX-B: Preserve lease ownership and fencing protections.
    -- Stale worker whose lease already expired cannot release or overwrite a lease
    -- acquired by another worker. Fencing predicate ensures matching lease_token,
    -- PROCESSING status, and active unexpired lease (lease_expires_at >= clock_timestamp()).
    UPDATE public.payment_gateway_events
    SET status = 'PENDING',
        lease_token = NULL,
        lease_expires_at = clock_timestamp() + (v_clean_defer || ' seconds')::INTERVAL,
        worker_id = NULL,
        updated_at = clock_timestamp()
    WHERE id = p_event_id
      AND lease_token = p_lease_token
      AND status = 'PROCESSING'
      AND lease_expires_at >= clock_timestamp();

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN (v_updated > 0);
END;
$$;

REVOKE ALL ON FUNCTION public.release_payment_webhook_event_lease(UUID, UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_payment_webhook_event_lease(UUID, UUID, INT) TO service_role;

-- Disabled Purge Procedure
CREATE OR REPLACE FUNCTION public.purge_archived_webhook_events(
    p_retention_days INT DEFAULT 90
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    RAISE EXCEPTION 'DISABLED_PROCEDURE: Destructive purge is revoked until cold-storage archive export pipeline is operational in Phase 3';
END;
$$;

REVOKE ALL ON FUNCTION public.purge_archived_webhook_events(INT) FROM PUBLIC, anon, authenticated, service_role;

-- ============================================================
-- SECTION 6: INVENTORY & OPERATIONAL GUARDS
-- ============================================================

CREATE OR REPLACE FUNCTION public.create_reservation_atomic(
    p_property_id UUID,
    p_guest_id UUID,
    p_room_type_id UUID,
    p_check_in_date DATE,
    p_check_out_date DATE,
    p_total_amount NUMERIC DEFAULT 0.00
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_res_id UUID;
    v_conf_number VARCHAR(50);
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext('room:' || p_room_type_id::text || ':' || p_check_in_date::text));

    v_conf_number := public.generate_reservation_confirmation_number(p_property_id);

    INSERT INTO public.reservations (
        property_id, primary_guest_id, status, confirmation_number,
        check_in_date, check_out_date, total_amount, currency
    ) VALUES (
        p_property_id, p_guest_id, 'CONFIRMED', v_conf_number,
        p_check_in_date, p_check_out_date, p_total_amount, 'USD'
    )
    RETURNING id INTO v_res_id;

    RETURN jsonb_build_object(
        'success', true,
        'reservation_id', v_res_id,
        'confirmation_number', v_conf_number
    );
END;
$$;

REVOKE ALL ON FUNCTION public.create_reservation_atomic(UUID, UUID, UUID, DATE, DATE, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_reservation_atomic(UUID, UUID, UUID, DATE, DATE, NUMERIC) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.delete_draft_purchase_order(
    p_po_id UUID,
    p_property_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_po RECORD;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        IF NOT (
            EXISTS (
                SELECT 1 FROM public.property_memberships pm
                JOIN public.roles r ON r.id = pm.role_id
                WHERE pm.property_id = p_property_id
                  AND pm.user_id = auth.uid()
                  AND pm.status = 'active'
                  AND r.code IN ('HOTEL_OWNER', 'GENERAL_MANAGER', 'PURCHASING_MANAGER', 'SUPER_ADMIN')
            ) OR public.is_platform_super_admin(auth.uid())
        ) THEN
            RAISE EXCEPTION 'PERMISSION_DENIED: User does not have purchasing manager permission for property %', p_property_id;
        END IF;
    ELSIF auth.role() != 'service_role' AND session_user NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
        RAISE EXCEPTION 'AUTHENTICATION_REQUIRED: Caller must be authenticated';
    END IF;

    SELECT * INTO v_po
    FROM public.purchase_orders
    WHERE id = p_po_id AND property_id = p_property_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'PO_NOT_FOUND: Purchase order % not found in property %', p_po_id, p_property_id;
    END IF;

    IF v_po.status != 'DRAFT' THEN
        RAISE EXCEPTION 'INVALID_PO_STATUS: Cannot delete purchase order with status %. Only DRAFT purchase orders can be deleted.', v_po.status;
    END IF;

    IF EXISTS (SELECT 1 FROM public.goods_receipts WHERE purchase_order_id = p_po_id) THEN
        RAISE EXCEPTION 'CANNOT_DELETE_PO: Goods receipts exist for purchase order %. Cannot delete.', p_po_id;
    END IF;

    DELETE FROM public.purchase_order_items WHERE purchase_order_id = p_po_id;
    DELETE FROM public.purchase_orders WHERE id = p_po_id AND property_id = p_property_id;

    RETURN jsonb_build_object(
        'success', true,
        'po_id', p_po_id,
        'message', 'Draft purchase order successfully deleted'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_draft_purchase_order(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_draft_purchase_order(UUID, UUID) TO authenticated, service_role;

-- Phase 3 Stubs
CREATE OR REPLACE FUNCTION public.process_night_audit(
    p_property_id UUID,
    p_audit_date DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    RAISE EXCEPTION 'NOT_IMPLEMENTED: process_night_audit is a Phase 3 stub (STUB-PHASE3-NIGHT-AUDIT)';
END;
$$;

REVOKE ALL ON FUNCTION public.process_night_audit(UUID, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_night_audit(UUID, DATE) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.handle_aiosell_webhook(
    p_property_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    RAISE EXCEPTION 'NOT_IMPLEMENTED: handle_aiosell_webhook is a Phase 3 stub (STUB-PHASE3-AIOSELL-CHANNEL-SYNC)';
END;
$$;

REVOKE ALL ON FUNCTION public.handle_aiosell_webhook(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.handle_aiosell_webhook(UUID, JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.process_payment_webhook(
    p_property_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    RAISE EXCEPTION 'NOT_IMPLEMENTED: process_payment_webhook is a Phase 3 stub (STUB-PHASE3-ENCRYPTED-WEBHOOK)';
END;
$$;

REVOKE ALL ON FUNCTION public.process_payment_webhook(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_payment_webhook(UUID, JSONB) TO service_role;

-- Public Booking Settings RPC
CREATE OR REPLACE FUNCTION public.get_public_booking_settings(
    p_property_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_property RECORD;
    v_settings RECORD;
BEGIN
    SELECT * INTO v_property
    FROM public.properties
    WHERE id = p_property_id AND status = 'active';

    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'PROPERTY_NOT_FOUND_OR_INACTIVE');
    END IF;

    SELECT * INTO v_settings
    FROM public.property_settings
    WHERE property_id = p_property_id;

    RETURN jsonb_build_object(
        'property_id', v_property.id,
        'name', v_property.name,
        'currency', v_property.currency,
        'timezone', v_property.timezone,
        'check_in_time', COALESCE(v_settings.check_in_time, '15:00'),
        'check_out_time', COALESCE(v_settings.check_out_time, '11:00'),
        'is_public_booking_enabled', COALESCE(v_settings.is_public_booking_enabled, TRUE)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_booking_settings(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_guest_food_orders(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_guest_food_order_detail(UUID, UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_guest_service_requests(UUID) TO anon, authenticated, service_role;

-- ============================================================
-- SECTION 7: RETIRE OBSOLETE PLAINTEXT WEBHOOK OVERLOADS
-- ============================================================
DROP FUNCTION IF EXISTS public.handle_stripe_webhook(UUID, JSONB);
DROP FUNCTION IF EXISTS public.handle_razorpay_webhook(UUID, JSONB);

-- ============================================================
-- SECTION 8: TENANT ISOLATION POLICIES ON INTEGRATIONS
-- ============================================================
DROP POLICY IF EXISTS "Staff can view integrations" ON public.property_integrations;
DROP POLICY IF EXISTS "Staff can manage integrations" ON public.property_integrations;
DROP POLICY IF EXISTS "Tenant staff can view integrations" ON public.property_integrations;
DROP POLICY IF EXISTS "Tenant managers can modify integrations" ON public.property_integrations;

CREATE POLICY "Tenant staff can view integrations" ON public.property_integrations
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.property_memberships pm
            WHERE pm.property_id = property_integrations.property_id
              AND pm.user_id = auth.uid()
              AND pm.status = 'active'
        ) OR public.is_platform_super_admin(auth.uid())
    );

CREATE POLICY "Tenant managers can modify integrations" ON public.property_integrations
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.property_memberships pm
            JOIN public.roles r ON r.id = pm.role_id
            WHERE pm.property_id = property_integrations.property_id
              AND pm.user_id = auth.uid()
              AND pm.status = 'active'
              AND r.code IN ('HOTEL_OWNER', 'GENERAL_MANAGER', 'SUPER_ADMIN')
        ) OR public.is_platform_super_admin(auth.uid())
    );

COMMIT;
-- END OF MIGRATION 20261120000001_phase2a_architecture_closure.sql
