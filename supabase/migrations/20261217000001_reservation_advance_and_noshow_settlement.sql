-- ============================================================
-- RESERVATION ADVANCE PAYMENTS, NO-SHOW ROOM RELEASE & REFUND RBAC
-- 1. Fix sync_reservation_to_rooms() so NO_SHOW also sets is_cancelled = true
--    (releases room inventory regardless of whether updated via /front-desk or /bookings).
-- 2. Add reservation_advance_payments ledger table + reservations summary columns.
-- 3. Add RPCs:
--    - record_reservation_advance
--    - settle_reservation_advance (refunds strictly GM / Owner / SuperAdmin only)
--    - apply_reservation_advances_to_folio (auto-credits folio at check-in)
-- 4. Update check_in_reservation_room & mark_reservation_no_show.
-- ============================================================

-- 1. Fix trigger so NO_SHOW and CANCELLED both release reserved rooms immediately
CREATE OR REPLACE FUNCTION public.sync_reservation_to_rooms()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE public.reservation_rooms
    SET
        check_in_date = NEW.check_in_date,
        check_out_date = NEW.check_out_date,
        is_cancelled = (NEW.status IN ('CANCELLED', 'NO_SHOW')),
        updated_at = now()
    WHERE reservation_id = NEW.id;

    RETURN NEW;
END;
$$;

-- Backfill any historical NO_SHOW reservations whose room rows weren't marked cancelled
UPDATE public.reservation_rooms rr
SET is_cancelled = true,
    updated_at = now()
FROM public.reservations r
WHERE rr.reservation_id = r.id
  AND r.status IN ('CANCELLED', 'NO_SHOW')
  AND rr.is_cancelled = false;

-- 2. Summary columns on reservations
ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS advance_paid NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (advance_paid >= 0),
  ADD COLUMN IF NOT EXISTS advance_retained NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (advance_retained >= 0),
  ADD COLUMN IF NOT EXISTS advance_refunded NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (advance_refunded >= 0);

