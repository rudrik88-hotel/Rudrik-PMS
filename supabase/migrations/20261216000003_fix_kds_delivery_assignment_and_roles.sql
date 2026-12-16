-- ============================================================
-- FIX KDS DELIVERY STAFF ASSIGNMENT CONSTRAINT & ROLE RULES
-- 1. Fixes guest_service_requests_assigned_department_check
--    violation ('F&B / Delivery' -> 'RESTAURANT').
-- 2. Restricts KDS delivery assignee to hotel staff & managers
--    only (excludes SUPER_ADMIN, platform admins, and HOTEL_OWNER).
-- ============================================================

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
  v_target_auth_user_id UUID := NULL;
  v_target_is_platform_admin BOOLEAN := false;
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
    SELECT p.id, p.auth_user_id, COALESCE(p.is_platform_admin, false),
           COALESCE(NULLIF(trim(p.full_name), ''), p.email)
    INTO v_target_profile_id, v_target_auth_user_id, v_target_is_platform_admin, v_target_name
    FROM public.profiles p
    WHERE p.id = p_assigned_to
       OR p.auth_user_id = p_assigned_to
    LIMIT 1;

    IF v_target_profile_id IS NULL THEN
      SELECT p.id, p.auth_user_id, COALESCE(p.is_platform_admin, false),
             COALESCE(NULLIF(trim(sm.display_name), ''), NULLIF(trim(p.full_name), ''), p.email)
      INTO v_target_profile_id, v_target_auth_user_id, v_target_is_platform_admin, v_target_name
      FROM public.staff_members sm
      JOIN public.profiles p ON p.id = sm.profile_id
      WHERE sm.id = p_assigned_to
        AND sm.property_id = p_property_id
      LIMIT 1;
    END IF;

    IF v_target_profile_id IS NULL THEN
      RAISE EXCEPTION 'Selected staff member does not have an active login profile yet. Ask an admin to activate their PMS login first.';
    END IF;

    -- Enforce role policy: only staff and managers can be assigned food deliveries (never owner/admin)
    IF v_target_is_platform_admin IS TRUE
       OR EXISTS (
         SELECT 1
         FROM public.property_memberships pm
         JOIN public.roles r ON r.id = pm.role_id
         WHERE pm.property_id = p_property_id
           AND pm.user_id = v_target_auth_user_id
           AND pm.status = 'active'
           AND r.code IN ('SUPER_ADMIN', 'HOTEL_OWNER')
       )
    THEN
      RAISE EXCEPTION 'Food delivery can only be assigned to hotel staff or managers, not hotel owners or admins.';
    END IF;

    -- Verify the selected staff/manager actively belongs to this property
    IF NOT (
      EXISTS (
        SELECT 1
        FROM public.property_memberships pm
        WHERE pm.property_id = p_property_id
          AND pm.user_id = v_target_auth_user_id
          AND pm.status = 'active'
      )
      OR EXISTS (
        SELECT 1
        FROM public.staff_members sm
        WHERE sm.property_id = p_property_id
          AND sm.profile_id = v_target_profile_id
          AND sm.is_active = true
      )
    ) THEN
      RAISE EXCEPTION 'Selected staff member is not active on this property.';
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

  -- Sync linked Room Service Guest Service Request using valid assigned_department CHECK value ('RESTAURANT')
  IF v_order.order_number IS NOT NULL THEN
    UPDATE public.guest_service_requests
    SET assigned_to = v_target_profile_id,
        assigned_department = CASE WHEN v_target_profile_id IS NOT NULL THEN 'RESTAURANT' ELSE NULL END,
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

GRANT EXECUTE ON FUNCTION public.assign_food_delivery_staff(UUID, UUID, UUID, TEXT) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
