-- ============================================================
-- FIX FRONT DESK CHECK-IN & WALK-IN RPC SIGNATURES
-- 1. Fixes check_in_reservation_room missing p_performed_by arg
-- 2. Removes duplicate 15-arg assign_room_and_check_in_guest overload
--    causing PGRST203 ambiguity and supports AADHAAR / VOTER_ID
-- 3. Reloads PostgREST schema cache
-- ============================================================

-- 1. Canonical check_in_reservation_room (8 parameters, p_performed_by optional)
DROP FUNCTION IF EXISTS public.check_in_reservation_room(uuid, uuid, uuid, integer, integer, text, boolean);
DROP FUNCTION IF EXISTS public.check_in_reservation_room(uuid, uuid, uuid, integer, integer, text, boolean, uuid);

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

    v_prop_today := CURRENT_DATE;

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

-- 2. Single Canonical assign_room_and_check_in_guest (16 parameters, removes PGRST203 overload)
DROP FUNCTION IF EXISTS public.assign_room_and_check_in_guest(uuid, uuid, uuid, text, text, text, text, text, text, date, date, numeric, integer, integer, text);
DROP FUNCTION IF EXISTS public.assign_room_and_check_in_guest(uuid, uuid, uuid, text, text, text, text, text, text, date, date, numeric, integer, integer, text, uuid);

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
    p_check_in_date date DEFAULT CURRENT_DATE,
    p_check_out_date date DEFAULT (CURRENT_DATE + 1),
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

    v_nights := GREATEST(1, (p_check_out_date - p_check_in_date));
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
        p_check_in_date,
        p_check_out_date,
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
        p_check_in_date,
        p_check_out_date,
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
        p_check_out_date,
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
                p_check_in_date,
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
        'check_in_date', p_check_in_date,
        'check_out_date', p_check_out_date,
        'rate_per_night', p_rate_per_night,
        'total_amount', v_total_room_cost
    );
END;
$$;

REVOKE ALL ON FUNCTION public.assign_room_and_check_in_guest(uuid, uuid, uuid, text, text, text, text, text, text, date, date, numeric, integer, integer, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_room_and_check_in_guest(uuid, uuid, uuid, text, text, text, text, text, text, date, date, numeric, integer, integer, text, uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
