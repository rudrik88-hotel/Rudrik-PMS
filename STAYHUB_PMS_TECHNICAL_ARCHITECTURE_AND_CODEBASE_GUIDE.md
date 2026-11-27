# StayHub Hotel PMS — Complete Technical Architecture & Codebase Guide

**Document Purpose:** This document provides a complete, exhaustive breakdown of the StayHub Hotel Property Management System (PMS) codebase, its directory hierarchy, database schemas, multi-property multi-tenant architecture, feature modules, and the Aiosell Channel Manager integration. It is designed to be provided directly to an AI (such as ChatGPT) or human developer to implement changes, features, or extensions safely without breaking existing business logic.

---

## 1. System Overview & Technology Stack

StayHub is a modern, enterprise-grade, multi-property Hotel Management System built specifically for hotel chains operating properties across multiple cities under a shared brand umbrella.

### Core Technology Stack:
- **Framework:** Next.js 16.3.6 (App Router, Turbopack, React 19.2.8)
- **Language:** TypeScript 5.9.3 (Strict mode)
- **Styling & UI:** Tailwind CSS v4, Radix UI Primitives, Lucide Icons (`lucide-react`)
- **Database & Auth:** Supabase PostgreSQL (AWS `ap-south-1`), Supabase GoTrue Auth, Row-Level Security (RLS)
- **Client/Server Auth:** `@supabase/ssr` (Cookie-based session management conforming to Next.js 16 async cookies)
- **Channel Manager Engine:** Custom Aiosell Channel Manager REST & Webhook engine (`apidocs.aiosell.com`)
- **Realtime Dispatch:** Supabase Realtime subscriptions + Web Audio API operational buzzer

---

## 2. Directory & File Hierarchy

