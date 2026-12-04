-- ==============================================================================
-- RUDRIK HOTEL PMS: GRANT SERVICE_ROLE & WEBHOOK SIMULATION PRIVILEGES
-- Ensures inbound Aiosell webhooks (running via service_role admin client) and
-- authenticated sandbox webhook simulations have full schema-level privileges.
-- ==============================================================================

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO service_role;

-- Allow authenticated property managers to log/update simulated webhook events in Settings
GRANT SELECT, INSERT, UPDATE ON TABLE public.aiosell_webhook_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.aiosell_property_configs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.aiosell_room_mappings TO authenticated;
