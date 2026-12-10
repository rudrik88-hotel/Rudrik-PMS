-- ============================================================
-- STAYHUB MIGRATION: FIX KDS PROFILE FK, ORDER SYNC & GUEST TRACKING
-- Fixes:
-- 1. KDS RPCs inserted auth.uid() directly into kitchen_ticket_events.performed_by
--    which references public.profiles(id) instead of auth.users(id), causing
--    FK violation when authenticated staff clicked Start / Ready / Serve / Remake / Priority.
-- 2. get_guest_food_order_detail queried kitchen_tickets.order_id instead of
--    restaurant_order_id and omitted subtotal_price / completed_at.
-- 3. Consolidate duplicate kitchen_tickets -> restaurant_orders triggers and sync
--    linked ROOM_SERVICE guest_service_requests automatically.
-- 4. Restore KDS ticket cancellation inside cancel_restaurant_order.
-- ============================================================

-- 1. Helper: Resolve public.profiles.id from auth.uid()
CREATE OR REPLACE FUNCTION public.resolve_profile_id_from_auth(p_auth_uid UUID)
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
BEGIN
  IF p_auth_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT id INTO v_profile_id
  FROM public.profiles
  WHERE auth_user_id = p_auth_uid OR id = p_auth_uid
  LIMIT 1;

  RETURN v_profile_id;
END;
$$;

-- 2. Fix create_or_fire_kitchen_ticket
CREATE OR REPLACE FUNCTION public.create_or_fire_kitchen_ticket(
  p_order_id UUID,
  p_property_id UUID,
  p_priority VARCHAR DEFAULT 'NORMAL'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_order RECORD;
  v_existing_ticket RECORD;
  v_ticket_id UUID;
  v_ticket_num TEXT;
  v_item RECORD;
  v_station_id UUID;
  v_item_count INT := 0;
BEGIN
  v_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  SELECT id, property_id, restaurant_id, order_number, status, order_type, table_id
  INTO v_order
  FROM public.restaurant_orders
  WHERE id = p_order_id AND property_id = p_property_id;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Restaurant order not found.';
  END IF;

  IF v_order.status = 'CANCELLED' THEN
    RAISE EXCEPTION 'Cannot fire kitchen ticket for cancelled order.';
  END IF;

  SELECT id, ticket_number, status INTO v_existing_ticket
  FROM public.kitchen_tickets
  WHERE restaurant_order_id = p_order_id;

  IF v_existing_ticket.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'ticket_id', v_existing_ticket.id,
      'ticket_number', v_existing_ticket.ticket_number,
      'status', v_existing_ticket.status,
      'is_existing', true
    );
  END IF;

  v_ticket_num := public.generate_kitchen_ticket_number(p_property_id);

  INSERT INTO public.kitchen_tickets (
    property_id,
    restaurant_id,
    restaurant_order_id,
    ticket_number,
    status,
    priority,
    fired_at
  ) VALUES (
    p_property_id,
    v_order.restaurant_id,
    p_order_id,
    v_ticket_num,
    'QUEUED',
    COALESCE(p_priority, 'NORMAL'),
    now()
  )
  RETURNING id INTO v_ticket_id;

  FOR v_item IN (
    SELECT id, menu_item_id, item_name, quantity, notes
    FROM public.restaurant_order_items
    WHERE order_id = p_order_id
  ) LOOP
    SELECT kitchen_station_id INTO v_station_id
    FROM public.menu_item_kitchen_stations
    WHERE menu_item_id = v_item.menu_item_id
    ORDER BY is_primary DESC, display_order ASC
    LIMIT 1;

    INSERT INTO public.kitchen_ticket_items (
      kitchen_ticket_id,
      restaurant_order_item_id,
      station_id,
      item_name,
      quantity,
      notes,
      status
    ) VALUES (
      v_ticket_id,
      v_item.id,
      v_station_id,
      v_item.item_name,
      v_item.quantity,
      v_item.notes,
      'QUEUED'
    );

    v_item_count := v_item_count + 1;
  END LOOP;

  IF v_order.status IN ('OPEN', 'DRAFT') THEN
    UPDATE public.restaurant_orders
    SET status = 'CONFIRMED',
        updated_at = now()
    WHERE id = p_order_id;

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
      p_order_id,
      'CONFIRMED',
      v_order.status,
      'CONFIRMED',
      v_profile_id,
      'Order confirmed and fired to KDS ticket ' || v_ticket_num
    );
  END IF;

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
    v_ticket_id,
    'TICKET_CREATED',
    NULL,
    'QUEUED',
    v_profile_id,
    'Ticket created with ' || v_item_count || ' items'
  );

  RETURN jsonb_build_object(
    'success', true,
    'ticket_id', v_ticket_id,
    'ticket_number', v_ticket_num,
    'status', 'QUEUED',
    'item_count', v_item_count,
    'is_existing', false
  );
