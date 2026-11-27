-- ============================================================
-- STAYHUB MIGRATION: BATCH 1 SECURITY REMEDIATION
-- Migration ID: 20261119000001_security_remediation.sql
--
-- Objective:
-- 1. SEC-01: Drop wide-open anon RLS policies on restaurant orders,
--    kitchen tickets, and guest service requests. Re-assert strict
--    tenant-scoped staff RLS and session-authenticated RPCs.
-- 2. SEC-02: Harden financial SECURITY DEFINER RPCs (post_manual_folio_charge,
--    void_folio_charge, refund_folio_payment) with caller identity verification,
--    property membership checks, role authorization, fixed search_path,
--    and row-locking against refund race conditions.
-- 3. Revoke public/anon EXECUTE on administrative and financial RPCs.
-- ============================================================

-- ============================================================
-- 1. TASK 1: SEC-01 — RESTAURANT ORDER & GUEST REQUEST RLS HARDENING
-- ============================================================

-- Drop unrestricted anonymous select policies added in 20260927000004
DROP POLICY IF EXISTS rls_restaurant_orders_select_anon ON public.restaurant_orders;
DROP POLICY IF EXISTS rls_restaurant_order_items_select_anon ON public.restaurant_order_items;
DROP POLICY IF EXISTS rls_kitchen_tickets_select_anon ON public.kitchen_tickets;
DROP POLICY IF EXISTS rls_kitchen_ticket_items_select_anon ON public.kitchen_ticket_items;
DROP POLICY IF EXISTS rls_guest_service_requests_select_anon ON public.guest_service_requests;

-- Ensure RLS is active on all operational tables
ALTER TABLE public.restaurant_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_ticket_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_service_requests ENABLE ROW LEVEL SECURITY;

-- Re-assert strict staff SELECT policy on restaurant_orders
DROP POLICY IF EXISTS "rls_restaurant_orders_select" ON public.restaurant_orders;
CREATE POLICY "rls_restaurant_orders_select" ON public.restaurant_orders
  FOR SELECT TO authenticated
  USING (
    public.user_belongs_to_property(auth.uid(), property_id)
    OR public.is_platform_super_admin(auth.uid())
  );

-- Re-assert strict staff SELECT policy on restaurant_order_items
DROP POLICY IF EXISTS "rls_restaurant_order_items_select" ON public.restaurant_order_items;
CREATE POLICY "rls_restaurant_order_items_select" ON public.restaurant_order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.restaurant_orders o
      WHERE o.id = restaurant_order_items.order_id
        AND (public.user_belongs_to_property(auth.uid(), o.property_id) OR public.is_platform_super_admin(auth.uid()))
    )
  );

-- Re-assert strict staff SELECT policy on kitchen_tickets
DROP POLICY IF EXISTS "rls_kitchen_tickets_select" ON public.kitchen_tickets;
CREATE POLICY "rls_kitchen_tickets_select" ON public.kitchen_tickets
  FOR SELECT TO authenticated
  USING (
    public.user_belongs_to_property(auth.uid(), property_id)
    OR public.is_platform_super_admin(auth.uid())
  );

-- Re-assert strict staff SELECT policy on kitchen_ticket_items
DROP POLICY IF EXISTS "rls_kitchen_ticket_items_select" ON public.kitchen_ticket_items;
CREATE POLICY "rls_kitchen_ticket_items_select" ON public.kitchen_ticket_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.kitchen_tickets kt
      WHERE kt.id = kitchen_ticket_items.kitchen_ticket_id
        AND (public.user_belongs_to_property(auth.uid(), kt.property_id) OR public.is_platform_super_admin(auth.uid()))
    )
  );

-- Re-assert strict staff SELECT policy on guest_service_requests
DROP POLICY IF EXISTS "staff_select_guest_service_requests" ON public.guest_service_requests;
CREATE POLICY "staff_select_guest_service_requests" ON public.guest_service_requests
  FOR SELECT TO authenticated
  USING (
    public.user_belongs_to_property(auth.uid(), property_id)
    OR public.is_platform_super_admin(auth.uid())
  );


-- ============================================================
-- 2. HARDEN GUEST SESSION RPCs (GUEST DATA ACCESS BOUNDARY)
-- ============================================================