```
hotel-management-system-main/
└── hotel-management-system-main/
    ├── .env.local                     # Supabase & DB connection secrets
    ├── package.json                   # Dependencies (Next 16, React 19, Supabase, Tailwind 4)
    ├── tsconfig.json                  # Path aliases: "@/*" -> "./src/*"
    ├── next.config.ts                 # Next.js configuration
    │
    ├── src/
    │   ├── app/                       # Next.js App Router
    │   │   ├── layout.tsx             # Root HTML layout & fonts
    │   │   ├── page.tsx               # Root landing / redirector to /login or /dashboard
    │   │   │
    │   │   ├── (auth)/                # Authentication Route Group
    │   │   │   ├── login/page.tsx     # Staff & Owner Login screen (with credentials quick-fill)
    │   │   │   └── signup/page.tsx    # Property registration portal
    │   │   │
    │   │   ├── (app)/                 # Protected PMS Back-Office Application
    │   │   │   ├── layout.tsx         # AppShell, Topbar, Sidebar, OperationalAlertProvider
    │   │   │   ├── dashboard/page.tsx # Multi-Property KPI dashboard (Occupancy, ADR, RevPAR)
    │   │   │   ├── front-desk/        # Interactive Visual Tape Chart & Room Grid
    │   │   │   ├── bookings/          # Reservation Management & Calendar / Table views
    │   │   │   ├── rooms/             # Room inventory, room types & status board
    │   │   │   ├── guests/            # Guest CRM & stay history
    │   │   │   ├── housekeeping/      # Room cleaning boards, priority tags & staff assignment
    │   │   │   ├── maintenance/       # Work orders, asset repair logs & equipment tracking
    │   │   │   ├── billing/           # Guest folios, invoice generation, GST/VAT & payments
    │   │   │   ├── pos/               # Restaurant & Room Service Point-of-Sale terminal
    │   │   │   ├── restaurant/        # Table layout, dining orders & billing transfer
    │   │   │   ├── kitchen/           # Kitchen Display System (KDS) for chef station
    │   │   │   ├── menu-configuration/# Restaurant menu items, categories, taxes & pricing
    │   │   │   ├── pos-configuration/ # POS terminals, printers & payment methods
    │   │   │   ├── qr-services/       # In-room QR code generator & contactless guest requests
    │   │   │   ├── guest-requests/    # Live dispatcher for towels, toiletries & luggage help
    │   │   │   ├── staff/             # User management, role assignment & property scoping
    │   │   │   ├── expenses/          # Hotel operating expenditure ledger & vendor payments
    │   │   │   ├── reports/           # Financial night audit, revenue breakdown & exports
    │   │   │   └── settings/page.tsx  # Channel Manager (Aiosell), Brand Hotels & Policies
    │   │   │
    │   │   └── api/
    │   │       ├── auth/callback/route.ts          # OAuth & magic link callback handler
    │   │       └── integrations/aiosell/webhook/   # Aiosell Inbound Webhook Endpoint
    │   │           └── route.ts                    # Receives OTA Book, Modify & Cancel POSTs
    │   │
    │   ├── components/                # Modular Reusable React Components
    │   │   ├── auth/                  # Route permission guards & login components
    │   │   ├── layout/                # AppShell, Topbar, Sidebar, PropertySwitcher
    │   │   ├── integrations/          # AiosellManagerView (Settings tab for channel sync)
    │   │   ├── operational-alerts/    # Topbar audio buzzer & unacknowledged request modal
    │   │   ├── shared/                # PageHeader, KPI cards, Confirmation modals
    │   │   └── ui/                    # Base UI components (Button, Input, Card, Tabs, Badge, etc.)
    │   │
    │   ├── lib/                       # Business Logic, Database Clients & Actions
    │   │   ├── auth/                  # RBAC permissions, session context & Server Actions
    │   │   ├── supabase/              # Supabase SSR server.ts and client.ts factories
    │   │   ├── alerts/                # Web Audio synthesizer & real-time alert manager
    │   │   ├── integrations/aiosell/  # Aiosell Channel Manager Engine:
    │   │   │   ├── types.ts           # Aiosell API & Webhook TypeScript interfaces
    │   │   │   ├── client.ts          # Outbound REST client (rates, inventory, restrictions push)
    │   │   │   ├── webhook-handler.ts # Inbound Webhook processor (idempotent book, modify, cancel)
    │   │   │   └── actions.ts         # Server actions for UI sync triggers & simulations
    │   │   ├── guest-services/        # Room service and amenities dispatch logic
    │   │   └── notifications/         # Notification stream server actions
    │   │
    │   └── types/                     # Core domain TypeScript models (Reservations, Folios, Rooms)
    │
    ├── supabase/
    │   └── migrations/                # Chronological SQL migrations establishing schemas & RLS
    │
    └── scripts/                       # Operational & Integration testing scripts
        ├── test_aiosell_integration.js# Tests outbound Aiosell rates/inventory push
        ├── test_webhook_e2e.js        # Tests inbound Aiosell webhook (book, modify, cancel)
        ├── setup_aiosell_mappings.js  # Maps Aiosell room codes to PMS room type UUIDs
        ├── apply_aiosell_migration.js # Applies channel manager SQL migrations to Postgres
        └── fix_koushik_login.js       # Synchronizes owner credentials in Supabase Auth
```

---

## 3. Database Architecture & Schema

The underlying database is PostgreSQL hosted on Supabase (`tfnusdxtwqzrzblujaju.supabase.co`).

### 3.1 Multi-Tenancy Architecture
Every operational table contains a `property_id UUID REFERENCES properties(id)` foreign key:
- **Tenant Isolation:** All queries, views, and updates are filtered by `property_id`.
- **Property Switcher:** The `HOTEL_OWNER` has memberships across all properties in the brand and can toggle the active `currentProperty` via `useAuth()`.
- **Staff Boundary:** Local staff (`FRONT_DESK`, `HOUSEKEEPING`, `KITCHEN_STAFF`, etc.) only hold membership for a single property and cannot access data from other hotels.

### 3.2 Core Table Directory