END;
$$;

-- 3. Fix start_kitchen_ticket_item
CREATE OR REPLACE FUNCTION public.start_kitchen_ticket_item(
  p_ticket_item_id UUID,
  p_property_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_item RECORD;
  v_ticket RECORD;
BEGIN
  v_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  SELECT kti.id, kti.kitchen_ticket_id, kti.status, kti.item_name
  INTO v_item
  FROM public.kitchen_ticket_items kti
  JOIN public.kitchen_tickets kt ON kt.id = kti.kitchen_ticket_id
  WHERE kti.id = p_ticket_item_id AND kt.property_id = p_property_id;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Ticket item not found or property mismatch.';
  END IF;

  IF v_item.status NOT IN ('QUEUED', 'REMAKE') THEN
    RAISE EXCEPTION 'Item cannot be started from current status: %', v_item.status;
  END IF;

  UPDATE public.kitchen_ticket_items
  SET status = 'IN_PROGRESS',
      started_at = COALESCE(started_at, now()),
      updated_at = now()
  WHERE id = p_ticket_item_id;

  SELECT id, status, started_at INTO v_ticket
  FROM public.kitchen_tickets
  WHERE id = v_item.kitchen_ticket_id;

  IF v_ticket.status = 'QUEUED' THEN
    UPDATE public.kitchen_tickets
    SET status = 'IN_PROGRESS',
        started_at = COALESCE(started_at, now()),
        updated_at = now()
    WHERE id = v_item.kitchen_ticket_id;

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
      v_item.kitchen_ticket_id,
      'TICKET_STARTED',
      'QUEUED',
      'IN_PROGRESS',
      v_profile_id,
      'Ticket preparation started'
    );
  END IF;

  INSERT INTO public.kitchen_ticket_events (
    property_id,
    ticket_id,
    ticket_item_id,
    event_type,
    from_status,
    to_status,
    performed_by,
    notes
  ) VALUES (
    p_property_id,
    v_item.kitchen_ticket_id,
    p_ticket_item_id,
    'ITEM_STARTED',
    v_item.status,
    'IN_PROGRESS',
    v_profile_id,
    'Item ' || v_item.item_name || ' started'
  );

  RETURN jsonb_build_object('success', true, 'ticket_item_id', p_ticket_item_id, 'status', 'IN_PROGRESS');
END;
$$;

-- 4. Fix ready_kitchen_ticket_item
CREATE OR REPLACE FUNCTION public.ready_kitchen_ticket_item(
  p_ticket_item_id UUID,
  p_property_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_item RECORD;
  v_ticket_status VARCHAR(30);
  v_unfinished_count INT;
BEGIN
  v_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  SELECT kti.id, kti.kitchen_ticket_id, kti.status, kti.item_name
  INTO v_item
  FROM public.kitchen_ticket_items kti
  JOIN public.kitchen_tickets kt ON kt.id = kti.kitchen_ticket_id
  WHERE kti.id = p_ticket_item_id AND kt.property_id = p_property_id;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Ticket item not found or property mismatch.';
  END IF;

  IF v_item.status NOT IN ('IN_PROGRESS', 'QUEUED', 'REMAKE') THEN
    RAISE EXCEPTION 'Item cannot be marked READY from current status: %', v_item.status;
  END IF;

  UPDATE public.kitchen_ticket_items
  SET status = 'READY',
      started_at = COALESCE(started_at, now()),
      ready_at = now(),
      updated_at = now()
  WHERE id = p_ticket_item_id;

  SELECT status INTO v_ticket_status
  FROM public.kitchen_tickets
  WHERE id = v_item.kitchen_ticket_id;

  SELECT count(*) INTO v_unfinished_count
  FROM public.kitchen_ticket_items
  WHERE kitchen_ticket_id = v_item.kitchen_ticket_id
    AND status NOT IN ('READY', 'COMPLETED', 'CANCELLED');

  IF v_unfinished_count = 0 THEN
    UPDATE public.kitchen_tickets
    SET status = 'READY',
        started_at = COALESCE(started_at, now()),
        ready_at = COALESCE(ready_at, now()),
        updated_at = now()
    WHERE id = v_item.kitchen_ticket_id;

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
      v_item.kitchen_ticket_id,
      'TICKET_READY',
      COALESCE(v_ticket_status, 'IN_PROGRESS'),
      'READY',
      v_profile_id,
      'All active items are ready for pickup/service'
    );
  ELSIF v_ticket_status = 'QUEUED' THEN
    UPDATE public.kitchen_tickets
    SET status = 'IN_PROGRESS',
        started_at = COALESCE(started_at, now()),
        updated_at = now()
    WHERE id = v_item.kitchen_ticket_id;
  END IF;

  INSERT INTO public.kitchen_ticket_events (
    property_id,
    ticket_id,
    ticket_item_id,
    event_type,
    from_status,
    to_status,
    performed_by,
    notes
  ) VALUES (
    p_property_id,
    v_item.kitchen_ticket_id,
    p_ticket_item_id,
    'ITEM_READY',
    v_item.status,
    'READY',
    v_profile_id,
    'Item ' || v_item.item_name || ' is ready'
  );

  RETURN jsonb_build_object('success', true, 'ticket_item_id', p_ticket_item_id, 'status', 'READY');
