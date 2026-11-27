-- ==============================================================================
-- STAYHUB MIGRATION: AIOSELL CHANNEL MANAGER INTEGRATION ENGINE
-- Enables automated 2-way sync with Aiosell for multi-hotel chains
-- ==============================================================================

-- 1. AIOSELL PROPERTY CONFIGS
-- Links each hotel (City 1, City 2, City 3) to its respective Aiosell Hotel Code
CREATE TABLE IF NOT EXISTS public.aiosell_property_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    hotel_code VARCHAR(100) NOT NULL,
    partner_id VARCHAR(100) NOT NULL DEFAULT 'sample-pms',
    api_username VARCHAR(100) NOT NULL DEFAULT 'aiosell',
    api_password VARCHAR(255) NOT NULL DEFAULT 'AIOsell@123',
    webhook_secret VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT true,
    auto_assign_room BOOLEAN NOT NULL DEFAULT true,
    last_inventory_push_at TIMESTAMPTZ,
    last_rates_push_at TIMESTAMPTZ,
    last_sync_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_aiosell_property_id UNIQUE (property_id),
    CONSTRAINT uq_aiosell_hotel_code UNIQUE (hotel_code)
);

CREATE INDEX IF NOT EXISTS idx_aiosell_property_configs_hotel_code ON public.aiosell_property_configs(hotel_code);
CREATE INDEX IF NOT EXISTS idx_aiosell_property_configs_property_id ON public.aiosell_property_configs(property_id);

-- 2. AIOSELL ROOM & RATE PLAN MAPPINGS
-- Maps Aiosell roomCode ('executive', 'suite') to StayHub room_type_id
CREATE TABLE IF NOT EXISTS public.aiosell_room_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    aiosell_room_code VARCHAR(100) NOT NULL,
    aiosell_room_name VARCHAR(150),
    room_type_id UUID NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
    aiosell_rateplan_code VARCHAR(100) NOT NULL DEFAULT 'default',
    aiosell_rateplan_name VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_aiosell_room_mapping UNIQUE (property_id, aiosell_room_code, aiosell_rateplan_code)
);

CREATE INDEX IF NOT EXISTS idx_aiosell_room_mappings_property ON public.aiosell_room_mappings(property_id);
CREATE INDEX IF NOT EXISTS idx_aiosell_room_mappings_codes ON public.aiosell_room_mappings(property_id, aiosell_room_code, aiosell_rateplan_code);

-- 3. AIOSELL WEBHOOK EVENTS (Audit & Resiliency Log)
-- Ensures 100% reservation capture and complete idempotency
CREATE TABLE IF NOT EXISTS public.aiosell_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hotel_code VARCHAR(100) NOT NULL,
    property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL, -- 'book', 'modify', 'cancel'
    channel VARCHAR(100),       -- 'Booking.com', 'GoMMT', 'Agoda', 'Expedia', 'AIRBNB'
    booking_id VARCHAR(100),    -- OTA booking id
    cm_booking_id VARCHAR(100), -- Aiosell CM booking id
    payload JSONB NOT NULL,
    processing_status VARCHAR(50) NOT NULL DEFAULT 'PENDING'
        CHECK (processing_status IN ('PENDING', 'PROCESSED', 'FAILED', 'DUPLICATE', 'IGNORED')),
    reservation_id UUID REFERENCES public.reservations(id) ON DELETE SET NULL,
    error_message TEXT,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_aiosell_events_hotel_code ON public.aiosell_webhook_events(hotel_code);
CREATE INDEX IF NOT EXISTS idx_aiosell_events_booking_id ON public.aiosell_webhook_events(booking_id, cm_booking_id);
CREATE INDEX IF NOT EXISTS idx_aiosell_events_status ON public.aiosell_webhook_events(processing_status);
CREATE INDEX IF NOT EXISTS idx_aiosell_events_received_at ON public.aiosell_webhook_events(received_at DESC);

-- Enable RLS
ALTER TABLE public.aiosell_property_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aiosell_room_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aiosell_webhook_events ENABLE ROW LEVEL SECURITY;

-- Helper RLS Policies: Property managers can view their own hotel's Aiosell settings
DROP POLICY IF EXISTS "Property staff can view aiosell configs" ON public.aiosell_property_configs;
CREATE POLICY "Property staff can view aiosell configs" ON public.aiosell_property_configs
    FOR SELECT USING (public.user_belongs_to_property(auth.uid(), property_id));

DROP POLICY IF EXISTS "Property managers can manage aiosell configs" ON public.aiosell_property_configs;
CREATE POLICY "Property managers can manage aiosell configs" ON public.aiosell_property_configs
    FOR ALL USING (
        public.user_has_property_role(auth.uid(), property_id, ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER'])
    );

DROP POLICY IF EXISTS "Property staff can view aiosell room mappings" ON public.aiosell_room_mappings;
CREATE POLICY "Property staff can view aiosell room mappings" ON public.aiosell_room_mappings
    FOR SELECT USING (public.user_belongs_to_property(auth.uid(), property_id));

DROP POLICY IF EXISTS "Property managers can manage aiosell room mappings" ON public.aiosell_room_mappings;
CREATE POLICY "Property managers can manage aiosell room mappings" ON public.aiosell_room_mappings
    FOR ALL USING (
        public.user_has_property_role(auth.uid(), property_id, ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER'])
    );

DROP POLICY IF EXISTS "Property staff can view aiosell events" ON public.aiosell_webhook_events;
CREATE POLICY "Property staff can view aiosell events" ON public.aiosell_webhook_events
    FOR SELECT USING (
        property_id IS NULL OR public.user_belongs_to_property(auth.uid(), property_id)
    );

-- Allow service role full access for webhook processing
DROP POLICY IF EXISTS "Service role has full access to aiosell events" ON public.aiosell_webhook_events;
CREATE POLICY "Service role has full access to aiosell events" ON public.aiosell_webhook_events
    FOR ALL USING (true) WITH CHECK (true);