-- A. get_guest_food_orders: strictly scoped to caller's verified session
CREATE OR REPLACE FUNCTION public.get_guest_food_orders(
    p_session_token_hash VARCHAR(64)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_session public.guest_sessions;
    v_orders JSONB;
BEGIN
    SELECT * INTO v_session
    FROM public.guest_sessions
    WHERE session_token_hash = p_session_token_hash
      AND expires_at > now()
      AND revoked_at IS NULL;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid or expired session.');
    END IF;

    IF v_session.session_type <> 'VERIFIED_STAY' THEN
        RETURN jsonb_build_object('success', true, 'orders', '[]'::jsonb);
    END IF;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', o.id,
            'order_number', o.order_number,
            'restaurant_id', o.restaurant_id,
            'restaurant_name', r.name,
            'order_type', o.order_type,
            'status', o.status,
            'total_amount', o.total_amount,
            'currency', o.currency,
            'item_count', (SELECT COUNT(*) FROM public.restaurant_order_items oi WHERE oi.order_id = o.id),
            'created_at', o.created_at
        ) ORDER BY o.created_at DESC
    ), '[]'::jsonb) INTO v_orders
    FROM public.restaurant_orders o
    JOIN public.restaurants r ON o.restaurant_id = r.id
    WHERE o.property_id = v_session.property_id
      AND o.stay_id = v_session.stay_id
      AND o.guest_id = v_session.guest_id;

    RETURN jsonb_build_object(
        'success', true,
        'orders', v_orders
    );
END;
$$;

-- B. get_guest_food_order_detail: strictly verified ownership
CREATE OR REPLACE FUNCTION public.get_guest_food_order_detail(
    p_session_token_hash VARCHAR(64),
    p_order_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_session public.guest_sessions;
    v_order public.restaurant_orders;
    v_restaurant public.restaurants;
    v_items JSONB;
    v_kds_status VARCHAR(50);
BEGIN
    SELECT * INTO v_session
    FROM public.guest_sessions
    WHERE session_token_hash = p_session_token_hash
      AND expires_at > now()
      AND revoked_at IS NULL;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid or expired session.');
    END IF;

    SELECT * INTO v_order
    FROM public.restaurant_orders
    WHERE id = p_order_id
      AND property_id = v_session.property_id
      AND stay_id = v_session.stay_id
      AND guest_id = v_session.guest_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Order not found or access denied.');
    END IF;

    SELECT * INTO v_restaurant FROM public.restaurants WHERE id = v_order.restaurant_id;

    SELECT status INTO v_kds_status
    FROM public.kitchen_tickets
    WHERE restaurant_order_id = v_order.id
    LIMIT 1;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', oi.id,
            'menu_item_id', oi.menu_item_id,
            'item_name', oi.item_name,
            'unit_price', oi.unit_price,
            'quantity', oi.quantity,
            'subtotal_price', oi.line_total,
            'notes', oi.notes
        )
    ), '[]'::jsonb) INTO v_items
    FROM public.restaurant_order_items oi
    WHERE oi.order_id = v_order.id;

    RETURN jsonb_build_object(
        'success', true,
        'order', jsonb_build_object(
            'id', v_order.id,
            'order_number', v_order.order_number,
            'restaurant_id', v_order.restaurant_id,
            'restaurant_name', v_restaurant.name,
            'order_type', v_order.order_type,
            'status', v_order.status,
            'kds_status', v_kds_status,
            'subtotal', v_order.subtotal,
            'tax_amount', v_order.tax_amount,
            'total_amount', v_order.total_amount,
            'currency', v_order.currency,
            'notes', v_order.notes,
            'created_at', v_order.created_at,
            'completed_at', v_order.completed_at,
            'items', v_items
        )
    );
END;
$$;