#### 1. Identity & Organization:
- `properties`: Hotel profiles (`id`, `name`, `city`, `state`, `property_code`, `status`).
- `profiles`: User information (`id`, `auth_user_id`, `full_name`, `email`, `status`).
- `roles`: RBAC roles (`SUPER_ADMIN`, `HOTEL_OWNER`, `PROPERTY_MANAGER`, `FRONT_DESK`, `HOUSEKEEPING`, `KITCHEN_STAFF`, `MAINTENANCE`).
- `property_memberships`: Maps users to properties and roles (`property_id`, `user_id`, `role_id`, `status`).

#### 2. Inventory & Rooms:
- `room_types`: Categories (`id`, `property_id`, `name`, `code`, `base_price`, `max_occupancy`).
- `rooms`: Physical hotel rooms (`id`, `property_id`, `room_type_id`, `room_number`, `floor`, `status`).
  - *Room Statuses:* `available`, `occupied`, `cleaning`, `maintenance`, `blocked`.

#### 3. Reservations & Guests:
- `guests`: Guest profiles and CRM data (`id`, `property_id`, `full_name`, `email`, `phone`, `id_proof`).
- `reservations`: Bookings (`id`, `property_id`, `guest_id`, `room_type_id`, `room_id`, `check_in_date`, `check_out_date`, `status`, `total_amount`, `source`, `confirmation_number`).
  - *Statuses:* `confirmed`, `checked_in`, `checked_out`, `cancelled`, `no_show`.
  - *Source:* `OTA`, `WALK_IN`, `PHONE`, `DIRECT`.

#### 4. Billing, Folios & Payments:
- `guest_folios`: Ledger opened for each stay (`id`, `reservation_id`, `property_id`, `balance_amount`, `status`).
- `folio_line_items`: Individual charges (`folio_id`, `description`, `amount`, `category`, `tax_amount`).
- `payments`: Financial transactions (`folio_id`, `amount`, `payment_method`, `transaction_ref`, `status`).

#### 5. Housekeeping & Maintenance:
- `housekeeping_tasks`: Cleaning jobs (`room_id`, `assigned_to`, `status`, `priority`).
- `maintenance_tickets`: Equipment repairs (`property_id`, `room_id`, `issue_description`, `severity`, `status`).

#### 6. F&B POS & Kitchen Display System (KDS):
- `restaurant_menus` & `menu_items`: Food & beverage catalog with GST rates.
- `restaurant_tables`: Physical dining tables in the hotel restaurant.
- `orders`: F&B orders (`property_id`, `room_id`, `table_id`, `total_price`, `status`).
- `order_items`: Line items in an order (`order_id`, `menu_item_id`, `quantity`, `special_instructions`).

#### 7. Channel Manager (Aiosell Integration):
- `aiosell_property_configs`: Property credentials (`property_id`, `hotel_code`, `partner_id`, `api_username`, `api_password`, `is_active`, `auto_assign_room`).
- `aiosell_room_mappings`: Mapping table connecting Aiosell room codes to PMS UUIDs:
  - `property_id UUID`
  - `aiosell_room_code VARCHAR` (e.g., `executive`, `suite`)
  - `room_type_id UUID REFERENCES room_types(id)`
  - `aiosell_rateplan_code VARCHAR` (e.g., `ep`, `cp`)
- `aiosell_webhook_events`: Idempotent audit log storing all raw payloads pushed by Aiosell (`hotel_code`, `property_id`, `action`, `channel`, `booking_id`, `payload JSONB`, `processing_status`).

---

## 4. Aiosell Channel Manager Engine

The integration resides inside `src/lib/integrations/aiosell/` and `src/app/api/integrations/aiosell/webhook/`.

### 4.1 Outbound Push (PMS → Aiosell)
Implemented in `src/lib/integrations/aiosell/client.ts`:
- **Base URL:** `https://live.aiosell.com/api/v2/cm`
- **Auth:** HTTP Basic Auth (`username:password`)
- **Push Endpoints:**
  1. `POST /update/{partnerId}`: Pushes available room count and restrictions for specified date ranges.
  2. `POST /update-rates/{partnerId}`: Pushes single/double occupancy room rates.
  3. `GET /property_details/{hotelCode}`: Retrieves room & rateplan metadata from Aiosell.

