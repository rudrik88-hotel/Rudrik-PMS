-- ============================================================================
-- STAY GUESTS & AADHAAR / GOV ID VERIFICATION SUPPORT
-- Tracks all guests checking into a stay (Primary + Companion Guests),
-- adds AADHAAR and VOTER_ID document types, and enforces minimum 1 ID at app
-- layer while allowing staff to add/update remaining guests later on Stay Details.
-- ============================================================================

-- 1. Extend guests.id_document_type check constraint to allow AADHAAR & VOTER_ID
ALTER TABLE public.guests
  DROP CONSTRAINT IF EXISTS guests_id_document_type_check;

ALTER TABLE public.guests
  ADD CONSTRAINT guests_id_document_type_check
  CHECK (
    id_document_type IS NULL
    OR id_document_type::text = ANY (
      ARRAY[
        'AADHAAR'::character varying,
        'PASSPORT'::character varying,
        'DRIVERS_LICENSE'::character varying,
        'NATIONAL_ID'::character varying,
        'VOTER_ID'::character varying,
        'OTHER'::character varying
      ]::text[]
    )
  );

-- 2. Create stay_guests table for all occupants of a stay
CREATE TABLE IF NOT EXISTS public.stay_guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  stay_id UUID NOT NULL REFERENCES public.stays(id) ON DELETE CASCADE,
  guest_id UUID REFERENCES public.guests(id) ON DELETE SET NULL,
  full_name VARCHAR(200) NOT NULL,
  guest_role VARCHAR(20) NOT NULL DEFAULT 'COMPANION'
    CHECK (guest_role IN ('PRIMARY', 'COMPANION', 'CHILD')),
  phone VARCHAR(40),
  id_document_type VARCHAR(30)
    CHECK (
      id_document_type IS NULL
      OR id_document_type IN (
        'AADHAAR',
        'PASSPORT',
        'DRIVERS_LICENSE',
        'NATIONAL_ID',
        'VOTER_ID',
        'OTHER'
      )
    ),
  id_document_number VARCHAR(100),
  verified_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stay_guests_stay_id
  ON public.stay_guests(stay_id);

CREATE INDEX IF NOT EXISTS idx_stay_guests_property_stay
  ON public.stay_guests(property_id, stay_id);

-- 3. Enable RLS with property-scoped access
ALTER TABLE public.stay_guests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stay_guests_select_policy ON public.stay_guests;
CREATE POLICY stay_guests_select_policy ON public.stay_guests
  FOR SELECT
  USING (
    public.user_has_property_role(
      auth.uid(),
      property_id,
      ARRAY[
        'SUPER_ADMIN',
        'HOTEL_OWNER',
        'GENERAL_MANAGER',
        'FRONT_DESK',
        'RECEPTIONIST',
        'ACCOUNTANT',
        'HOUSEKEEPING',
        'MAINTENANCE'
      ]
    )
  );

DROP POLICY IF EXISTS stay_guests_insert_policy ON public.stay_guests;
CREATE POLICY stay_guests_insert_policy ON public.stay_guests
  FOR INSERT
  WITH CHECK (
    public.user_has_property_role(
      auth.uid(),
      property_id,
      ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'RECEPTIONIST']
    )
  );

DROP POLICY IF EXISTS stay_guests_update_policy ON public.stay_guests;
CREATE POLICY stay_guests_update_policy ON public.stay_guests
  FOR UPDATE
  USING (
    public.user_has_property_role(
      auth.uid(),
      property_id,
      ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'RECEPTIONIST']
    )
  )
  WITH CHECK (
    public.user_has_property_role(
      auth.uid(),
      property_id,
      ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'RECEPTIONIST']
    )
  );

DROP POLICY IF EXISTS stay_guests_delete_policy ON public.stay_guests;
CREATE POLICY stay_guests_delete_policy ON public.stay_guests
  FOR DELETE
  USING (
    public.user_has_property_role(
      auth.uid(),
      property_id,
      ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'RECEPTIONIST']
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.stay_guests TO authenticated;
GRANT ALL ON public.stay_guests TO service_role;

-- 4. Backfill existing stays' primary guest into stay_guests if missing
INSERT INTO public.stay_guests (
  property_id,
  stay_id,
  guest_id,
  full_name,
  guest_role,
  phone,
  id_document_type,
  id_document_number,
  verified_at
)
SELECT
  s.property_id,
  s.id,
  s.guest_id,
  COALESCE(NULLIF(TRIM(COALESCE(g.first_name, '') || ' ' || COALESCE(g.last_name, '')), ''), 'Primary Guest'),
  'PRIMARY',
  g.phone,
  g.id_document_type,
  g.id_document_number,
  CASE WHEN NULLIF(TRIM(g.id_document_number), '') IS NOT NULL THEN s.created_at ELSE NULL END
FROM public.stays s
JOIN public.guests g ON g.id = s.guest_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.stay_guests sg WHERE sg.stay_id = s.id
);