-- 3. Pre-check-in Reservation Advance Payments table
CREATE TABLE IF NOT EXISTS public.reservation_advance_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    reservation_id UUID NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
    guest_id UUID NOT NULL REFERENCES public.guests(id) ON DELETE RESTRICT,
    payment_reference VARCHAR(60) NOT NULL,
    payment_method VARCHAR(50) NOT NULL CHECK (payment_method IN ('CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'ONLINE', 'WALLET', 'OTHER')),
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status VARCHAR(30) NOT NULL DEFAULT 'HELD'
      CHECK (status IN ('HELD', 'APPLIED_TO_FOLIO', 'FORFEITED', 'REFUNDED', 'PARTIALLY_REFUNDED', 'VOIDED')),
    retained_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (retained_amount >= 0),
    refunded_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (refunded_amount >= 0),
    refund_method VARCHAR(50) CHECK (refund_method IS NULL OR refund_method IN ('CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'ONLINE', 'WALLET', 'OTHER')),
    refund_reason TEXT,
    refunded_at TIMESTAMPTZ,
    refunded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    transferred_folio_id UUID REFERENCES public.guest_folios(id) ON DELETE SET NULL,
    transferred_folio_payment_id UUID REFERENCES public.folio_payments(id) ON DELETE SET NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    received_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_res_adv_pay_prop_ref UNIQUE (property_id, payment_reference),
    CONSTRAINT chk_res_adv_amounts CHECK (retained_amount + refunded_amount <= amount)
);

CREATE INDEX IF NOT EXISTS idx_res_adv_payments_res_id
  ON public.reservation_advance_payments(reservation_id);
CREATE INDEX IF NOT EXISTS idx_res_adv_payments_prop_status
  ON public.reservation_advance_payments(property_id, status, received_at DESC);

-- RLS Policies
ALTER TABLE public.reservation_advance_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS res_adv_select_policy ON public.reservation_advance_payments;
CREATE POLICY res_adv_select_policy ON public.reservation_advance_payments
  FOR SELECT TO authenticated
  USING (public.user_belongs_to_property(auth.uid(), property_id));

DROP POLICY IF EXISTS res_adv_insert_policy ON public.reservation_advance_payments;
CREATE POLICY res_adv_insert_policy ON public.reservation_advance_payments
  FOR INSERT TO authenticated
  WITH CHECK (
    public.user_has_property_role(
      auth.uid(),
      property_id,
      ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'RECEPTIONIST', 'ACCOUNTANT']
    )
  );

DROP POLICY IF EXISTS res_adv_update_policy ON public.reservation_advance_payments;
CREATE POLICY res_adv_update_policy ON public.reservation_advance_payments
  FOR UPDATE TO authenticated
  USING (
    public.user_has_property_role(
      auth.uid(),
      property_id,
      ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER']
    )
  )
  WITH CHECK (
    public.user_has_property_role(
      auth.uid(),
      property_id,
      ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER']
    )
  );

GRANT SELECT, INSERT, UPDATE ON public.reservation_advance_payments TO authenticated;
GRANT ALL ON public.reservation_advance_payments TO service_role;

-- 4. Keep reservations.advance_* summary columns synced automatically
CREATE OR REPLACE FUNCTION public.sync_reservation_advance_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_res_id UUID;
BEGIN
    v_res_id := COALESCE(NEW.reservation_id, OLD.reservation_id);
    IF v_res_id IS NULL THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    UPDATE public.reservations r
    SET
        advance_paid = COALESCE((
            SELECT SUM(amount) FROM public.reservation_advance_payments
            WHERE reservation_id = v_res_id AND status <> 'VOIDED'
        ), 0.00),
        advance_retained = COALESCE((
            SELECT SUM(retained_amount) FROM public.reservation_advance_payments
            WHERE reservation_id = v_res_id AND status <> 'VOIDED'
        ), 0.00),
        advance_refunded = COALESCE((
            SELECT SUM(refunded_amount) FROM public.reservation_advance_payments
            WHERE reservation_id = v_res_id AND status <> 'VOIDED'
        ), 0.00),
        updated_at = now()
    WHERE r.id = v_res_id;

    RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_reservation_advance_totals ON public.reservation_advance_payments;
CREATE TRIGGER trg_sync_reservation_advance_totals
AFTER INSERT OR UPDATE OR DELETE ON public.reservation_advance_payments
FOR EACH ROW
EXECUTE FUNCTION public.sync_reservation_advance_totals();

-- 5. RPC: Record Advance Payment on a Reservation
CREATE OR REPLACE FUNCTION public.record_reservation_advance(
    p_property_id UUID,
    p_reservation_id UUID,
    p_amount NUMERIC,
    p_payment_method VARCHAR(50) DEFAULT 'UPI',
    p_payment_reference VARCHAR(60) DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_auth_uid UUID;
    v_profile_id UUID;
    v_res RECORD;
    v_ref VARCHAR(60);
    v_method VARCHAR(50);
    v_adv RECORD;
BEGIN
    v_auth_uid := auth.uid();
    IF v_auth_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required to record advance payment.';
    END IF;

    IF NOT public.user_has_property_role(
        v_auth_uid,
        p_property_id,
        ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'RECEPTIONIST', 'ACCOUNTANT']
    ) THEN
        RAISE EXCEPTION 'Unauthorized: permission required to record advance payment.';
    END IF;

    IF COALESCE(p_amount, 0) <= 0 THEN
        RAISE EXCEPTION 'Advance payment amount must be greater than zero.';
    END IF;

    SELECT * INTO v_res
    FROM public.reservations
    WHERE id = p_reservation_id AND property_id = p_property_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation not found for this property.';
    END IF;

    IF v_res.status IN ('CANCELLED', 'NO_SHOW', 'COMPLETED') THEN
        RAISE EXCEPTION 'Cannot record booking advance for reservation with status %.', v_res.status;
    END IF;

    v_method := UPPER(COALESCE(NULLIF(TRIM(p_payment_method), ''), 'UPI'));
    IF v_method NOT IN ('CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'ONLINE', 'WALLET', 'OTHER') THEN
        RAISE EXCEPTION 'Invalid payment method: %', v_method;
    END IF;

    v_profile_id := public.resolve_profile_id_from_auth(v_auth_uid);

    v_ref := COALESCE(
        NULLIF(TRIM(p_payment_reference), ''),
        'ADV-' || to_char((now() AT TIME ZONE 'Asia/Kolkata')::date, 'YY') || '-' || LPAD(nextval('public.payment_ref_seq')::text, 6, '0')
    );

    INSERT INTO public.reservation_advance_payments (
        property_id,
        reservation_id,
        guest_id,
        payment_reference,
        payment_method,
        amount,
        currency,
        status,
        received_at,
        received_by,
        notes
    ) VALUES (
        p_property_id,
        p_reservation_id,
        v_res.primary_guest_id,
        v_ref,
        v_method,
        ROUND(p_amount, 2),
        COALESCE(v_res.currency, 'INR'),
        'HELD',
        now(),
        v_profile_id,
        NULLIF(TRIM(p_notes), '')
    ) RETURNING * INTO v_adv;

    RETURN jsonb_build_object(
        'success', true,
        'advance_id', v_adv.id,
        'payment_reference', v_adv.payment_reference,
        'amount', v_adv.amount
    );
END;
$$;

REVOKE ALL ON FUNCTION public.record_reservation_advance(UUID, UUID, NUMERIC, VARCHAR, VARCHAR, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_reservation_advance(UUID, UUID, NUMERIC, VARCHAR, VARCHAR, TEXT) TO authenticated, service_role;

-- 6. RPC: Settle Held Advance on No-Show / Cancellation
-- STRICT RBAC: Only SUPER_ADMIN, HOTEL_OWNER, GENERAL_MANAGER can approve/issue refunds.
CREATE OR REPLACE FUNCTION public.settle_reservation_advance(
    p_property_id UUID,
    p_reservation_id UUID,
    p_settlement_action VARCHAR(30),
    p_refund_amount NUMERIC DEFAULT 0,
    p_refund_method VARCHAR(50) DEFAULT 'CASH',
    p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_auth_uid UUID;
    v_profile_id UUID;
    v_res RECORD;
    v_action VARCHAR(30);
    v_is_manager_or_owner BOOLEAN;
    v_total_held NUMERIC(12,2) := 0;
    v_target_refund NUMERIC(12,2) := 0;
    v_remaining_refund NUMERIC(12,2) := 0;
    v_row RECORD;
    v_row_refund NUMERIC(12,2);
    v_row_retain NUMERIC(12,2);
    v_refund_method VARCHAR(50);
    v_reason TEXT;
BEGIN
    v_auth_uid := auth.uid();
    IF v_auth_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required to settle booking advance.';
    END IF;

    v_action := UPPER(COALESCE(TRIM(p_settlement_action), ''));
    IF v_action NOT IN ('FORFEIT_FULL', 'REFUND_FULL', 'PARTIAL_REFUND') THEN
        RAISE EXCEPTION 'Invalid advance settlement action: %. Expected FORFEIT_FULL, REFUND_FULL, or PARTIAL_REFUND.', v_action;
    END IF;

    v_is_manager_or_owner := public.user_has_property_role(
        v_auth_uid,
        p_property_id,
        ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER']
    );

    -- Operational refund authority is strictly Manager / Owner / SuperAdmin (never FRONT_DESK)
    IF v_action IN ('REFUND_FULL', 'PARTIAL_REFUND') OR COALESCE(p_refund_amount, 0) > 0 THEN
        IF NOT v_is_manager_or_owner THEN
            RAISE EXCEPTION 'Unauthorized: Only a General Manager, Hotel Owner, or Super Admin can issue or approve advance refunds.';
        END IF;
    ELSE
        IF NOT public.user_has_property_role(
            v_auth_uid,
            p_property_id,
            ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'RECEPTIONIST']
        ) THEN
            RAISE EXCEPTION 'Unauthorized: front desk permissions required to forfeit advance.';
        END IF;
    END IF;

    SELECT * INTO v_res
    FROM public.reservations
    WHERE id = p_reservation_id AND property_id = p_property_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation not found for this property.';
    END IF;

    SELECT COALESCE(SUM(amount), 0) INTO v_total_held
    FROM public.reservation_advance_payments
    WHERE reservation_id = p_reservation_id
      AND property_id = p_property_id
      AND status = 'HELD';

    IF v_total_held <= 0 THEN
        RETURN jsonb_build_object(
            'success', true,
            'settled_total', 0,
            'refunded_amount', 0,
            'retained_amount', 0,
            'message', 'No held advance balance found on this reservation.'
        );
    END IF;

    IF v_action = 'FORFEIT_FULL' THEN
        v_target_refund := 0;
    ELSIF v_action = 'REFUND_FULL' THEN
        v_target_refund := v_total_held;
    ELSE
        v_target_refund := ROUND(COALESCE(p_refund_amount, 0), 2);
        IF v_target_refund <= 0 OR v_target_refund >= v_total_held THEN
            RAISE EXCEPTION 'Partial refund amount (%) must be greater than 0 and less than total held advance (%).', v_target_refund, v_total_held;
        END IF;
    END IF;

    v_refund_method := UPPER(COALESCE(NULLIF(TRIM(p_refund_method), ''), 'CASH'));
    IF v_refund_method NOT IN ('CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'ONLINE', 'WALLET', 'OTHER') THEN
        v_refund_method := 'CASH';
    END IF;

    v_reason := COALESCE(NULLIF(TRIM(p_reason), ''), v_res.cancellation_reason, 'Reservation ' || v_res.status);
    v_profile_id := public.resolve_profile_id_from_auth(v_auth_uid);
    v_remaining_refund := v_target_refund;

    FOR v_row IN
        SELECT *
        FROM public.reservation_advance_payments
        WHERE reservation_id = p_reservation_id
          AND property_id = p_property_id
          AND status = 'HELD'
        ORDER BY received_at ASC, created_at ASC
        FOR UPDATE
    LOOP
        v_row_refund := LEAST(v_row.amount, v_remaining_refund);
        v_row_retain := ROUND(v_row.amount - v_row_refund, 2);
        v_remaining_refund := ROUND(v_remaining_refund - v_row_refund, 2);

        UPDATE public.reservation_advance_payments
        SET
            status = CASE
                WHEN v_row_refund = v_row.amount THEN 'REFUNDED'
                WHEN v_row_refund > 0 THEN 'PARTIALLY_REFUNDED'
                ELSE 'FORFEITED'
            END,
            retained_amount = v_row_retain,
            refunded_amount = v_row_refund,
            refund_method = CASE WHEN v_row_refund > 0 THEN v_refund_method ELSE NULL END,
            refund_reason = v_reason,
            refunded_at = now(),
            refunded_by = v_profile_id,
            updated_at = now()
        WHERE id = v_row.id;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'settled_total', v_total_held,
        'refunded_amount', v_target_refund,
        'retained_amount', ROUND(v_total_held - v_target_refund, 2)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.settle_reservation_advance(UUID, UUID, VARCHAR, NUMERIC, VARCHAR, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.settle_reservation_advance(UUID, UUID, VARCHAR, NUMERIC, VARCHAR, TEXT) TO authenticated, service_role;

-- 7. RPC: Auto-transfer Held Advances to Stay Folio upon Check-In
CREATE OR REPLACE FUNCTION public.apply_reservation_advances_to_folio(
    p_reservation_id UUID,
    p_stay_id UUID,
    p_property_id UUID,
    p_actor_uid UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_folio RECORD;
    v_adv RECORD;
    v_pay_id UUID;
    v_pay_ref VARCHAR(50);
    v_profile_id UUID;
    v_guest_id UUID;
    v_applied_count INT := 0;
    v_applied_amount NUMERIC(12,2) := 0;
BEGIN
    SELECT * INTO v_folio
    FROM public.guest_folios
    WHERE stay_id = p_stay_id
      AND property_id = p_property_id
      AND status IN ('OPEN', 'SETTLED')
    ORDER BY opened_at DESC
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'No active folio found for stay.');
    END IF;

    SELECT guest_id INTO v_guest_id FROM public.stays WHERE id = p_stay_id;
    v_profile_id := public.resolve_profile_id_from_auth(COALESCE(p_actor_uid, auth.uid()));

    FOR v_adv IN
        SELECT *
        FROM public.reservation_advance_payments
        WHERE reservation_id = p_reservation_id
          AND property_id = p_property_id
          AND status = 'HELD'
        ORDER BY received_at ASC, created_at ASC
        FOR UPDATE
    LOOP
        v_pay_ref := COALESCE(v_adv.payment_reference, public.generate_payment_reference());
        IF EXISTS (
            SELECT 1 FROM public.folio_payments
            WHERE property_id = p_property_id AND payment_reference = v_pay_ref
        ) THEN
            v_pay_ref := public.generate_payment_reference();
        END IF;

        INSERT INTO public.folio_payments (
            property_id,
            folio_id,
            stay_id,
            guest_id,
            payment_reference,
            payment_method,
            amount,
            currency,
            status,
            paid_at,
            received_by,
            notes
        ) VALUES (
            p_property_id,
            v_folio.id,
            p_stay_id,
            COALESCE(v_guest_id, v_adv.guest_id),
            v_pay_ref,
            v_adv.payment_method,
            v_adv.amount,
            v_adv.currency,
            'COMPLETED',
            v_adv.received_at,
            COALESCE(v_adv.received_by, v_profile_id),
            COALESCE(NULLIF(TRIM(v_adv.notes), ''), 'Advance payment applied from booking (' || v_adv.payment_reference || ')')
        ) RETURNING id INTO v_pay_id;

        UPDATE public.reservation_advance_payments
        SET
            status = 'APPLIED_TO_FOLIO',
            transferred_folio_id = v_folio.id,
            transferred_folio_payment_id = v_pay_id,
            updated_at = now()
        WHERE id = v_adv.id;

        INSERT INTO public.folio_events (
            property_id,
            folio_id,
            event_type,
            actor_type,
            actor_profile_id,
            event_data
        ) VALUES (
            p_property_id,
            v_folio.id,
            'ADVANCE_PAYMENT_APPLIED',
            'SYSTEM',
            v_profile_id,
            jsonb_build_object(
                'advance_id', v_adv.id,
                'folio_payment_id', v_pay_id,
                'payment_reference', v_pay_ref,
                'amount', v_adv.amount,
                'payment_method', v_adv.payment_method
            )
        );

        v_applied_count := v_applied_count + 1;
        v_applied_amount := v_applied_amount + v_adv.amount;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'applied_count', v_applied_count,
        'applied_amount', v_applied_amount
    );
END;
$$;

REVOKE ALL ON FUNCTION public.apply_reservation_advances_to_folio(UUID, UUID, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_reservation_advances_to_folio(UUID, UUID, UUID, UUID) TO authenticated, service_role;

-- 8. Update check_in_reservation_room so booking advances transfer automatically at check-in
CREATE OR REPLACE FUNCTION public.check_in_reservation_room(
    p_reservation_room_id uuid,
    p_room_id uuid,
    p_property_id uuid,
    p_adults integer DEFAULT NULL::integer,
    p_children integer DEFAULT NULL::integer,
    p_notes text DEFAULT NULL::text,
    p_is_early boolean DEFAULT false,
    p_performed_by uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_user_id UUID;
    v_actor_id UUID;
    v_has_role BOOLEAN;
    v_res_room RECORD;
    v_res RECORD;
    v_room RECORD;
    v_prop_today DATE;
    v_stay_record RECORD;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required to perform check-in';
    END IF;

    v_has_role := public.user_has_property_role(
        v_user_id,
        p_property_id,
        ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'RECEPTIONIST']
    );

    IF NOT v_has_role THEN
        RAISE EXCEPTION 'Unauthorized: front desk check-in permissions required';
    END IF;

    v_actor_id := COALESCE(v_user_id, p_performed_by);

    SELECT * INTO v_res_room
    FROM public.reservation_rooms
    WHERE id = p_reservation_room_id AND property_id = p_property_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reservation room item not found for property %', p_property_id;
    END IF;

    SELECT * INTO v_res
    FROM public.reservations
    WHERE id = v_res_room.reservation_id AND property_id = p_property_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent reservation not found';
    END IF;

    IF v_res.status <> 'CONFIRMED' THEN
        RAISE EXCEPTION 'Cannot check in reservation with status % (must be CONFIRMED)', v_res.status;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.stays
        WHERE reservation_room_id = p_reservation_room_id AND status = 'CHECKED_IN'
    ) THEN
        RAISE EXCEPTION 'Reservation room item is already checked in';
    END IF;

    SELECT * INTO v_room
    FROM public.rooms
    WHERE id = p_room_id AND property_id = p_property_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Physical room % does not belong to property %', p_room_id, p_property_id;
    END IF;

    IF NOT v_room.is_active THEN
        RAISE EXCEPTION 'Room % is deactivated and cannot be occupied', v_room.room_number;
    END IF;

    IF v_room.status IN ('OUT_OF_ORDER', 'OUT_OF_SERVICE') THEN
        RAISE EXCEPTION 'Room % is % and cannot be checked into', v_room.room_number, v_room.status;
    END IF;

    IF v_room.status = 'OCCUPIED' THEN
        RAISE EXCEPTION 'Room % is currently occupied by another guest', v_room.room_number;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.stays
        WHERE room_id = p_room_id AND status = 'CHECKED_IN'
    ) THEN
        RAISE EXCEPTION 'Room % has an existing active checked-in stay', v_room.room_number;
    END IF;

    v_prop_today := public.get_property_today_ist(p_property_id);

    IF v_prop_today < v_res_room.check_in_date AND NOT p_is_early THEN
        RAISE EXCEPTION 'Check-in is scheduled for %. Early check-in requires explicit authorization',
            v_res_room.check_in_date;
    END IF;

    UPDATE public.reservation_rooms
    SET
        room_id = p_room_id,
        updated_at = now()
    WHERE id = p_reservation_room_id;

    INSERT INTO public.stays (
        property_id,
        reservation_id,
        reservation_room_id,
        guest_id,
        room_id,
        status,
        actual_check_in_at,
        expected_check_out_date,
        adults,
        children,
        notes,
        check_in_by,
        created_by,
        updated_by
    ) VALUES (
        p_property_id,
        v_res.id,
        p_reservation_room_id,
        v_res.primary_guest_id,
        p_room_id,
        'CHECKED_IN',
        now(),
        v_res_room.check_out_date,
        COALESCE(p_adults, v_res_room.adults, 1),
        COALESCE(p_children, v_res_room.children, 0),
        p_notes,
        v_actor_id,
        v_actor_id,
        v_actor_id
    )
    RETURNING * INTO v_stay_record;

    UPDATE public.rooms
    SET
        status = 'OCCUPIED',
        updated_at = now(),
        updated_by = v_actor_id
    WHERE id = p_room_id;

    BEGIN
        PERFORM public.get_or_create_stay_folio(v_stay_record.id, p_property_id, v_actor_id);
        PERFORM public.post_room_charges_for_stay(v_stay_record.id, p_property_id, v_actor_id);
        PERFORM public.apply_reservation_advances_to_folio(v_res.id, v_stay_record.id, p_property_id, v_actor_id);
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Folio auto-initialization notice: %', SQLERRM;
    END;

    RETURN to_jsonb(v_stay_record);
END;
$$;

REVOKE ALL ON FUNCTION public.check_in_reservation_room(uuid, uuid, uuid, integer, integer, text, boolean, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_in_reservation_room(uuid, uuid, uuid, integer, integer, text, boolean, uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
