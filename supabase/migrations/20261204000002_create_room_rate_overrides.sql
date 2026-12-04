-- ============================================================
-- STAYHUB MIGRATION: DYNAMIC DATE-WISE & DATE-RANGE ROOM PRICING
-- Supports setting future/seasonal/date-range & per-date rates
-- per Room Type or specific Physical Room, synced with Rooms & Bookings.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.room_rate_overrides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    room_type_id UUID NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
    room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
    rate_date DATE NOT NULL,
    nightly_rate NUMERIC(12,2) NOT NULL CHECK (nightly_rate >= 0),
    label VARCHAR(120),
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enforce unique override per (property, room_type, room OR category-wide, rate_date)
CREATE UNIQUE INDEX IF NOT EXISTS uq_room_rate_override_scope
ON public.room_rate_overrides (
    property_id,
    room_type_id,
    COALESCE(room_id, '00000000-0000-0000-0000-000000000000'::uuid),
    rate_date
);

CREATE INDEX IF NOT EXISTS idx_room_rate_overrides_lookup
ON public.room_rate_overrides (property_id, rate_date, room_type_id);

CREATE INDEX IF NOT EXISTS idx_room_rate_overrides_room
ON public.room_rate_overrides (property_id, room_id, rate_date)
WHERE room_id IS NOT NULL;

-- Tenant integrity trigger: verify room_type_id & optional room_id belong to property_id
CREATE OR REPLACE FUNCTION public.check_room_rate_override_tenant_consistency()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_room_type_prop UUID;
    v_room RECORD;
BEGIN
    SELECT property_id INTO v_room_type_prop
    FROM public.room_types
    WHERE id = NEW.room_type_id;

    IF v_room_type_prop IS NULL OR v_room_type_prop <> NEW.property_id THEN
        RAISE EXCEPTION 'Cross-tenant violation: room_type_id % does not belong to property_id %',
            NEW.room_type_id, NEW.property_id;
    END IF;

    IF NEW.room_id IS NOT NULL THEN
        SELECT property_id, room_type_id INTO v_room
        FROM public.rooms
        WHERE id = NEW.room_id;

        IF v_room.property_id IS NULL OR v_room.property_id <> NEW.property_id THEN
            RAISE EXCEPTION 'Cross-tenant violation: room_id % does not belong to property_id %',
                NEW.room_id, NEW.property_id;
        END IF;

        IF v_room.room_type_id <> NEW.room_type_id THEN
            NEW.room_type_id := v_room.room_type_id;
        END IF;
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_room_rate_override_tenant_consistency ON public.room_rate_overrides;
CREATE TRIGGER trg_room_rate_override_tenant_consistency
BEFORE INSERT OR UPDATE ON public.room_rate_overrides
FOR EACH ROW
EXECUTE FUNCTION public.check_room_rate_override_tenant_consistency();

-- Enable RLS
ALTER TABLE public.room_rate_overrides ENABLE ROW LEVEL SECURITY;

-- SELECT: Property staff (plus public active property quote lookup via anon)
DROP POLICY IF EXISTS "room_rate_overrides_select_staff" ON public.room_rate_overrides;
CREATE POLICY "room_rate_overrides_select_staff" ON public.room_rate_overrides
FOR SELECT TO authenticated
USING (
    public.user_belongs_to_property(auth.uid(), property_id)
);

DROP POLICY IF EXISTS "room_rate_overrides_select_public" ON public.room_rate_overrides;
CREATE POLICY "room_rate_overrides_select_public" ON public.room_rate_overrides
FOR SELECT TO anon
USING (
    EXISTS (
        SELECT 1 FROM public.properties p
        WHERE p.id = property_id AND p.status = 'active'
    )
);

-- INSERT / UPDATE / DELETE: Hotel Owner or General Manager
DROP POLICY IF EXISTS "room_rate_overrides_insert_policy" ON public.room_rate_overrides;
CREATE POLICY "room_rate_overrides_insert_policy" ON public.room_rate_overrides
FOR INSERT TO authenticated
WITH CHECK (
    public.user_has_property_role(auth.uid(), property_id, ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER'])
);

DROP POLICY IF EXISTS "room_rate_overrides_update_policy" ON public.room_rate_overrides;
CREATE POLICY "room_rate_overrides_update_policy" ON public.room_rate_overrides
FOR UPDATE TO authenticated
USING (
    public.user_has_property_role(auth.uid(), property_id, ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER'])
)
WITH CHECK (
    public.user_has_property_role(auth.uid(), property_id, ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER'])
);

DROP POLICY IF EXISTS "room_rate_overrides_delete_policy" ON public.room_rate_overrides;
CREATE POLICY "room_rate_overrides_delete_policy" ON public.room_rate_overrides
FOR DELETE TO authenticated
USING (
    public.user_has_property_role(auth.uid(), property_id, ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER'])
);

GRANT SELECT ON public.room_rate_overrides TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.room_rate_overrides TO authenticated;
