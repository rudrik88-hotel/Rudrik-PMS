-- ============================================================
-- KDS & RESTAURANT FOOD DELIVERY STAFF ASSIGNMENT
-- Enables assigning a hotel staff member / runner to deliver
-- prepared food orders (Room Service, Dine-In, Takeaway) from
-- KDS / Orders, and lets either the assigned runner (via My Work)
-- or Kitchen/POS staff mark the order Delivered / Served.
-- ============================================================

-- 1. Add delivery timestamps and partial index on restaurant_orders
ALTER TABLE public.restaurant_orders
  ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_restaurant_orders_assigned_to
  ON public.restaurant_orders(property_id, assigned_to)
  WHERE assigned_to IS NOT NULL;

-- 2. RPC: Assign (or clear) delivery staff for a food order
CREATE OR REPLACE FUNCTION public.assign_food_delivery_staff(
  p_property_id UUID,
  p_order_id UUID,
  p_assigned_to UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_profile_id UUID;
  v_order public.restaurant_orders;
  v_target_profile_id UUID := NULL;
  v_target_name TEXT := NULL;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF NOT (
    public.user_belongs_to_property(auth.uid(), p_property_id)
    OR public.is_platform_super_admin(auth.uid())
  ) THEN
    RAISE EXCEPTION 'Access denied for this property.';
  END IF;

  v_caller_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  SELECT * INTO v_order
  FROM public.restaurant_orders
  WHERE id = p_order_id
    AND property_id = p_property_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found for this property.';
  END IF;

  IF v_order.status IN ('CANCELLED', 'COMPLETED', 'SERVED') THEN
    RAISE EXCEPTION 'Cannot assign delivery staff to a % order.', v_order.status;
  END IF;

  -- Resolve target profile ID (accepts profiles.id directly or staff_members.id with linked profile)
  IF p_assigned_to IS NOT NULL THEN
    SELECT p.id, COALESCE(NULLIF(trim(p.full_name), ''), p.email)
    INTO v_target_profile_id, v_target_name
    FROM public.profiles p
    WHERE p.id = p_assigned_to
       OR p.auth_user_id = p_assigned_to
    LIMIT 1;

    IF v_target_profile_id IS NULL THEN
      SELECT p.id, COALESCE(NULLIF(trim(sm.display_name), ''), NULLIF(trim(p.full_name), ''), p.email)
      INTO v_target_profile_id, v_target_name
      FROM public.staff_members sm
      JOIN public.profiles p ON p.id = sm.profile_id
      WHERE sm.id = p_assigned_to
        AND sm.property_id = p_property_id
      LIMIT 1;
    END IF;

    IF v_target_profile_id IS NULL THEN
      RAISE EXCEPTION 'Selected staff member does not have an active login profile yet. Ask an admin to activate their PMS login first.';
    END IF;
  END IF;

  UPDATE public.restaurant_orders
  SET assigned_to = v_target_profile_id,
      assigned_at = CASE
        WHEN v_target_profile_id IS NOT NULL THEN now()
        ELSE NULL
      END,
      updated_at = now()
  WHERE id = v_order.id;

  INSERT INTO public.restaurant_order_events (
    property_id,
    order_id,
    event_type,
    from_status,
    to_status,
    performed_by,
    notes
  ) VALUES (
    p_property_id,
    v_order.id,
    'UPDATED',
    v_order.status,
    v_order.status,
    v_caller_profile_id,
    COALESCE(
      NULLIF(trim(p_notes), ''),
      CASE
        WHEN v_target_profile_id IS NOT NULL THEN 'Delivery assigned to ' || COALESCE(v_target_name, 'hotel staff')
        ELSE 'Delivery staff assignment cleared'
      END
    )
  );

  -- Sync linked Room Service Guest Service Request if present
  IF v_order.order_number IS NOT NULL THEN
    UPDATE public.guest_service_requests
    SET assigned_to = v_target_profile_id,
        assigned_department = CASE WHEN v_target_profile_id IS NOT NULL THEN 'F&B / Delivery' ELSE NULL END,
        status = CASE
          WHEN v_target_profile_id IS NOT NULL AND status IN ('SUBMITTED', 'ACKNOWLEDGED') THEN 'ASSIGNED'
          ELSE status
        END,
        acknowledged_at = COALESCE(acknowledged_at, now()),
        updated_at = now()
    WHERE property_id = p_property_id
      AND category = 'ROOM_SERVICE'
      AND title LIKE ('Food Order #' || v_order.order_number || '%')
      AND status NOT IN ('COMPLETED', 'CANCELLED', 'REJECTED');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'order_id', v_order.id,
    'assigned_to', v_target_profile_id,
    'assigned_to_name', v_target_name
  );
