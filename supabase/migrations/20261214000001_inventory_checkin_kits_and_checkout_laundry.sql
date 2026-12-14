-- ============================================================
-- INVENTORY CHECK-IN KITS, SHORTAGE ALERTS & CHECKOUT LAUNDRY
-- 1. inventory_checkin_kits: configurable amenity & linen rules
--    per Room Type (or global property default when room_type_id IS NULL)
--    with allocation_basis IN ('PER_ROOM', 'PER_GUEST', 'PER_ADULT')
-- 2. inventory_checkin_shortages: non-blocking shortage alerts
--    logged whenever Check-In needs more stock than available
-- ============================================================

CREATE TABLE IF NOT EXISTS public.inventory_checkin_kits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  room_type_id UUID REFERENCES public.room_types(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  quantity NUMERIC(10, 2) NOT NULL CHECK (quantity > 0),
  allocation_basis TEXT NOT NULL DEFAULT 'PER_ROOM'
    CHECK (allocation_basis IN ('PER_ROOM', 'PER_GUEST', 'PER_ADULT')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_inv_checkin_kits_global_uniq
  ON public.inventory_checkin_kits(property_id, inventory_item_id)
  WHERE room_type_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_inv_checkin_kits_roomtype_uniq
  ON public.inventory_checkin_kits(property_id, room_type_id, inventory_item_id)
  WHERE room_type_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_inv_checkin_kits_property
  ON public.inventory_checkin_kits(property_id, is_active);

ALTER TABLE public.inventory_checkin_kits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_inventory_checkin_kits_select ON public.inventory_checkin_kits;
CREATE POLICY rls_inventory_checkin_kits_select ON public.inventory_checkin_kits
  FOR SELECT TO authenticated
  USING (
    public.user_belongs_to_property(auth.uid(), property_id)
    OR public.is_platform_super_admin(auth.uid())
  );

DROP POLICY IF EXISTS rls_inventory_checkin_kits_write ON public.inventory_checkin_kits;
CREATE POLICY rls_inventory_checkin_kits_write ON public.inventory_checkin_kits
  FOR ALL TO authenticated
  USING (
    public.user_belongs_to_property(auth.uid(), property_id)
    OR public.is_platform_super_admin(auth.uid())
  )
  WITH CHECK (
    public.user_belongs_to_property(auth.uid(), property_id)
    OR public.is_platform_super_admin(auth.uid())
  );

CREATE TABLE IF NOT EXISTS public.inventory_checkin_shortages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  stay_id UUID REFERENCES public.stays(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  inventory_item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  required_quantity NUMERIC(10, 2) NOT NULL CHECK (required_quantity > 0),
  issued_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (issued_quantity >= 0),
  shortage_quantity NUMERIC(10, 2) NOT NULL CHECK (shortage_quantity > 0),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED')),
  notes TEXT,
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inv_checkin_shortages_open
  ON public.inventory_checkin_shortages(property_id, status, created_at DESC);

ALTER TABLE public.inventory_checkin_shortages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_inventory_checkin_shortages_select ON public.inventory_checkin_shortages;
CREATE POLICY rls_inventory_checkin_shortages_select ON public.inventory_checkin_shortages
  FOR SELECT TO authenticated
  USING (
    public.user_belongs_to_property(auth.uid(), property_id)
    OR public.is_platform_super_admin(auth.uid())
  );

DROP POLICY IF EXISTS rls_inventory_checkin_shortages_write ON public.inventory_checkin_shortages;
CREATE POLICY rls_inventory_checkin_shortages_write ON public.inventory_checkin_shortages
  FOR ALL TO authenticated
  USING (
    public.user_belongs_to_property(auth.uid(), property_id)
    OR public.is_platform_super_admin(auth.uid())
  )
  WITH CHECK (
    public.user_belongs_to_property(auth.uid(), property_id)
    OR public.is_platform_super_admin(auth.uid())
  );