END;
$$;

-- 5. Fix complete_kitchen_ticket_item
CREATE OR REPLACE FUNCTION public.complete_kitchen_ticket_item(
  p_ticket_item_id UUID,
  p_property_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_item RECORD;
  v_ticket_status VARCHAR(30);
  v_unfinished_count INT;
BEGIN
  v_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  SELECT kti.id, kti.kitchen_ticket_id, kti.status, kti.item_name
  INTO v_item
  FROM public.kitchen_ticket_items kti
  JOIN public.kitchen_tickets kt ON kt.id = kti.kitchen_ticket_id
  WHERE kti.id = p_ticket_item_id AND kt.property_id = p_property_id;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Ticket item not found or property mismatch.';
  END IF;

  IF v_item.status NOT IN ('READY', 'IN_PROGRESS', 'QUEUED') THEN
    RAISE EXCEPTION 'Item cannot be completed from current status: %', v_item.status;
  END IF;

  UPDATE public.kitchen_ticket_items
  SET status = 'COMPLETED',
      started_at = COALESCE(started_at, now()),
      ready_at = COALESCE(ready_at, now()),
      completed_at = now(),
      updated_at = now()
  WHERE id = p_ticket_item_id;

  SELECT status INTO v_ticket_status
  FROM public.kitchen_tickets
  WHERE id = v_item.kitchen_ticket_id;

  SELECT count(*) INTO v_unfinished_count
  FROM public.kitchen_ticket_items
  WHERE kitchen_ticket_id = v_item.kitchen_ticket_id
    AND status NOT IN ('COMPLETED', 'CANCELLED');

  IF v_unfinished_count = 0 THEN
    UPDATE public.kitchen_tickets
    SET status = 'COMPLETED',
        started_at = COALESCE(started_at, now()),
        ready_at = COALESCE(ready_at, now()),
        completed_at = COALESCE(completed_at, now()),
        updated_at = now()
    WHERE id = v_item.kitchen_ticket_id;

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
      v_item.kitchen_ticket_id,
      'TICKET_COMPLETED',
      COALESCE(v_ticket_status, 'READY'),
      'COMPLETED',
      v_profile_id,
      'All items served and ticket completed'
    );
  END IF;

  INSERT INTO public.kitchen_ticket_events (
    property_id,
    ticket_id,
    ticket_item_id,
    event_type,
    from_status,
    to_status,
    performed_by,
    notes
  ) VALUES (
    p_property_id,
    v_item.kitchen_ticket_id,
    p_ticket_item_id,
    'ITEM_COMPLETED',
    v_item.status,
    'COMPLETED',
    v_profile_id,
    'Item ' || v_item.item_name || ' served / completed'
  );

  RETURN jsonb_build_object('success', true, 'ticket_item_id', p_ticket_item_id, 'status', 'COMPLETED');
END;
$$;

