-- ============================================================
-- DISABLE IN-APP HOTEL / ORGANIZATION CREATION FOR ALL ROLES
-- Properties (Rudrik Purulia & Rudrik Tarapith) are pre-configured;
-- nobody (including SUPER_ADMIN) can create new hotels from the UI/API.
-- ============================================================

-- 1. Revoke self-service / admin onboarding RPC execution from client roles
REVOKE ALL ON FUNCTION public.create_hotel_onboarding(
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR
) FROM PUBLIC, anon, authenticated;

-- 2. Lock INSERT on organizations and properties for authenticated client sessions
DROP POLICY IF EXISTS "org_insert_policy" ON public.organizations;
CREATE POLICY "org_insert_policy" ON public.organizations
  FOR INSERT TO authenticated
  WITH CHECK (false);

DROP POLICY IF EXISTS "property_insert_policy" ON public.properties;
CREATE POLICY "property_insert_policy" ON public.properties
  FOR INSERT TO authenticated
  WITH CHECK (false);

NOTIFY pgrst, 'reload schema';