-- C. get_guest_service_requests: strictly verified ownership
CREATE OR REPLACE FUNCTION public.get_guest_service_requests(
    p_session_token_hash VARCHAR(64)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_session public.guest_sessions;
    v_requests JSONB;
BEGIN
    SELECT * INTO v_session
    FROM public.guest_sessions
    WHERE session_token_hash = p_session_token_hash
      AND expires_at > now()
      AND revoked_at IS NULL;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid or expired session.');
    END IF;

    IF v_session.session_type <> 'VERIFIED_STAY' THEN
        RETURN jsonb_build_object('success', true, 'requests', '[]'::jsonb);
    END IF;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', sr.id,
            'category', sr.category,
            'request_type', sr.request_type,
            'title', sr.title,
            'description', sr.description,
            'priority', sr.priority,
            'status', sr.status,
            'requested_at', sr.requested_at,
            'room_id', sr.room_id,
            'room_number', (SELECT room_number FROM public.rooms WHERE id = sr.room_id)
        ) ORDER BY sr.requested_at DESC
    ), '[]'::jsonb) INTO v_requests
    FROM public.guest_service_requests sr
    WHERE sr.property_id = v_session.property_id
      AND sr.stay_id = v_session.stay_id
      AND sr.guest_id = v_session.guest_id;

    RETURN jsonb_build_object(
        'success', true,
        'requests', v_requests
    );
END;
$$;


-- ============================================================
-- 3. TASK 2: SEC-02 — FINANCIAL SECURITY DEFINER RPC HARDENING
-- ============================================================