END;
$$;

-- 3. RPC: Mark food order Delivered / Served (callable by assigned runner or Kitchen/POS staff)
CREATE OR REPLACE FUNCTION public.deliver_food_order(
  p_property_id UUID,
  p_order_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_order public.restaurant_orders;
  v_target_status VARCHAR(30);
  v_ticket RECORD;
  v_tickets_completed INT := 0;
  v_stay_id UUID;
  v_room_num_match TEXT;
  v_other_active_orders INT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  v_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  SELECT * INTO v_order
  FROM public.restaurant_orders
  WHERE id = p_order_id
    AND property_id = p_property_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found for this property.';
  END IF;

  IF NOT (
    public.user_belongs_to_property(auth.uid(), p_property_id)
    OR public.is_platform_super_admin(auth.uid())
    OR (v_profile_id IS NOT NULL AND v_order.assigned_to = v_profile_id)
  ) THEN
    RAISE EXCEPTION 'Access denied: you are not assigned to this delivery order.';
  END IF;

  IF v_order.status = 'CANCELLED' THEN
    RAISE EXCEPTION 'Cannot deliver a cancelled order.';
  END IF;

  IF v_order.status IN ('COMPLETED', 'SERVED') THEN
    RETURN jsonb_build_object(
      'success', true,
      'order_id', v_order.id,
      'status', v_order.status,
      'already_completed', true
    );
  END IF;

  v_target_status := CASE
    WHEN v_order.order_type = 'DINE_IN' THEN 'SERVED'
    ELSE 'COMPLETED'
  END;

  -- Complete all active kitchen ticket items & tickets linked to this order
  FOR v_ticket IN
    SELECT id, status, ticket_number
    FROM public.kitchen_tickets
    WHERE restaurant_order_id = v_order.id
      AND property_id = p_property_id
      AND status NOT IN ('COMPLETED', 'CANCELLED')
  LOOP
    v_tickets_completed := v_tickets_completed + 1;
    UPDATE public.kitchen_ticket_items
    SET status = 'COMPLETED',
        started_at = COALESCE(started_at, now()),
        ready_at = COALESCE(ready_at, now()),
        completed_at = COALESCE(completed_at, now()),
        updated_at = now()
    WHERE kitchen_ticket_id = v_ticket.id
      AND status NOT IN ('COMPLETED', 'CANCELLED');

    UPDATE public.kitchen_tickets
    SET status = 'COMPLETED',
        started_at = COALESCE(started_at, now()),
        ready_at = COALESCE(ready_at, now()),
        completed_at = COALESCE(completed_at, now()),
        updated_at = now()
    WHERE id = v_ticket.id;

    INSERT INTO public.kitchen_ticket_events (
      property_id,
      ticket_id,
      event_type,
      from_status,
      to_status,
      performed_by,
      notes
    ) VALUES (
      p_property_id,
      v_ticket.id,
      'TICKET_COMPLETED',
      v_ticket.status,
      'COMPLETED',
      v_profile_id,
      COALESCE(NULLIF(trim(p_notes), ''), 'Order delivered / served to guest')
    );
  END LOOP;

  -- Resolve stay_id if missing from room notes
  v_stay_id := v_order.stay_id;
  IF v_stay_id IS NULL AND v_order.notes IS NOT NULL THEN
    v_room_num_match := (regexp_matches(v_order.notes, '\[Room:\s*([^\]]+)\]', 'i'))[1];
    IF v_room_num_match IS NULL THEN
      v_room_num_match := (regexp_matches(v_order.notes, 'Room\s*([0-9A-Za-z_-]+)', 'i'))[1];
    END IF;

    IF v_room_num_match IS NOT NULL THEN
      SELECT s.id INTO v_stay_id
      FROM public.stays s
      JOIN public.rooms r ON r.id = s.room_id
      WHERE s.property_id = p_property_id
        AND s.status = 'CHECKED_IN'
        AND r.room_number ILIKE trim(v_room_num_match)
      ORDER BY s.actual_check_in_at DESC
      LIMIT 1;
    END IF;
  END IF;

  -- Mark order delivered / completed (safe even if trigger already updated status)
  UPDATE public.restaurant_orders
  SET status = v_target_status,
      stay_id = COALESCE(stay_id, v_stay_id),
      completed_at = COALESCE(completed_at, now()),
      delivered_at = COALESCE(delivered_at, now()),
      updated_at = now()
  WHERE id = v_order.id;

  -- Mark order items served
  UPDATE public.restaurant_order_items
  SET status = 'SERVED',
      updated_at = now()
  WHERE order_id = v_order.id
    AND status NOT IN ('CANCELLED', 'SERVED');

  -- Release Dine-In table if no other active orders remain
  IF v_order.table_id IS NOT NULL THEN
    SELECT count(*) INTO v_other_active_orders
    FROM public.restaurant_orders
    WHERE table_id = v_order.table_id
      AND id != v_order.id
      AND status NOT IN ('COMPLETED', 'SERVED', 'CANCELLED');

    IF v_other_active_orders = 0 THEN
      UPDATE public.restaurant_tables
      SET status = 'AVAILABLE',
          updated_at = now()
      WHERE id = v_order.table_id;
    END IF;
  END IF;

  -- Complete any linked Room Service Guest Request
  IF v_order.order_number IS NOT NULL THEN
    UPDATE public.guest_service_requests
    SET status = 'COMPLETED',
        acknowledged_at = COALESCE(acknowledged_at, now()),
        started_at = COALESCE(started_at, now()),
        completed_at = COALESCE(completed_at, now()),
        updated_at = now()
    WHERE property_id = p_property_id
      AND category = 'ROOM_SERVICE'
      AND title LIKE ('Food Order #' || v_order.order_number || '%')
      AND status NOT IN ('COMPLETED', 'CANCELLED', 'REJECTED');
  END IF;

  -- Ensure room folio posting is synchronized for room-linked orders
  IF v_stay_id IS NOT NULL THEN
    BEGIN
      PERFORM public.post_restaurant_order_to_folio(
        v_order.id,
        v_stay_id,
        p_property_id,
        v_profile_id
      );
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Folio sync notice on delivery: %', SQLERRM;
    END;
  END IF;

  IF v_tickets_completed = 0 THEN
    INSERT INTO public.restaurant_order_events (
      property_id,
      order_id,
      event_type,
      from_status,
      to_status,
      performed_by,
      notes
    ) VALUES (
      p_property_id,
      v_order.id,
      'COMPLETED',
      v_order.status,
      v_target_status,
      v_profile_id,
      COALESCE(NULLIF(trim(p_notes), ''), 'Delivered / served to guest')
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'order_id', v_order.id,
    'status', v_target_status
  );
END;
$$;

-- 4. Expose assigned runner name in guest Track Food detail RPC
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
    v_qr public.guest_qr_codes;
    v_order public.restaurant_orders;
    v_restaurant public.restaurants;
    v_items JSONB;
    v_kds_status VARCHAR(50);
    v_assigned_to_name TEXT;
BEGIN
    SELECT * INTO v_session
    FROM public.guest_sessions
    WHERE session_token_hash = p_session_token_hash
      AND expires_at > now()
      AND revoked_at IS NULL;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid or expired session.');
    END IF;

    IF v_session.qr_code_id IS NOT NULL THEN
        SELECT * INTO v_qr FROM public.guest_qr_codes WHERE id = v_session.qr_code_id;
    END IF;

    SELECT * INTO v_order
    FROM public.restaurant_orders
    WHERE id = p_order_id
      AND property_id = v_session.property_id
      AND (
          (v_session.session_type = 'VERIFIED_STAY' AND stay_id = v_session.stay_id AND guest_id = v_session.guest_id)
          OR (v_qr.qr_type = 'RESTAURANT_TABLE' AND table_id = v_qr.restaurant_table_id AND created_at >= v_session.created_at)
      );

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Order not found or access denied.');
    END IF;

    SELECT * INTO v_restaurant FROM public.restaurants WHERE id = v_order.restaurant_id;

    SELECT status INTO v_kds_status
    FROM public.kitchen_tickets
    WHERE restaurant_order_id = v_order.id
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_order.assigned_to IS NOT NULL THEN
        SELECT COALESCE(NULLIF(trim(full_name), ''), email)
        INTO v_assigned_to_name
        FROM public.profiles
        WHERE id = v_order.assigned_to
        LIMIT 1;
    END IF;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', oi.id,
            'menu_item_id', oi.menu_item_id,
            'item_name', oi.item_name,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price,
            'subtotal_price', oi.line_total,
            'line_total', oi.line_total,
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
            'assigned_to_name', v_assigned_to_name,
            'assigned_at', v_order.assigned_at,
            'delivered_at', v_order.delivered_at,
            'notes', v_order.notes,
            'subtotal', v_order.subtotal,
            'tax_amount', v_order.tax_amount,
            'total_amount', v_order.total_amount,
            'currency', v_order.currency,
            'created_at', v_order.created_at,
            'completed_at', v_order.completed_at,
            'items', v_items
        )
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.assign_food_delivery_staff(UUID, UUID, UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.deliver_food_order(UUID, UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_guest_food_order_detail(VARCHAR, UUID) TO anon, authenticated, service_role;