-- 6. Fix requeue_kitchen_ticket_item
CREATE OR REPLACE FUNCTION public.requeue_kitchen_ticket_item(
  p_ticket_item_id UUID,
  p_property_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_item RECORD;
BEGIN
  v_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  SELECT kti.id, kti.kitchen_ticket_id, kti.status, kti.item_name
  INTO v_item
  FROM public.kitchen_ticket_items kti
  JOIN public.kitchen_tickets kt ON kt.id = kti.kitchen_ticket_id
  WHERE kti.id = p_ticket_item_id AND kt.property_id = p_property_id;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Ticket item not found or property mismatch.';
  END IF;

  IF v_item.status != 'IN_PROGRESS' THEN
    RAISE EXCEPTION 'Only IN_PROGRESS items can be requeued (current: %).', v_item.status;
  END IF;

  UPDATE public.kitchen_ticket_items
  SET status = 'QUEUED',
      updated_at = now()
  WHERE id = p_ticket_item_id;

  INSERT INTO public.kitchen_ticket_events (
    property_id,
    ticket_id,
    ticket_item_id,
    event_type,
    from_status,
    to_status,
    performed_by,
    notes
  ) VALUES (
    p_property_id,
    v_item.kitchen_ticket_id,
    p_ticket_item_id,
    'ITEM_REQUEUED',
    'IN_PROGRESS',
    'QUEUED',
    v_profile_id,
    COALESCE(p_notes, 'Item requeued to waiting status')
  );

  RETURN jsonb_build_object('success', true, 'ticket_item_id', p_ticket_item_id, 'status', 'QUEUED');
END;
$$;

-- 7. Fix remake_kitchen_ticket_item
CREATE OR REPLACE FUNCTION public.remake_kitchen_ticket_item(
  p_ticket_item_id UUID,
  p_property_id UUID,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_item RECORD;
BEGIN
  v_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  IF p_reason IS NULL OR trim(p_reason) = '' THEN
    RAISE EXCEPTION 'A reason is required to re-fire/remake an item.';
  END IF;

  SELECT kti.id, kti.kitchen_ticket_id, kti.status, kti.item_name, kti.remake_count
  INTO v_item
  FROM public.kitchen_ticket_items kti
  JOIN public.kitchen_tickets kt ON kt.id = kti.kitchen_ticket_id
  WHERE kti.id = p_ticket_item_id AND kt.property_id = p_property_id;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Ticket item not found or property mismatch.';
  END IF;

  UPDATE public.kitchen_ticket_items
  SET status = 'REMAKE',
      remake_count = v_item.remake_count + 1,
      remake_reason = trim(p_reason),
      updated_at = now()
  WHERE id = p_ticket_item_id;

  UPDATE public.kitchen_tickets
  SET status = 'IN_PROGRESS',
      updated_at = now()
  WHERE id = v_item.kitchen_ticket_id;

  INSERT INTO public.kitchen_ticket_events (
    property_id,
    ticket_id,
    ticket_item_id,
    event_type,
    from_status,
    to_status,
    performed_by,
    notes
  ) VALUES (
    p_property_id,
    v_item.kitchen_ticket_id,
    p_ticket_item_id,
    'ITEM_REMADE',
    v_item.status,
    'REMAKE',
    v_profile_id,
    'Remake requested: ' || trim(p_reason)
  );

  RETURN jsonb_build_object('success', true, 'ticket_item_id', p_ticket_item_id, 'status', 'REMAKE', 'remake_count', v_item.remake_count + 1);
END;
$$;

-- 8. Fix update_kitchen_ticket_priority
CREATE OR REPLACE FUNCTION public.update_kitchen_ticket_priority(
  p_ticket_id UUID,
  p_property_id UUID,
  p_priority VARCHAR
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_old_priority VARCHAR;
BEGIN
  v_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  IF p_priority NOT IN ('LOW', 'NORMAL', 'HIGH', 'URGENT') THEN
    RAISE EXCEPTION 'Invalid priority: %', p_priority;
  END IF;

  SELECT priority INTO v_old_priority
  FROM public.kitchen_tickets
  WHERE id = p_ticket_id AND property_id = p_property_id;

  IF v_old_priority IS NULL THEN
    RAISE EXCEPTION 'Ticket not found.';
  END IF;

  UPDATE public.kitchen_tickets
  SET priority = p_priority,
      updated_at = now()
  WHERE id = p_ticket_id;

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
    p_ticket_id,
    'PRIORITY_CHANGED',
    v_old_priority,
    p_priority,
    v_profile_id,
    'Priority elevated from ' || v_old_priority || ' to ' || p_priority
  );

  RETURN jsonb_build_object('success', true, 'ticket_id', p_ticket_id, 'priority', p_priority);
END;
$$;

-- 9. Consolidate KDS -> Restaurant Order -> Table -> Guest Request Status Sync Trigger
DROP TRIGGER IF EXISTS trg_sync_kitchen_ticket_status ON public.kitchen_tickets;
DROP TRIGGER IF EXISTS trg_sync_kitchen_ticket_to_order ON public.kitchen_tickets;

CREATE OR REPLACE FUNCTION public.sync_kitchen_ticket_to_order()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_target_order_status VARCHAR(30);
  v_event_type VARCHAR(30);
  v_other_active_orders INT;
  v_request_target_status VARCHAR(30);
BEGIN
  IF NEW.restaurant_order_id IS NOT NULL AND (OLD.status IS DISTINCT FROM NEW.status) THEN
    SELECT id, order_number, order_type, status, table_id
    INTO v_order
    FROM public.restaurant_orders
    WHERE id = NEW.restaurant_order_id;

    IF v_order.id IS NULL THEN
      RETURN NEW;
    END IF;

    IF NEW.status = 'IN_PROGRESS' THEN
      v_target_order_status := 'PREPARING';
      v_event_type := 'UPDATED';
      v_request_target_status := 'IN_PROGRESS';
    ELSIF NEW.status = 'READY' THEN
      v_target_order_status := 'READY';
      v_event_type := 'UPDATED';
      v_request_target_status := 'IN_PROGRESS';
    ELSIF NEW.status = 'COMPLETED' THEN
      v_target_order_status := CASE WHEN v_order.order_type = 'DINE_IN' THEN 'SERVED' ELSE 'COMPLETED' END;
      v_event_type := 'COMPLETED';
      v_request_target_status := 'COMPLETED';
    ELSIF NEW.status = 'CANCELLED' THEN
      v_target_order_status := 'CANCELLED';
      v_event_type := 'CANCELLED';
      v_request_target_status := 'CANCELLED';
    ELSE
      v_target_order_status := NULL;
    END IF;

    IF v_target_order_status IS NOT NULL AND v_order.status NOT IN ('CANCELLED') THEN
      IF NOT (v_order.status IN ('COMPLETED', 'SERVED') AND v_target_order_status IN ('PREPARING', 'READY')) THEN
        UPDATE public.restaurant_orders
        SET status = v_target_order_status,
            completed_at = CASE
              WHEN v_target_order_status IN ('COMPLETED', 'SERVED') THEN COALESCE(completed_at, now())
              ELSE completed_at
            END,
            cancelled_at = CASE
              WHEN v_target_order_status = 'CANCELLED' THEN COALESCE(cancelled_at, now())
              ELSE cancelled_at
            END,
            updated_at = now()
        WHERE id = v_order.id;

        INSERT INTO public.restaurant_order_events (
          property_id,
          order_id,
          event_type,
          from_status,
          to_status,
          notes
        ) VALUES (
          NEW.property_id,
          v_order.id,
          v_event_type,
          v_order.status,
          v_target_order_status,
          'Kitchen ticket ' || NEW.ticket_number || ' transitioned to ' || NEW.status
        );
      END IF;
    END IF;

    -- Release Dine-In table when completed/cancelled if no other active orders remain
    IF v_order.table_id IS NOT NULL AND NEW.status IN ('COMPLETED', 'CANCELLED') THEN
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

    -- Keep linked Guest Service Request (Food Order #...) synced for guest & staff visibility
    IF v_order.order_number IS NOT NULL AND v_request_target_status IS NOT NULL THEN
      UPDATE public.guest_service_requests
      SET status = v_request_target_status,
          acknowledged_at = COALESCE(acknowledged_at, now()),
          started_at = CASE
            WHEN v_request_target_status IN ('IN_PROGRESS', 'COMPLETED') THEN COALESCE(started_at, now())
            ELSE started_at
          END,
          completed_at = CASE
            WHEN v_request_target_status = 'COMPLETED' THEN COALESCE(completed_at, now())
            ELSE completed_at
          END,
          cancelled_at = CASE
            WHEN v_request_target_status = 'CANCELLED' THEN COALESCE(cancelled_at, now())
            ELSE cancelled_at
          END,
          updated_at = now()
      WHERE property_id = NEW.property_id
        AND category = 'ROOM_SERVICE'
        AND title LIKE ('Food Order #' || v_order.order_number || '%')
        AND status NOT IN ('COMPLETED', 'CANCELLED', 'REJECTED');
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_kitchen_ticket_to_order
AFTER UPDATE OF status ON public.kitchen_tickets
FOR EACH ROW
EXECUTE FUNCTION public.sync_kitchen_ticket_to_order();

-- 10. Restore KDS cancellation inside cancel_restaurant_order (with v_profile_id FK safety)
CREATE OR REPLACE FUNCTION public.cancel_restaurant_order(
  p_order_id UUID,
  p_property_id UUID,
  p_cancellation_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_current_status VARCHAR(30);
  v_table_id UUID;
  v_order_number VARCHAR(50);
  v_other_active_orders INT;
  v_ticket_id UUID;
  v_ticket_status VARCHAR(30);
BEGIN
  v_profile_id := public.resolve_profile_id_from_auth(auth.uid());

  IF p_cancellation_reason IS NULL OR trim(p_cancellation_reason) = '' THEN
    RAISE EXCEPTION 'A reason is required to cancel a restaurant order.';
  END IF;

  SELECT status, table_id, order_number INTO v_current_status, v_table_id, v_order_number
  FROM public.restaurant_orders
  WHERE id = p_order_id AND property_id = p_property_id;

  IF v_current_status IS NULL THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_current_status = 'CANCELLED' THEN
    RAISE EXCEPTION 'Order is already cancelled.';
  END IF;

  IF v_current_status = 'COMPLETED' THEN
    RAISE EXCEPTION 'Completed orders cannot be cancelled casually. Please issue a credit/void through management.';
  END IF;

  UPDATE public.restaurant_orders
  SET status = 'CANCELLED',
      cancelled_by = v_profile_id,
      cancellation_reason = trim(p_cancellation_reason),
      cancelled_at = now(),
      updated_at = now()
  WHERE id = p_order_id;

  SELECT id, status INTO v_ticket_id, v_ticket_status
  FROM public.kitchen_tickets
  WHERE restaurant_order_id = p_order_id;

  IF v_ticket_id IS NOT NULL AND v_ticket_status != 'CANCELLED' THEN
    UPDATE public.kitchen_tickets
    SET status = 'CANCELLED',
        updated_at = now()
    WHERE id = v_ticket_id;

    UPDATE public.kitchen_ticket_items
    SET status = 'CANCELLED',
        updated_at = now()
    WHERE kitchen_ticket_id = v_ticket_id AND status != 'COMPLETED';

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
      v_ticket_id,
      'TICKET_CANCELLED',
      v_ticket_status,
      'CANCELLED',
      v_profile_id,
      'Order cancelled: ' || trim(p_cancellation_reason)
    );
  END IF;

  IF v_table_id IS NOT NULL THEN
    SELECT count(*) INTO v_other_active_orders
    FROM public.restaurant_orders
    WHERE table_id = v_table_id
      AND id != p_order_id
      AND status NOT IN ('COMPLETED', 'SERVED', 'CANCELLED');

    IF v_other_active_orders = 0 THEN
      UPDATE public.restaurant_tables
      SET status = 'AVAILABLE',
          updated_at = now()
      WHERE id = v_table_id;
    END IF;
  END IF;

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
    p_order_id,
    'CANCELLED',
    v_current_status,
    'CANCELLED',
    v_profile_id,
    'Cancelled: ' || trim(p_cancellation_reason)
  );

  RETURN jsonb_build_object('success', true, 'order_id', p_order_id, 'status', 'CANCELLED');
END;
$$;

-- 11. Fix get_guest_food_order_detail (restaurant_order_id column + subtotal_price + completed_at)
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

GRANT EXECUTE ON FUNCTION public.get_guest_food_order_detail TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.resolve_profile_id_from_auth TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_or_fire_kitchen_ticket TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_kitchen_ticket_item TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ready_kitchen_ticket_item TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_kitchen_ticket_item TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.requeue_kitchen_ticket_item TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.remake_kitchen_ticket_item TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_kitchen_ticket_priority TO authenticated, service_role;