### 4.2 Inbound Webhook (Aiosell → PMS)
Implemented in `src/app/api/integrations/aiosell/webhook/route.ts` and `src/lib/integrations/aiosell/webhook-handler.ts`:
- **Endpoint:** `POST /api/integrations/aiosell/webhook`
- **Payload Architecture:**
  - `hotelCode`: Identifies the target hotel property.
  - `channel`: Origin OTA (`MakeMyTrip`, `Booking.com`, `Agoda`, `Expedia`, etc.).
  - `action`: `book` (new reservation), `modify` (date/room change), `cancel` (cancellation).
  - `bookingId`: Unique OTA confirmation ID.
- **Processing Logic:**
  1. Resolves target property via `aiosell_property_configs.hotel_code`.
  2. Checks for duplicates in `aiosell_webhook_events` (Idempotent: prevents duplicate bookings).
  3. Finds or creates the `guests` record by email/phone.
  4. Resolves `room_type_id` using `aiosell_room_mappings`.
  5. Inserts or updates the `reservations` record.
  6. Automatically opens a `guest_folios` record.
  7. Triggers an operational alert chime in the top bar for front desk staff.

---

## 5. Multi-Property Brand Operations Guide

The client operates a chain of 3 hotels in 3 different cities under a single brand:

### 1. Zero Cross-Property Staff Sharing:
- Receptionists at Hotel 1 (e.g., Goa) have a single record in `property_memberships` for Hotel 1.
- They cannot see guests, bookings, rooms, or revenue for Hotel 2 (e.g., Mumbai) or Hotel 3 (e.g., Bangalore).
- When a staff member logs in, `useAuth()` automatically scopes their entire session to their assigned property.

### 2. Owner Multi-Property Overview:
- The owner account (`koushikghosh6099@gmail.com`) has the role `HOTEL_OWNER` with active memberships across all 3 properties.
- In the top bar, the `PropertySwitcher` dropdown allows instant switching between properties.
- Switching properties updates `currentProperty` in `AuthContext`, immediately re-rendering the Tape Chart, Housekeeping Board, and POS for that city.

---

## 6. How to Run & Develop

### Local Development Setup:
1. **Directory:** Navigate to the inner project directory:
   ```powershell
   cd hotel-management-system-main\hotel-management-system-main
   ```
2. **Install Dependencies:**
   ```powershell
   npm install
   ```
3. **Environment Secrets (`.env.local`):**
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://tfnusdxtwqzrzblujaju.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   DATABASE_URL=postgresql://postgres.tfnusdxtwqzrzblujaju:Koushik%400109@aws-0-ap-south-1.pooler.supabase.com:6543/postgres
   ```
4. **Start Development Server:**
   ```powershell
   npm run dev
   ```
   Access the application at `http://localhost:3000`.

### Key Credentials:
- **Default Owner Login:** `koushikghosh6099@gmail.com` / `StayHub@2026`
- **Aiosell Sandbox UI:** `https://live.aiosell.com` (`sandboxpms` / `sandboxpms`)
- **Aiosell Test Hotel Code:** `sandbox-pms` (Partner ID: `sample-pms`)

---

## 7. Guidelines for Developers Making Changes

1. **Next.js 16 Server Components & Async Cookies:**
   - Always `await cookies()` when creating a Supabase server client in `src/lib/supabase/server.ts`.
   - Use `"use server"` for mutation actions in `actions.ts` and `"use client"` for interactive UI components.
2. **Always Enforce Property Scoping:**
   - Any new database query MUST include `.eq("property_id", propertyId)`. Never query rooms or reservations without filtering by `property_id`.
3. **Database Migrations:**
   - Place any new SQL schema changes in `supabase/migrations/` with a chronological timestamp prefix.
   - Run migrations using `node scripts/apply_aiosell_migration.js` or via the `pg` database connection string in `.env.local`.
4. **Channel Manager Invariants:**
   - Never remove the idempotency check in `webhook-handler.ts`—OTAs frequently retry webhooks if response takes >2 seconds.
   - Keep webhook responses fast (HTTP 200) and perform heavy background processing asynchronously.
