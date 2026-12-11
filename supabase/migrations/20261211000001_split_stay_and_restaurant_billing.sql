-- ============================================================================
-- SPLIT HOTEL STAY & RESTAURANT/F&B INVOICE SUPPORT + LIVE SCHEMA FIXES
-- Allows generating separate invoices from a single guest folio:
--   - 'COMBINED'        : All active charges on the folio
--   - 'STAY_ONLY'       : Room tariff & non-restaurant stay charges only
--   - 'RESTAURANT_ONLY' : POS & QR Restaurant / Room Service dining charges only
-- Also fixes legacy generate_invoice mismatch with invoices.invoice_status and
-- generate_invoice_number() zero-arg signature.
-- ============================================================================

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS bill_scope VARCHAR(30) NOT NULL DEFAULT 'COMBINED';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'invoices_bill_scope_check'
  ) THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT invoices_bill_scope_check
      CHECK (bill_scope IN ('COMBINED', 'STAY_ONLY', 'RESTAURANT_ONLY'));
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.generate_invoice(uuid, uuid, character varying, character varying, text, uuid);
DROP FUNCTION IF EXISTS public.generate_invoice(uuid, uuid, character varying, character varying, text, uuid, character varying);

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

    -- Aggregate active folio charges filtered by requested bill scope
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
        CURRENT_DATE,
        CURRENT_DATE,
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
