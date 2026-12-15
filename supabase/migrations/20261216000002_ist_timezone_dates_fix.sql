-- ============================================================
-- STAYHUB MIGRATION: ENFORCE INDIAN STANDARD TIME (Asia/Kolkata)
-- Fixes check-in early arrival / walk-in / invoice dates that
-- previously evaluated PostgreSQL server CURRENT_DATE (UTC).
-- ============================================================

-- 1. Helper: Return today's calendar date in property timezone (default IST)
CREATE OR REPLACE FUNCTION public.get_property_today_ist(p_property_id UUID DEFAULT NULL)
RETURNS DATE
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_tz TEXT;
BEGIN
    IF p_property_id IS NOT NULL THEN
        SELECT NULLIF(NULLIF(TRIM(timezone), ''), 'UTC') INTO v_tz
        FROM public.properties
        WHERE id = p_property_id;
    END IF;

    RETURN (now() AT TIME ZONE COALESCE(v_tz, 'Asia/Kolkata'))::date;
END;
$$;

REVOKE ALL ON FUNCTION public.get_property_today_ist(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_property_today_ist(UUID) TO authenticated, anon, service_role;

-- 2. Update check_in_reservation_room to compare check_in_date against IST today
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
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Folio auto-initialization notice: %', SQLERRM;
    END;

    RETURN to_jsonb(v_stay_record);
END;
$$;

REVOKE ALL ON FUNCTION public.check_in_reservation_room(uuid, uuid, uuid, integer, integer, text, boolean, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_in_reservation_room(uuid, uuid, uuid, integer, integer, text, boolean, uuid) TO authenticated, service_role;

-- 3. Update assign_room_and_check_in_guest to default check-in/out dates in IST
CREATE OR REPLACE FUNCTION public.assign_room_and_check_in_guest(
    p_property_id uuid,
    p_room_id uuid,
    p_guest_id uuid DEFAULT NULL::uuid,
    p_first_name text DEFAULT NULL::text,
    p_last_name text DEFAULT NULL::text,
    p_phone text DEFAULT NULL::text,
    p_email text DEFAULT NULL::text,
    p_id_document_type text DEFAULT NULL::text,
    p_id_document_number text DEFAULT NULL::text,
    p_check_in_date date DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date),
    p_check_out_date date DEFAULT (((now() AT TIME ZONE 'Asia/Kolkata')::date) + 1),
    p_rate_per_night numeric DEFAULT 0,
    p_adults integer DEFAULT 1,
    p_children integer DEFAULT 0,
    p_notes text DEFAULT NULL::text,
    p_performed_by uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_auth_user_id UUID;
    v_profile_id UUID := NULL;
    v_has_role BOOLEAN;
    v_prop_currency VARCHAR(3);
    v_room RECORD;
    v_guest_id UUID;
    v_guest_first_name TEXT;
    v_guest_last_name TEXT;
    v_conf_number TEXT;
    v_res_id UUID;
    v_res_room_id UUID;
    v_stay_id UUID;
    v_folio_res JSONB;
    v_folio_id UUID;
    v_folio_number TEXT;
    v_eff_check_in DATE;
    v_eff_check_out DATE;
    v_nights INTEGER;
    v_total_room_cost NUMERIC(12,2);
    v_norm_doc_type VARCHAR(50) := NULL;
BEGIN
    v_auth_user_id := auth.uid();
    IF v_auth_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required to perform walk-in check-in';
    END IF;

    v_has_role := public.user_has_property_role(
        v_auth_user_id,
        p_property_id,
        ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'RECEPTIONIST']
    );

    IF NOT v_has_role THEN
        RAISE EXCEPTION 'Unauthorized: front desk check-in permissions required';
    END IF;

    v_eff_check_in := COALESCE(p_check_in_date, public.get_property_today_ist(p_property_id));
    v_eff_check_out := COALESCE(p_check_out_date, v_eff_check_in + 1);

    SELECT id INTO v_profile_id
    FROM public.profiles
    WHERE auth_user_id = v_auth_user_id
    LIMIT 1;

    IF v_profile_id IS NULL AND p_performed_by IS NOT NULL THEN
        SELECT id INTO v_profile_id
        FROM public.profiles
        WHERE id = p_performed_by OR auth_user_id = p_performed_by
        LIMIT 1;
    END IF;

    SELECT COALESCE(currency, 'INR') INTO v_prop_currency
    FROM public.properties
    WHERE id = p_property_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Property not found';
    END IF;

    SELECT * INTO v_room
    FROM public.rooms
    WHERE id = p_room_id AND property_id = p_property_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room not found for this property';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.stays
        WHERE room_id = p_room_id AND status = 'CHECKED_IN'
    ) THEN
        RAISE EXCEPTION 'Room % is currently occupied by an active guest', v_room.room_number;
    END IF;

    IF p_id_document_type IS NOT NULL AND TRIM(p_id_document_type) <> '' THEN
        IF UPPER(p_id_document_type) LIKE '%AAD%' THEN
            v_norm_doc_type := 'AADHAAR';
        ELSIF UPPER(p_id_document_type) LIKE '%VOT%' THEN
            v_norm_doc_type := 'VOTER_ID';
        ELSIF UPPER(p_id_document_type) LIKE '%PASS%' THEN
            v_norm_doc_type := 'PASSPORT';
        ELSIF UPPER(p_id_document_type) LIKE '%DRIV%' THEN
            v_norm_doc_type := 'DRIVERS_LICENSE';
        ELSIF UPPER(p_id_document_type) LIKE '%NAT%' THEN
            v_norm_doc_type := 'NATIONAL_ID';
        ELSE
            v_norm_doc_type := 'OTHER';
        END IF;
    END IF;

    IF p_guest_id IS NOT NULL THEN
        SELECT id, first_name, last_name INTO v_guest_id, v_guest_first_name, v_guest_last_name
        FROM public.guests
        WHERE id = p_guest_id AND property_id = p_property_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Guest profile not found';
        END IF;
    ELSE
        IF (p_first_name IS NULL OR TRIM(p_first_name) = '') AND (p_last_name IS NULL OR TRIM(p_last_name) = '') THEN
            RAISE EXCEPTION 'Guest name is required for new room assignment';
        END IF;

        IF p_phone IS NOT NULL AND TRIM(p_phone) <> '' THEN
            SELECT id, first_name, last_name INTO v_guest_id, v_guest_first_name, v_guest_last_name
            FROM public.guests
            WHERE property_id = p_property_id AND phone = TRIM(p_phone)
            LIMIT 1;
        ELSIF p_email IS NOT NULL AND TRIM(p_email) <> '' THEN
            SELECT id, first_name, last_name INTO v_guest_id, v_guest_first_name, v_guest_last_name
            FROM public.guests
            WHERE property_id = p_property_id AND LOWER(email) = LOWER(TRIM(p_email))
            LIMIT 1;
        END IF;

        IF v_guest_id IS NULL THEN
            v_guest_first_name := COALESCE(TRIM(p_first_name), 'Guest');
            v_guest_last_name := COALESCE(TRIM(p_last_name), '');

            INSERT INTO public.guests (
                property_id,
                first_name,
                last_name,
                phone,
                email,
                id_document_type,
                id_document_number,
                status,
                created_by
            ) VALUES (
                p_property_id,
                v_guest_first_name,
                v_guest_last_name,
                NULLIF(TRIM(p_phone), ''),
                NULLIF(LOWER(TRIM(p_email)), ''),
                v_norm_doc_type,
                NULLIF(p_id_document_number, ''),
                'ACTIVE',
                v_auth_user_id
            ) RETURNING id INTO v_guest_id;
        END IF;
    END IF;

    v_nights := GREATEST(1, (v_eff_check_out - v_eff_check_in));
    v_total_room_cost := COALESCE(p_rate_per_night, 0) * v_nights;

    v_conf_number := 'RES-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6));

    INSERT INTO public.reservations (
        property_id,
        primary_guest_id,
        confirmation_number,
        status,
        booking_source,
        booked_at,
        check_in_date,
        check_out_date,
        adults,
        children,
        special_requests,
        total_amount,
        currency,
        created_by
    ) VALUES (
        p_property_id,
        v_guest_id,
        v_conf_number,
        'CHECKED_IN',
        'WALK_IN',
        NOW(),
        v_eff_check_in,
        v_eff_check_out,
        COALESCE(p_adults, 1),
        COALESCE(p_children, 0),
        p_notes,
        v_total_room_cost,
        v_prop_currency,
        v_auth_user_id
    ) RETURNING id INTO v_res_id;

    INSERT INTO public.reservation_rooms (
        reservation_id,
        property_id,
        room_type_id,
        room_id,
        check_in_date,
        check_out_date,
        adults,
        children,
        nightly_rate,
        total_amount,
        currency
    ) VALUES (
        v_res_id,
        p_property_id,
        v_room.room_type_id,
        p_room_id,
        v_eff_check_in,
        v_eff_check_out,
        COALESCE(p_adults, 1),
        COALESCE(p_children, 0),
        COALESCE(p_rate_per_night, 0),
        v_total_room_cost,
        v_prop_currency
    ) RETURNING id INTO v_res_room_id;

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
        created_by
    ) VALUES (
        p_property_id,
        v_res_id,
        v_res_room_id,
        v_guest_id,
        p_room_id,
        'CHECKED_IN',
        NOW(),
        v_eff_check_out,
        COALESCE(p_adults, 1),
        COALESCE(p_children, 0),
        p_notes,
        v_auth_user_id,
        v_auth_user_id
    ) RETURNING id INTO v_stay_id;

    UPDATE public.rooms
    SET status = 'OCCUPIED',
        updated_by = v_auth_user_id,
        updated_at = NOW()
    WHERE id = p_room_id;

    v_folio_res := public.get_or_create_stay_folio(
        p_stay_id := v_stay_id,
        p_property_id := p_property_id,
        p_performed_by := v_profile_id
    );

    IF (v_folio_res->>'success')::boolean IS TRUE THEN
        v_folio_id := (v_folio_res->'folio'->>'id')::uuid;
        v_folio_number := v_folio_res->'folio'->>'folio_number';

        IF COALESCE(p_rate_per_night, 0) > 0 THEN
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
                v_folio_id,
                v_stay_id,
                v_guest_id,
                'ROOM',
                'STAY',
                v_stay_id,
                'Room ' || v_room.room_number || ' Stay Charges (' || v_nights || ' night' || CASE WHEN v_nights > 1 THEN 's' ELSE '' END || ')',
                v_nights,
                COALESCE(p_rate_per_night, 0),
                v_total_room_cost,
                0,
                0,
                v_total_room_cost,
                v_prop_currency,
                v_eff_check_in,
                NOW(),
                v_profile_id
            );
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'stay_id', v_stay_id,
        'guest_id', v_guest_id,
        'guest_name', TRIM(v_guest_first_name || ' ' || COALESCE(v_guest_last_name, '')),
        'room_id', p_room_id,
        'room_number', v_room.room_number,
        'confirmation_number', v_conf_number,
        'folio_id', v_folio_id,
        'folio_number', v_folio_number,
        'check_in_date', v_eff_check_in,
        'check_out_date', v_eff_check_out,
        'rate_per_night', p_rate_per_night,
        'total_amount', v_total_room_cost
    );
