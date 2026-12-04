-- Rudrik Hotel PMS: Generic & Returnable Hotel Inventory Tracking Extension
-- Adds tracking_mode (CONSUMABLE vs RETURNABLE), unit_cost, inventory_room_allocations,
-- automatic stay checkout -> IN_LAUNDRY trigger, and housekeeping/front-desk inventory grants.

ALTER TABLE public.inventory_items
  ADD COLUMN IF NOT EXISTS tracking_mode TEXT NOT NULL DEFAULT 'CONSUMABLE'
    CHECK (tracking_mode IN ('CONSUMABLE', 'RETURNABLE')),
  ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.inventory_room_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES public.inventory_locations(id) ON DELETE CASCADE,
  stay_id UUID REFERENCES public.stays(id) ON DELETE SET NULL,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  guest_id UUID REFERENCES public.guests(id) ON DELETE SET NULL,
  guest_request_id UUID REFERENCES public.guest_service_requests(id) ON DELETE SET NULL,
  quantity NUMERIC(12,2) NOT NULL CHECK (quantity > 0),
  tracking_mode TEXT NOT NULL CHECK (tracking_mode IN ('CONSUMABLE', 'RETURNABLE')),
  status TEXT NOT NULL CHECK (status IN ('CONSUMED', 'WITH_GUEST', 'IN_LAUNDRY', 'RETURNED', 'DAMAGED_LOST')),
  notes TEXT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_out_at TIMESTAMPTZ,
  cleaned_at TIMESTAMPTZ,
  issued_by UUID REFERENCES auth.users(id),
  cleaned_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inv_alloc_property_status
  ON public.inventory_room_allocations (property_id, status);
CREATE INDEX IF NOT EXISTS idx_inv_alloc_stay_status
  ON public.inventory_room_allocations (stay_id, status);
CREATE INDEX IF NOT EXISTS idx_inv_alloc_item_status
  ON public.inventory_room_allocations (inventory_item_id, status);

ALTER TABLE public.inventory_room_allocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can view inventory_room_allocations for their property" ON public.inventory_room_allocations;
DROP POLICY IF EXISTS "Staff can insert inventory_room_allocations for their property" ON public.inventory_room_allocations;
DROP POLICY IF EXISTS "Staff can update inventory_room_allocations for their property" ON public.inventory_room_allocations;
DROP POLICY IF EXISTS "Staff can delete inventory_room_allocations for their property" ON public.inventory_room_allocations;

CREATE POLICY "Staff can view inventory_room_allocations for their property"
  ON public.inventory_room_allocations FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.property_memberships pm
      WHERE pm.property_id = inventory_room_allocations.property_id
        AND pm.user_id = auth.uid()
        AND pm.status = 'active'
    )
  );

CREATE POLICY "Staff can insert inventory_room_allocations for their property"
  ON public.inventory_room_allocations FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.property_memberships pm
      WHERE pm.property_id = inventory_room_allocations.property_id
        AND pm.user_id = auth.uid()
        AND pm.status = 'active'
    )
  );

CREATE POLICY "Staff can update inventory_room_allocations for their property"
  ON public.inventory_room_allocations FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.property_memberships pm
      WHERE pm.property_id = inventory_room_allocations.property_id
        AND pm.user_id = auth.uid()
        AND pm.status = 'active'
    )
  );

CREATE POLICY "Staff can delete inventory_room_allocations for their property"
  ON public.inventory_room_allocations FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.property_memberships pm
      WHERE pm.property_id = inventory_room_allocations.property_id
        AND pm.user_id = auth.uid()
        AND pm.status = 'active'
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.inventory_room_allocations TO authenticated;

-- Automatically move active RETURNABLE items from WITH_GUEST -> IN_LAUNDRY when a stay checks out
CREATE OR REPLACE FUNCTION public.trg_inventory_move_to_laundry_on_checkout()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_alloc RECORD;
BEGIN
  IF NEW.status = 'CHECKED_OUT' AND (OLD.status IS DISTINCT FROM 'CHECKED_OUT') THEN
    FOR v_alloc IN
      SELECT id, property_id, inventory_item_id, location_id, quantity, room_id
      FROM public.inventory_room_allocations
      WHERE stay_id = NEW.id
        AND property_id = NEW.property_id
        AND tracking_mode = 'RETURNABLE'
        AND status = 'WITH_GUEST'
    LOOP
      UPDATE public.inventory_room_allocations
      SET status = 'IN_LAUNDRY',
          checked_out_at = now(),
          updated_at = now()
      WHERE id = v_alloc.id;

      INSERT INTO public.inventory_stock_movements (
        property_id,
        inventory_item_id,
        location_id,
        movement_type,
        quantity,
        reference_type,
        reference_id,
        reason
      ) VALUES (
        v_alloc.property_id,
        v_alloc.inventory_item_id,
        v_alloc.location_id,
        'CHECKOUT_TO_LAUNDRY',
        v_alloc.quantity,
        'STAY',
        NEW.id,
        'Guest checked out — item moved to laundry/cleaning queue'
      );
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stays_inventory_checkout_laundry ON public.stays;
CREATE TRIGGER trg_stays_inventory_checkout_laundry
  AFTER UPDATE OF status ON public.stays
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_inventory_move_to_laundry_on_checkout();

-- Grant HOUSEKEEPING & FRONT_DESK inventory permissions by default
INSERT INTO public.role_default_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.key IN ('inventory.view', 'inventory.manage')
WHERE r.code IN ('HOUSEKEEPING', 'FRONT_DESK')
ON CONFLICT DO NOTHING;
