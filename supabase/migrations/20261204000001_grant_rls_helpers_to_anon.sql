-- Ensure anonymous QR guests evaluating public SELECT policies on restaurants/menu tables
-- do not fail on SECURITY DEFINER helper function permissions.
GRANT EXECUTE ON FUNCTION public.is_platform_super_admin(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.user_belongs_to_property(UUID, UUID) TO anon, authenticated;