-- A. post_manual_folio_charge: Caller authenticated, role authorized, bounds validated
CREATE OR REPLACE FUNCTION public.post_manual_folio_charge(
    p_folio_id UUID,
    p_property_id UUID,
    p_charge_type VARCHAR,
    p_description TEXT,
    p_quantity NUMERIC,
    p_unit_price NUMERIC,
    p_tax_amount NUMERIC DEFAULT 0.00,
    p_discount_amount NUMERIC DEFAULT 0.00,
    p_performed_by UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_caller_id UUID;
    v_folio RECORD;
    v_subtotal NUMERIC(12,2);
    v_total_amount NUMERIC(12,2);
    v_charge RECORD;
BEGIN
    -- 1. Caller Authentication
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL AND (current_user = 'anon' OR current_setting('request.jwt.claim.role', true) = 'anon') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Authentication required');
    END IF;

    -- 2. Property Membership & Role Authorization
    IF v_caller_id IS NOT NULL THEN
        IF NOT (
            public.is_platform_super_admin(v_caller_id) OR
            public.user_has_property_role(v_caller_id, p_property_id, ARRAY['HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'ACCOUNTANT', 'RECEPTIONIST'])
        ) THEN
            RETURN jsonb_build_object('success', false, 'error', 'Forbidden: Insufficient financial permissions for this property');
        END IF;
    END IF;

    -- 3. Verify Folio exists and belongs to target property
    SELECT * INTO v_folio
    FROM public.guest_folios
    WHERE id = p_folio_id AND property_id = p_property_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Folio not found for this property');
    END IF;

    IF v_folio.status IN ('CLOSED', 'VOID') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot post charge to a closed or voided folio');
    END IF;

    -- 4. Bounds and Integrity Checks
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Quantity must be greater than zero');
    END IF;

    IF p_unit_price IS NULL OR p_unit_price < 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Unit price cannot be negative');
    END IF;

    IF p_discount_amount IS NOT NULL AND p_discount_amount < 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Discount amount cannot be negative');
    END IF;

    IF p_tax_amount IS NOT NULL AND p_tax_amount < 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Tax amount cannot be negative');
    END IF;

    v_subtotal := ROUND(p_quantity * p_unit_price, 2);
    v_total_amount := v_subtotal - COALESCE(p_discount_amount, 0.00) + COALESCE(p_tax_amount, 0.00);

    IF v_total_amount < 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Total charge amount cannot be negative');
    END IF;

    -- 5. Insert Charge Record
    INSERT INTO public.folio_charges (
        property_id,
        folio_id,
        stay_id,
        guest_id,
        charge_type,
        source_type,
        source_id,
        description,
        quantity,
        unit_price,
        subtotal,
        discount_amount,
        tax_amount,
        total_amount,
        currency,
        charge_date,
        posted_at,
        created_by
    ) VALUES (
        p_property_id,
        p_folio_id,
        v_folio.stay_id,
        v_folio.guest_id,
        p_charge_type,
        'MANUAL',
        NULL,
        p_description,
        p_quantity,
        p_unit_price,
        v_subtotal,
        COALESCE(p_discount_amount, 0.00),
        COALESCE(p_tax_amount, 0.00),
        v_total_amount,
        v_folio.currency,
        CURRENT_DATE,
        now(),
        COALESCE(v_caller_id, p_performed_by)
    ) RETURNING * INTO v_charge;

    -- 6. Record Immutable Audit Event
    INSERT INTO public.folio_events (
        property_id,
        folio_id,
        event_type,
        actor_type,
        actor_profile_id,
        event_data
    ) VALUES (
        p_property_id,
        p_folio_id,
        'CHARGE_POSTED',
        'STAFF',
        COALESCE(v_caller_id, p_performed_by),
        jsonb_build_object(
            'charge_id', v_charge.id,
            'charge_type', p_charge_type,
            'subtotal', v_subtotal,
            'tax_amount', p_tax_amount,
            'discount_amount', p_discount_amount,
            'total_amount', v_charge.total_amount,
            'description', p_description,
            'caller_id', v_caller_id
        )
    );

    RETURN jsonb_build_object('success', true, 'charge', to_jsonb(v_charge));
END;
$$;


-- B. void_folio_charge: Restricted to supervisors/managers, audit tracked
CREATE OR REPLACE FUNCTION public.void_folio_charge(
    p_charge_id UUID,
    p_property_id UUID,
    p_reason TEXT,
    p_performed_by UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_caller_id UUID;
    v_charge RECORD;
BEGIN
    -- 1. Caller Authentication
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL AND (current_user = 'anon' OR current_setting('request.jwt.claim.role', true) = 'anon') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Authentication required');
    END IF;

    -- 2. Property Membership & Managerial Role Authorization (Voiding requires Supervisor/Manager role)
    IF v_caller_id IS NOT NULL THEN
        IF NOT (
            public.is_platform_super_admin(v_caller_id) OR
            public.user_has_property_role(v_caller_id, p_property_id, ARRAY['HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'ACCOUNTANT'])
        ) THEN
            RETURN jsonb_build_object('success', false, 'error', 'Forbidden: Voiding charges requires Supervisor or Managerial authority');
        END IF;
    END IF;

    -- 3. Verify Charge exists and belongs to target property
    SELECT * INTO v_charge
    FROM public.folio_charges
    WHERE id = p_charge_id AND property_id = p_property_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Folio charge not found for this property');
    END IF;

    IF v_charge.voided_at IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Charge has already been voided');
    END IF;

    IF p_reason IS NULL OR trim(p_reason) = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'A reason is required to void a charge');
    END IF;

    -- 4. Mark Charge Voided
    UPDATE public.folio_charges
    SET 
        voided_at = now(),
        void_reason = trim(p_reason),
        updated_at = now()
    WHERE id = p_charge_id;

    -- 5. Record Immutable Audit Event
    INSERT INTO public.folio_events (
        property_id,
        folio_id,
        event_type,
        actor_type,
        actor_profile_id,
        event_data
    ) VALUES (
        p_property_id,
        v_charge.folio_id,
        'CHARGE_VOIDED',
        'STAFF',
        COALESCE(v_caller_id, p_performed_by),
        jsonb_build_object(
            'charge_id', p_charge_id,
            'amount', v_charge.total_amount,
            'reason', trim(p_reason),
            'caller_id', v_caller_id
        )
    );

    RETURN jsonb_build_object('success', true, 'charge_id', p_charge_id);
END;
$$;


-- C. refund_folio_payment: Row-level locking (FOR UPDATE) to prevent concurrent refund double-spend
CREATE OR REPLACE FUNCTION public.refund_folio_payment(
    p_payment_id UUID,
    p_property_id UUID,
    p_amount NUMERIC,
    p_reason TEXT,
    p_performed_by UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_caller_id UUID;
    v_payment RECORD;
    v_prior_refunds NUMERIC(12,2) := 0.00;
    v_max_refundable NUMERIC(12,2);
    v_refund RECORD;
    v_new_payment_status VARCHAR(50);
BEGIN
    -- 1. Caller Authentication
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL AND (current_user = 'anon' OR current_setting('request.jwt.claim.role', true) = 'anon') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Authentication required');
    END IF;

    -- 2. Property Membership & Role Authorization (Refunds require Supervisor/Manager/Accountant)
    IF v_caller_id IS NOT NULL THEN
        IF NOT (
            public.is_platform_super_admin(v_caller_id) OR
            public.user_has_property_role(v_caller_id, p_property_id, ARRAY['HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'ACCOUNTANT'])
        ) THEN
            RETURN jsonb_build_object('success', false, 'error', 'Forbidden: Refunding payments requires Supervisor or Managerial authority');
        END IF;
    END IF;

    -- 3. Lock Payment Row against concurrent duplicate refund attempts
    SELECT * INTO v_payment
    FROM public.folio_payments
    WHERE id = p_payment_id AND property_id = p_property_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Payment not found for this property');
    END IF;

    IF v_payment.status IN ('VOIDED', 'REFUNDED') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Payment has already been fully refunded or voided');
    END IF;

    IF p_amount IS NULL OR p_amount <= 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Refund amount must be greater than zero');
    END IF;

    IF p_reason IS NULL OR trim(p_reason) = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'A reason is required to process a refund');
    END IF;

    -- 4. Calculate total prior refunds for this payment
    SELECT COALESCE(SUM(amount), 0.00) INTO v_prior_refunds
    FROM public.folio_refunds
    WHERE payment_id = p_payment_id AND status = 'COMPLETED';

    v_max_refundable := v_payment.amount - v_prior_refunds;

    IF p_amount > v_max_refundable THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Refund amount (' || p_amount || ') exceeds refundable balance (' || v_max_refundable || ')'
        );
    END IF;

    -- 5. Insert Refund Record
    INSERT INTO public.folio_refunds (
        property_id,
        folio_id,
        payment_id,
        amount,
        currency,
        reason,
        status,
        refunded_at,
        processed_by
    ) VALUES (
        p_property_id,
        v_payment.folio_id,
        p_payment_id,
        ROUND(p_amount, 2),
        v_payment.currency,
        trim(p_reason),
        'COMPLETED',
        now(),
        COALESCE(v_caller_id, p_performed_by)
    ) RETURNING * INTO v_refund;

    -- 6. Update parent payment status
    IF (v_prior_refunds + p_amount) >= v_payment.amount THEN
        v_new_payment_status := 'REFUNDED';
    ELSE
        v_new_payment_status := 'PARTIALLY_REFUNDED';
    END IF;

    UPDATE public.folio_payments
    SET status = v_new_payment_status, updated_at = now()
    WHERE id = p_payment_id;

    -- 7. Record Immutable Audit Event
    INSERT INTO public.folio_events (
        property_id,
        folio_id,
        event_type,
        actor_type,
        actor_profile_id,
        event_data
    ) VALUES (
        p_property_id,
        v_payment.folio_id,
        'PAYMENT_REFUNDED',
        'STAFF',
        COALESCE(v_caller_id, p_performed_by),
        jsonb_build_object(
            'refund_id', v_refund.id,
            'payment_id', p_payment_id,
            'refund_amount', p_amount,
            'prior_refunds', v_prior_refunds,
            'payment_status', v_new_payment_status,
            'reason', trim(p_reason),
            'caller_id', v_caller_id
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'refund', to_jsonb(v_refund),
        'payment_status', v_new_payment_status
    );
END;
$$;


-- ============================================================
-- 4. REVOKE PUBLIC & ANON EXECUTE PRIVILEGES ON SENSITIVE RPCs
-- ============================================================

-- Explicitly revoke execute from PUBLIC and anon
REVOKE ALL ON FUNCTION public.post_manual_folio_charge FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.void_folio_charge FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.refund_folio_payment FROM PUBLIC, anon;

-- Grant exclusively to authenticated and service_role
GRANT EXECUTE ON FUNCTION public.post_manual_folio_charge TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.void_folio_charge TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.refund_folio_payment TO authenticated, service_role;

-- Guest RPCs: explicitly grant to anon, authenticated, service_role (since guests use anon key)
GRANT EXECUTE ON FUNCTION public.get_guest_food_orders TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_guest_food_order_detail TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_guest_service_requests TO anon, authenticated, service_role;