END;
$$;

REVOKE ALL ON FUNCTION public.assign_room_and_check_in_guest(uuid, uuid, uuid, text, text, text, text, text, text, date, date, numeric, integer, integer, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_room_and_check_in_guest(uuid, uuid, uuid, text, text, text, text, text, text, date, date, numeric, integer, integer, text, uuid) TO authenticated, service_role;

-- 4. Update generate_invoice to record invoice_date and due_date in IST
CREATE OR REPLACE FUNCTION public.generate_invoice(
    p_folio_id uuid,
    p_property_id uuid,
    p_billing_name character varying DEFAULT NULL::character varying,
    p_billing_email character varying DEFAULT NULL::character varying,
    p_billing_address text DEFAULT NULL::text,
    p_performed_by uuid DEFAULT NULL::uuid,
    p_bill_scope character varying DEFAULT 'COMBINED'::character varying
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_folio RECORD;
    v_balance_info JSONB;
    v_invoice_num VARCHAR(50);
    v_invoice RECORD;
    v_guest RECORD;
    v_charge RECORD;
    v_profile_id UUID := NULL;
    v_scope VARCHAR(30);
    v_subtotal NUMERIC(12,2) := 0;
    v_discount NUMERIC(12,2) := 0;
    v_tax NUMERIC(12,2) := 0;
    v_total NUMERIC(12,2) := 0;
    v_charge_count INTEGER := 0;
    v_folio_due NUMERIC(12,2) := 0;
    v_folio_net_paid NUMERIC(12,2) := 0;
    v_paid_amount NUMERIC(12,2) := 0;
    v_balance_due NUMERIC(12,2) := 0;
    v_inv_status VARCHAR(30) := 'ISSUED';
    v_today_ist DATE;
BEGIN
    v_scope := UPPER(COALESCE(NULLIF(TRIM(p_bill_scope), ''), 'COMBINED'));
    IF v_scope IN ('ALL', 'FULL') THEN
        v_scope := 'COMBINED';
    ELSIF v_scope IN ('STAY', 'ROOM', 'ROOM_STAY') THEN
        v_scope := 'STAY_ONLY';
    ELSIF v_scope IN ('RESTAURANT', 'FNB', 'FOOD') THEN
        v_scope := 'RESTAURANT_ONLY';
    ELSIF v_scope NOT IN ('COMBINED', 'STAY_ONLY', 'RESTAURANT_ONLY') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid bill scope: ' || v_scope);
    END IF;

    IF p_performed_by IS NOT NULL THEN
        SELECT id INTO v_profile_id
        FROM public.profiles
        WHERE auth_user_id = p_performed_by OR id = p_performed_by
        LIMIT 1;
    END IF;

    IF v_profile_id IS NULL AND auth.uid() IS NOT NULL THEN
        SELECT id INTO v_profile_id
        FROM public.profiles
        WHERE auth_user_id = auth.uid() OR id = auth.uid()
        LIMIT 1;
    END IF;

    SELECT * INTO v_folio
    FROM public.guest_folios
    WHERE id = p_folio_id AND property_id = p_property_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Folio not found');
    END IF;

    IF v_folio.status = 'VOID' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot generate invoice for a voided folio');
    END IF;

    SELECT * INTO v_guest
    FROM public.guests
    WHERE id = v_folio.guest_id;

    SELECT
        COUNT(*),
        COALESCE(SUM(subtotal), 0),
        COALESCE(SUM(discount_amount), 0),
        COALESCE(SUM(tax_amount), 0),
        COALESCE(SUM(total_amount), 0)
    INTO v_charge_count, v_subtotal, v_discount, v_tax, v_total
    FROM public.folio_charges fc
    WHERE fc.folio_id = p_folio_id
      AND fc.property_id = p_property_id
      AND fc.voided_at IS NULL
      AND (
        v_scope = 'COMBINED'
        OR (
          v_scope = 'RESTAURANT_ONLY'
          AND (fc.charge_type IN ('RESTAURANT', 'ROOM_SERVICE') OR COALESCE(fc.source_type, '') = 'RESTAURANT_ORDER')
        )
        OR (
          v_scope = 'STAY_ONLY'
          AND fc.charge_type NOT IN ('RESTAURANT', 'ROOM_SERVICE')
          AND COALESCE(fc.source_type, '') <> 'RESTAURANT_ORDER'
        )
      );

    IF v_charge_count = 0 THEN
        RETURN jsonb_build_object(
            'success', false,
            'error',
            CASE v_scope
                WHEN 'STAY_ONLY' THEN 'No room stay charges found on this folio.'
                WHEN 'RESTAURANT_ONLY' THEN 'No restaurant or dining charges found on this folio.'
                ELSE 'No active charges found on this folio.'
            END
        );
    END IF;

    v_balance_info := public.get_folio_balance(p_folio_id, p_property_id);
    v_folio_due := GREATEST(0, COALESCE((v_balance_info->>'balance_due')::numeric, 0));
    v_folio_net_paid := GREATEST(0, COALESCE((v_balance_info->>'net_payments')::numeric, 0));

    IF v_scope = 'COMBINED' THEN
        v_paid_amount := v_folio_net_paid;
        v_balance_due := v_folio_due;
    ELSIF v_folio_due <= 0 THEN
        v_paid_amount := v_total;
        v_balance_due := 0;
    ELSE
        v_paid_amount := 0;
        v_balance_due := v_total;
    END IF;

    IF v_balance_due <= 0 THEN
        v_inv_status := 'PAID';
    ELSIF v_paid_amount > 0 THEN
        v_inv_status := 'PARTIALLY_PAID';
    ELSE
        v_inv_status := 'ISSUED';
    END IF;

    v_invoice_num := public.generate_invoice_number();
    v_today_ist := public.get_property_today_ist(p_property_id);

    INSERT INTO public.invoices (
        property_id,
        folio_id,
        stay_id,
        guest_id,
        invoice_number,
        invoice_status,
        invoice_date,
        due_date,
        currency,
        subtotal,
        discount_amount,
        tax_amount,
        total_amount,
        paid_amount,
        balance_due,
        billing_name,
        billing_email,
        billing_address,
        bill_scope,
        issued_at,
        created_by
    ) VALUES (
        p_property_id,
        p_folio_id,
        v_folio.stay_id,
        v_folio.guest_id,
        v_invoice_num,
        v_inv_status,
        v_today_ist,
        v_today_ist,
        v_folio.currency,
        v_subtotal,
        v_discount,
        v_tax,
        v_total,
        v_paid_amount,
        v_balance_due,
        COALESCE(NULLIF(TRIM(p_billing_name), ''), TRIM(COALESCE(v_guest.first_name, '') || ' ' || COALESCE(v_guest.last_name, ''))),
        COALESCE(NULLIF(TRIM(p_billing_email), ''), v_guest.email),
        COALESCE(NULLIF(TRIM(p_billing_address), ''), v_guest.address_line_1),
        v_scope,
        now(),
        v_profile_id
    ) RETURNING * INTO v_invoice;

    FOR v_charge IN
        SELECT * FROM public.folio_charges fc
        WHERE fc.folio_id = p_folio_id
          AND fc.property_id = p_property_id
          AND fc.voided_at IS NULL
          AND (
            v_scope = 'COMBINED'
            OR (
              v_scope = 'RESTAURANT_ONLY'
              AND (fc.charge_type IN ('RESTAURANT', 'ROOM_SERVICE') OR COALESCE(fc.source_type, '') = 'RESTAURANT_ORDER')
            )
            OR (
              v_scope = 'STAY_ONLY'
              AND fc.charge_type NOT IN ('RESTAURANT', 'ROOM_SERVICE')
              AND COALESCE(fc.source_type, '') <> 'RESTAURANT_ORDER'
            )
          )
        ORDER BY fc.charge_date ASC, fc.posted_at ASC
    LOOP
        INSERT INTO public.invoice_items (
            property_id,
            invoice_id,
            folio_charge_id,
            description,
            quantity,
            unit_price,
            subtotal,
            discount_amount,
            tax_amount,
            total_amount
        ) VALUES (
            p_property_id,
            v_invoice.id,
            v_charge.id,
            v_charge.description,
            v_charge.quantity,
            v_charge.unit_price,
            v_charge.subtotal,
            v_charge.discount_amount,
            v_charge.tax_amount,
            v_charge.total_amount
        );
    END LOOP;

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
        'INVOICE_GENERATED',
        'STAFF',
        v_profile_id,
        jsonb_build_object(
            'invoice_id', v_invoice.id,
            'invoice_number', v_invoice_num,
            'bill_scope', v_scope,
            'total_amount', v_invoice.total_amount,
            'balance_due', v_invoice.balance_due
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'invoice', to_jsonb(v_invoice)
    );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.generate_invoice(uuid, uuid, character varying, character varying, text, uuid, character varying) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
