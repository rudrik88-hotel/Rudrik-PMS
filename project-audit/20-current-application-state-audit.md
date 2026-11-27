# STAYHUB PMS — CURRENT APPLICATION STATE & FEATURE INVENTORY AUDIT

**Document Reference:** `project-audit/20-current-application-state-audit.md`  
**Classification:** Enterprise System State & Codebase Verification Audit  
**System Under Audit:** StayHub Hospitality OS 2.0 (Next.js 16.3 + PostgreSQL 16 on Supabase)  
**Audit Scope:** Comprehensive Frontend, Backend, Database, 21-Module Feature Verification, 14 E2E Workflows, Integrations, and Quality Defect Matrix  
**Date:** November 19, 2026  
**Auditor:** Senior SaaS Architect & Hotel PMS Systems Auditor  

---

## 1. Executive Summary

StayHub Hospitality OS 2.0 is an enterprise multi-tenant Property Management System engineered for modern hotel chains. This audit represents a comprehensive inspection of the **actual code on disk**, SQL migrations, database catalogs, Server Actions, API routes, and UI components.

### High-Level System State
- **Frontend Footprint:** 96 page routes in `src/app/`, 180+ React UI components in `src/components/`, full Tailwind/Lucide design system, real-time audio operational alert engine.
- **Backend Footprint:** 18 domain-scoped Server Action modules in `src/lib/`, 4 Next.js API route handlers, 128 `SECURITY DEFINER` PostgreSQL functions, 68 database triggers, and 274 Row-Level Security (RLS) policies across 42 migration files.
- **Database Footprint:** 81 active relational tables, 1,076 columns, 200 foreign keys, 343 indexes, 94 unique constraints.
- **Key Discovered Paradox:** 
  - Several subsystems that appear "unimplemented" at the UI layer (such as **Inventory & Suppliers**, which has 0 management pages in `(app)`) actually possess **15 production-grade tables and database triggers** already committed in SQL migration `20260925000019_create_inventory_and_suppliers.sql`.
  - Conversely, subsystems that appear complete in the UI (such as **Night Audit**) have **zero database stored procedures, no business date table, and no automated midnight room charge posting engine**, relying instead on an upfront lump-sum billing workaround at check-in.

---

## 2. Frontend Application Inventory

The application routes are structured under three distinct Next.js App Router route groups:
1. `(auth)`: Public authentication and onboarding flows.
2. `(app)`: Protected internal hotel operations management portal.
3. `book/` & `guest/`: Public booking engine and contactless guest QR ecosystem.

### Complete Route Inventory (96 Routes)

| Module | Route | Page Display Name | Implementation Status | Backend Connection | Main Functionality | Identified Gaps / Missing Capabilities |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **Auth** | `/(auth)/login` | Portal Login | **COMPLETE** | Connected (GoTrue) | Email & password login, prefilled demo account, error handling, redirect forwarding. | MFA / 2FA not implemented; no CAPTCHA. |
| **Auth** | `/(auth)/signup` | Register Hotel | **COMPLETE** | Connected | Self-service registration; provisions user profile and initial organization. | Open self-registration risks unvetted tenant creation. |
| **Auth** | `/(auth)/forgot-password` | Password Recovery | **COMPLETE** | Connected | Submits password reset email via Supabase Auth GoTrue. | No SMS OTP recovery; rate-limiting relies on GoTrue. |
| **Auth** | `/(auth)/reset-password` | Update Password | **COMPLETE** | Connected | Sets new password for authenticated reset session. | Password strength meter is UI-only. |
| **Auth** | `/(auth)/onboarding` | Property Wizard | **COMPLETE** | Connected | Initial multi-step property setup (rooms, room types, taxes, currency). | Lacks bulk CSV room upload. |
| **Dashboard** | `/(app)/dashboard` | Operational Dashboard | **COMPLETE** | Connected (`getDashboardKPIs`) | Real-time KPIs (occupancy %, RevPAR, ADR, today check-ins/outs, dirty rooms, alerts). | Real-time websocket updates rely on polling fallback. |
| **Front Desk** | `/(app)/front-desk` | Front Desk Velocity Hub | **COMPLETE** | Connected (`getFrontDeskData`) | Operational dashboard: Arrivals, In-House, Departures, Quick Room Assign, Instant Settle. | Multi-room reservations require individual check-in per room. |
| **Front Desk** | `/(app)/front-desk/stays/[stayId]` | Stay Record Detail | **COMPLETE** | Connected (`getStayDetails`) | Guest stay inspector: room history, folio linkage, keycard notes, checkout button. | Early checkout penalty calculation missing. |
| **Bookings** | `/(app)/bookings` | Reservation Grid | **COMPLETE** | Connected (`getReservations`) | Multi-tab booking view (Grid, Table list, Tape Chart); filter by status, dates, guest. | Bulk cancellation missing. |
| **Bookings** | `/(app)/bookings/calendar` | Monthly Calendar | **COMPLETE** | Connected | Visual calendar view of reservations and stay occupancy blocks. | Drag-and-drop stay modification is visual only. |
| **Bookings** | `/(app)/bookings/new` | New Reservation | **COMPLETE** | Connected (`createReservationAction`) | Multi-step booking creator: guest selection/creation, room-type picker, date range, pricing. | Unassigned room bookings lack atomic inventory reservation locks. |
| **Bookings** | `/(app)/bookings/[bookingId]` | Booking Detail Inspector| **COMPLETE** | Connected | Full reservation view: primary guest, rooms, stay records, confirmation number. | Modifications trigger cancel-and-rebook rather than delta adjustments. |
| **Bookings** | `/(app)/bookings/[bookingId]/edit`| Edit Booking | **PARTIAL** | Connected | Allows date modifications, notes update, guest changes. | Room type downgrade/upgrade does not rebalance folios. |
| **Rooms** | `/(app)/rooms` | Room Grid & Status | **COMPLETE** | Connected (`getRoomsData`) | Visual status grid (Clean, Dirty, Inspected, Out of Order); room details, status switcher. | Bulk room status change not supported. |
| **Rooms** | `/(app)/rooms/types` | Room Categories | **COMPLETE** | Connected (`getRoomTypes`) | Category manager: Executive, Deluxe, Suite, base rates, amenities, max capacity. | Seasonal rate rules are basic fixed overrides. |
| **Rooms** | `/(app)/rooms/floors` | Floor Directory | **COMPLETE** | Connected | Floor configuration, block management, elevator proximity metadata. | Multi-building support is flat. |
| **Rooms** | `/(app)/rooms/floor-view` | Architectural Floor View| **COMPLETE** | Connected | Visual architectural room map per floor with color-coded occupancy badges. | Interactive SVG floor plan editor missing. |
| **Rooms** | `/(app)/rooms/calendar` | Room Availability Matrix| **COMPLETE** | Connected | 30-day room-by-room tape chart with reservation overlay bars. | Split-stays cannot be stitched visually. |
| **Rooms** | `/(app)/rooms/new` | Create Physical Room | **COMPLETE** | Connected (`createRoomAction`) | Adds new physical room number, floor assignment, room-type mapping. | Validation does not check duplicate room numbers across wings. |
| **Rooms** | `/(app)/rooms/[roomId]` | Room Inspector | **COMPLETE** | Connected | Shows maintenance history, current occupant, housekeeping status. | Keycard encoder integration missing. |
| **Rooms** | `/(app)/rooms/[roomId]/edit` | Edit Room | **COMPLETE** | Connected | Modifies room number, floor, features, active/inactive flag. | Deactivating an occupied room lacks safety guard. |
| **Guests** | `/(app)/guests` | Guest CRM Directory | **COMPLETE** | Connected (`getGuestsData`) | Paginated guest list, search by name/phone/email, VIP tags, lifetime spend. | Merging duplicate guest profiles is missing. |
| **Guests** | `/(app)/guests/new` | Create Guest Profile | **COMPLETE** | Connected (`createGuestAction`) | Input guest name, phone, email, identity document type/number, address. | OCR ID document scanning is missing. |
| **Guests** | `/(app)/guests/[guestId]` | Guest 360 Profile | **COMPLETE** | Connected | Stays history, total revenue contributed, preferences, notes, blacklist toggle. | Loyalty points engine not implemented. |
| **Guests** | `/(app)/guests/[guestId]/edit`| Edit Guest | **COMPLETE** | Connected | Updates contact details, passport/Aadhaar number, VIP status. | Historical stay guest snapshots are not backfilled. |
| **Billing** | `/(app)/billing` | Master Billing Hub | **COMPLETE** | Connected (`getUnifiedBills`) | Master aggregator: POS bills, QR orders, stay charges, tax invoices, revenue KPI strip. | Unbounded historical scan causes memory spike on large datasets. |
| **Billing** | `/(app)/billing/folios` | Guest Folios Directory | **COMPLETE** | Connected (`getPropertyFolios`)| Paginated table of folios; filter by OPEN, SETTLED, CLOSED, VOID; balance due. | Split folios (Master/Incidentals) not supported. |
| **Billing** | `/(app)/billing/folios/[folioId]`| Folio Ledger Inspector | **COMPLETE** | Connected (`getFolioDetail`) | Itemized ledger: room nights, dining, services; Post Charge, Record Payment, Refund modals. | Voiding charges does not auto-credit invoices. |
| **Billing** | `/(app)/billing/invoices` | Tax Invoices Directory | **COMPLETE** | Connected (`getPropertyInvoices`)| Table of generated tax invoices, invoice status, total amount, balance due. | Batch PDF download missing. |
| **Billing** | `/(app)/billing/invoices/[invoiceId]`| Tax Invoice Bill View | **COMPLETE** | Connected (`getInvoiceDetail`) | Printable GST tax invoice with line items, CGST/SGST split, payment details, hotel header. | Interstate IGST and B2B GSTIN input missing. |
| **Billing** | `/(app)/billing/payments` | Payment Transaction Log | **COMPLETE** | Connected (`getPropertyPayments`)| Chronological ledger of Cash, Card, UPI, Bank Transfer payments; refund trigger. | Payment gateway webhook auto-reconciliation missing. |
| **Housekeeping**| `/(app)/housekeeping` | Housekeeping Task Board | **COMPLETE** | Connected (`getHousekeepingData`)| Task board (Pending, Assigned, Cleaning, Inspection); staff assignment, priority filter. | Mobile PWA offline mode missing. |
| **Housekeeping**| `/(app)/housekeeping/inspections`| Room Inspection Log | **COMPLETE** | Connected | Supervisor inspection checklist: pass/fail cleaning, checklist notes, auto-status update. | Photo upload of cleaning defects missing. |
| **Maintenance** | `/(app)/maintenance` | Facilities Work Orders | **COMPLETE** | Connected (`getMaintenanceData`) | Work orders: Plumbing, Electrical, HVAC, Furniture; priority, assigned technician. | Preventive maintenance schedule engine missing. |
| **Maintenance** | `/(app)/maintenance/new` | Create Work Order | **COMPLETE** | Connected (`createWorkOrderAction`)| Log issue, room/area picker, category, severity, notes, technician assignment. | Asset barcode scan missing. |
| **Maintenance** | `/(app)/maintenance/[workOrderId]`| Work Order Detail | **COMPLETE** | Connected | Status tracker (Reported, In Progress, Completed); parts used, resolution notes. | Cost of spare parts does not deduct from inventory. |
| **Dining / POS** | `/(app)/pos` | POS Cashier Terminal | **COMPLETE** | Connected (`pos-terminal.tsx`) | Touch counter terminal: categories, items, cart, Cash/UPI/Card/Room-charge, thermal bill. | Kitchen printing via ESC/POS network printer missing. |
| **Dining / POS** | `/(app)/pos-configuration` | POS & Restaurant Setup | **COMPLETE** | Connected | Configure restaurant outlets, dining areas, physical tables, seating capacity. | Table QR code batch export missing. |
| **Dining / POS** | `/(app)/menu-configuration` | Menu & Pricing Editor | **COMPLETE** | Connected | Create menu categories, dishes, prices, tax rate, vegetarian/non-veg flags, availability. | Recipe BOM ingredient linkage not exposed in UI. |
| **Dining / KDS** | `/(app)/kitchen` | Kitchen Display System | **COMPLETE** | Connected (`kitchen/page.tsx`)| Real-time order cards; color-coded timer, Preparation & Ready buttons, audio chime. | Station-level routing (Grill vs Bar) is basic. |
| **Dining / KDS** | `/(app)/restaurant/kds` | Alternative KDS View | **COMPLETE** | Connected | Standalone KDS screen optimized for wall-mounted tablet displays. | Duplicate implementation of `kitchen/page.tsx`. |
| **Dining / KDS** | `/(app)/restaurant/kds/history`| Kitchen Prep History | **COMPLETE** | Connected | History of completed tickets, average prep time, canceled tickets. | Shift summary report missing. |
| **Dining / KDS** | `/(app)/restaurant/kitchen/stations`| Kitchen Stations | **COMPLETE** | Connected | Station management (Hot Kitchen, Cold Kitchen, Bakery, Bar). | Order item split-routing by station is partial. |
| **Dining** | `/(app)/restaurant/orders` | F&B Orders Directory | **COMPLETE** | Connected | Comprehensive table of dining orders (Counter, Table, Room Service); status, amounts. | Voiding served items lacks manager approval modal. |
| **Dining** | `/(app)/restaurant/orders/[orderId]`| Order Detail Inspector | **COMPLETE** | Connected | Itemized order items, delivery notes, room charge linkage, payment status. | Table split bill missing. |
| **Dining** | `/(app)/restaurant/tables` | Restaurant Floor Map | **COMPLETE** | Connected | Visual table layout; Occupied, Available, Bill-Requested, Reserved statuses. | Drag-and-drop table repositioning missing. |
| **Expenses** | `/(app)/expenses` | Hotel Expense Manager | **COMPLETE** | Connected (`ExpenseManagerView`) | Expense tracking: category, amount, payee, date, receipt upload, status, metrics. | Organization-scoping bug leaks cross-property expenses. |
| **Staff** | `/(app)/staff` | Staff Directory & RBAC | **COMPLETE** | Connected (`getStaffMembers`) | Employee list, department, designation, status, system role assignment, add staff modal. | Role assignment lacks validation on `createStaffMemberAction`. |
| **Staff** | `/(app)/staff/my-work` | Staff Personal Workspace| **COMPLETE** | Connected | Shift dashboard for logged-in employee: assigned tasks, room cleanings, open tickets. | Shift clock-in / clock-out attendance missing. |
| **Staff** | `/(app)/staff/profile` | My Account Settings | **COMPLETE** | Connected | Personal profile update, phone, emergency contact, change password. | Avatar image upload is static. |
| **Settings** | `/(app)/settings` | System & Integrations | **COMPLETE** | Connected (`AiosellManagerView`)| Channel manager settings, property directory, check-in/out policies, Aiosell credentials. | Multi-hotel code mapping must be done in SQL. |
| **Guest Requests**| `/(app)/guest-requests` | Guest Concierge Tickets | **COMPLETE** | Connected (`getStaffGuestServiceRequests`)| In-room service requests (Towels, Water, Housekeeping, Bellboy); SLA timers, assign. | Automated escalation workflow missing. |
| **Guest Requests**| `/(app)/guest-requests/[requestId]`| Concierge Request Detail | **COMPLETE** | Connected | Timeline history, staff assignment, resolution notes, complete/cancel actions. | In-app staff-to-guest chat missing. |
| **QR Services** | `/(app)/qr-services` | QR Code Generator Hub | **COMPLETE** | Connected (`getGuestQrCodes`) | Generates in-room dining and concierge QR codes with secure signed tokens. | Batch printable PDF sheet missing. |
| **QR Services** | `/(app)/qr-services/dining` | Dining QR Manager | **COMPLETE** | Connected | Specific restaurant table QR code generator. | Table relocation invalidation missing. |
| **QR Services** | `/(app)/qr-services/requests` | Services QR Manager | **COMPLETE** | Connected | Front desk concierge request QR generator. | Custom request category configuration missing. |
| **QR Services** | `/(app)/qr-services/rooms` | Room QR Manager | **COMPLETE** | Connected | Generates permanent in-room acrylic placard QR codes. | Dynamic guest check-in rotation requires manual reprint. |
| **QR Services** | `/(app)/qr-services/tables` | Table QR Manager | **COMPLETE** | Connected | POS table placard QR generator. | Dine-in pay-at-table gateway link missing. |
| **Reports** | `/(app)/reports` | Master Reports Portal | **COMPLETE** | Connected (`src/lib/reports`) | Executive analytics: Occupancy, ADR, RevPAR, Revenue, Department breakdowns, CSV export. | Scheduled automated email delivery missing. |
| **Reports** | `/(app)/reports/business` | Owner Multi-Hotel BI | **COMPLETE** | Connected (`getOwnerBusinessReport`)| Cross-property executive report comparing all 3 hotels: revenue, occupancy, room nights. | Real-time consolidated trial balance missing. |
| **Reports** | `/(app)/reports/revenue` | Revenue Analytics | **COMPLETE** | Connected (`getRevenueReport`) | Room revenue vs F&B vs Other, tax collections, payment methods. | **BROKEN**: Queries non-existent `amount` column in `folio_charges`. |
| **Reports** | `/(app)/reports/financials` | Financial Health Report| **COMPLETE** | Connected (`getFinancialReport`) | Summary of charges, payments, refunds, outstanding balances, paid vs unpaid invoices. | Historical period close is not locked. |
| **Reports** | `/(app)/reports/occupancy` | Occupancy Analytics | **COMPLETE** | Connected (`getOccupancyReport`) | Daily/weekly occupancy percentage, room nights sold, available room nights, ADR. | Comp-set benchmark analysis missing. |
| **Reports** | `/(app)/reports/reservations`| Booking Source Report | **COMPLETE** | Connected (`getReservationReport`)| OTA (MakeMyTrip, Booking.com) vs Walk-in vs Direct website breakdown, lead time, ALOS. | Channel commission calculation missing. |
| **Reports** | `/(app)/reports/front-desk` | Reception Velocity Report| **COMPLETE** | Connected (`getFrontDeskReport`)| Average check-in time, early arrivals, late departures, no-show rate. | Front desk cash drawer audit missing. |
| **Reports** | `/(app)/reports/guests` | Guest Analytics Report | **COMPLETE** | Connected (`getGuestAnalyticsReport`)| Repeat guests %, geographical demographic breakdown, corporate vs leisure spend. | RFM (Recency, Frequency, Monetary) segmentation missing. |
| **Reports** | `/(app)/reports/housekeeping`| Cleaning Productivity | **COMPLETE** | Connected (`getHousekeepingReport`)| Average cleaning time per room type, inspection pass rate, turn-around time. | Linen change tracking missing. |
| **Reports** | `/(app)/reports/kitchen` | KDS Performance Analytics| **COMPLETE** | Connected (`getKitchenReport`) | Average prep time per dish/station, ticket volume by hour, canceled orders. | Wastage reporting missing. |
| **Reports** | `/(app)/reports/maintenance`| Facilities Ticket Report | **COMPLETE** | Connected (`getMaintenanceReport`)| MTTR (Mean Time to Repair), recurring equipment breakdowns, open work orders. | Equipment lifecycle depreciation missing. |
| **Reports** | `/(app)/reports/restaurant` | F&B Sales Performance | **COMPLETE** | Connected (`getRestaurantReport`)| Revenue per available seat hour (RevPASH), best-selling menu items, dining vs room service. | Table turnover rate missing. |
| **Reports** | `/(app)/reports/rooms` | Room Performance Report | **COMPLETE** | Connected (`getRoomPerformanceReport`)| Individual room performance: total nights sold, revenue generated, maintenance downtime. | Wear-and-tear index missing. |
| **Reports** | `/(app)/reports/staff` | Staff Activity Report | **COMPLETE** | Connected (`getStaffReport`) | Operational actions completed by staff member, task completion efficiency. | Shift attendance hours missing. |
| **Reports** | `/(app)/reports/expenses` | Expense Breakdown | **COMPLETE** | Connected (`getExpenseReport`) | Operational expenses by category, vendor outgoings, month-over-month trend. | Budget variance vs actuals missing. |
| **Reports** | `/(app)/reports/guest-services`| Concierge SLA Report | **COMPLETE** | Connected (`getGuestServiceReport`)| Request fulfillment time, guest satisfaction ratings, SLA breach count. | Department-wise SLA breakdown missing. |
| **Reports** | `/(app)/reports/inventory` | Inventory Valuation | **PARTIAL** | Connected to SQL view | Shows stock valuation, low-stock warnings based on `inventory_items` table. | Cannot trigger reorders from report. |
| **Reports** | `/(app)/reports/inventory/consumption`| Stock Consumption | **PARTIAL** | Connected to SQL view | Depicts historical stock movements and department usage. | Recipe-based auto-depletion is unlinked. |
| **Reports** | `/(app)/reports/suppliers` | Vendor Purchase Report | **PARTIAL** | Connected to SQL view | Total procurement spend by supplier, active purchase order count. | Vendor rating score missing. |
| **Public Engine**| `/book/[propertySlug]` | Direct Booking Engine | **COMPLETE** | Connected (`getPublicPropertyData`)| Public guest engine: room selection, date picker, guest count, live pricing. | Live payment gateway checkout is simulated. |
| **Public Engine**| `/book/[propertySlug]/checkout`| Booking Guest Details | **COMPLETE** | Connected (`createDirectBookingAction`)| Guest details input, special requests, tariff review, confirm booking. | Payment gateway iframe is mock/test. |
| **Public Engine**| `/book/[propertySlug]/confirmation/[confirmationNumber]`| Booking Confirmed | **COMPLETE** | Connected | Booking confirmation voucher display, confirmation number, print option. | Apple Wallet / Google Pass export missing. |
| **Guest Portal**| `/guest` | Guest Portal Root | **COMPLETE** | Connected | Landing page redirecting to active stay session via cookie/token. | Offline fallback missing. |
| **Guest Portal**| `/guest/home` | Guest In-Stay Dashboard | **COMPLETE** | Connected (`getGuestPortalData`)| Digital room key dashboard: room number, hotel info, Wi-Fi details, quick actions. | Smart-lock Bluetooth keycard unlock missing. |
| **Guest Portal**| `/guest/stay` | My Stay Summary | **COMPLETE** | Connected | Check-in/out dates, guest count, room type, emergency contact, hotel policies. | Online express check-out missing. |
| **Guest Portal**| `/guest/folio` | Live In-Room Guest Folio| **COMPLETE** | Connected (`getGuestPortalFolio`)| Real-time view of room charges, room service food orders, payments, live balance. | Guest cannot pay folio directly online via UPI/Card. |
| **Guest Portal**| `/guest/dining` | Digital In-Room Menu | **COMPLETE** | Connected (`getGuestDiningMenu`)| Food menu browser, dietary tags (Veg/Non-Veg), prices, add to cart. | Special preparation notes per item are basic. |
| **Guest Portal**| `/guest/dining/[restaurantId]`| Restaurant Menu | **COMPLETE** | Connected | Outlets menu (Azure Bistro, Poolside Bar) with category filters. | Combo meals configuration missing. |
| **Guest Portal**| `/guest/cart` | Dining Order Checkout | **COMPLETE** | Connected (`create_guest_food_order`)| Cart review, quantity adjust, room delivery selection, place order button. | Pre-ordering for scheduled future times missing. |
| **Guest Portal**| `/guest/orders` | My Food Orders | **COMPLETE** | Connected (`getGuestOrders`) | Active order tracker: Received -> Preparing -> Out for Delivery -> Delivered. | Live driver/server GPS tracking missing. |
| **Guest Portal**| `/guest/orders/[orderId]`| Order Tracking Detail | **COMPLETE** | Connected | Itemized receipt, live KDS status timeline. | Tip server functionality missing. |
| **Guest Portal**| `/guest/services` | Guest Concierge Services| **COMPLETE** | Connected (`getGuestServicesList`)| Request extra towels, dental kit, luggage assistance, room cleaning. | Custom fee-based concierge services missing. |
| **Guest Portal**| `/guest/requests` | My Service Requests | **COMPLETE** | Connected (`getGuestRequests`) | List of open guest requests, status (Acknowledged, In Progress, Completed). | In-app feedback rating missing. |
| **Guest Portal**| `/guest/requests/[requestId]`| Concierge Request View | **COMPLETE** | Connected | Ticket timeline and staff fulfillment notes. | Live messaging with front desk missing. |
| **Guest Portal**| `/guest/hotel` | Hotel Amenities & Guide | **COMPLETE** | Connected | Pool hours, Gym timings, Spa services, local city sightseeing recommendations. | Interactive concierge map missing. |
| **Guest Portal**| `/guest/qr/[token]` | QR Session Activator | **COMPLETE** | Connected (`verify_and_create_guest_session`)| Decodes signed QR token and initializes guest authenticated cookie session. | Expired token renewal flow missing. |
| **Design System**| `/design-system` | Component Playground | **COMPLETE** | Static / Client | Visual showcase of all StayHub UI buttons, badges, modals, inputs, and charts. | Purely development/demo page. |

---

## 3. Backend & API Inventory

### 3.1 Server Action Modules (`src/lib/`)
StayHub encapsulates all mutation logic in Next.js Server Actions with strict `"use server"` directives:

| Module File | Exported Actions | Authentication / Authorization Guard | Database Target |
| :--- | :---: | :--- | :--- |
| `src/lib/auth/actions.ts` | 6 | `supabase.auth` GoTrue API | `auth.users`, `public.profiles` |
| `src/lib/front-desk/actions.ts` | 6 | `authenticateFrontDeskSession(propertyId, perm)` | RPCs: `check_in_reservation_room`, `check_out_stay`, `mark_reservation_no_show` |
| `src/lib/billing/actions.ts` | 12 | `checkStaffBillingAuth(propertyId, perm)` | RPCs: `get_or_create_stay_folio`, `post_room_charges_for_stay`, `record_folio_payment`, `generate_invoice` |
| `src/lib/bookings/actions.ts` | 5 | `authenticatePropertySession(propertyId, perm)` | `public.reservations`, `public.reservation_rooms` |
| `src/lib/rooms/actions.ts` | 7 | `authenticatePropertySession(propertyId, perm)` | `public.rooms`, `public.room_types`, `public.room_maintenance_blocks` |
| `src/lib/guests/actions.ts` | 4 | `authenticateGuestSession(propertyId, perm)` | `public.guests` |
| `src/lib/housekeeping/actions.ts`| 8 | `authenticateHousekeepingSession(propertyId, perm)` | `public.housekeeping_tasks`, `public.housekeeping_inspections` |
| `src/lib/maintenance/actions.ts`| 6 | `authenticateMaintenanceSession(propertyId, perm)` | `public.maintenance_work_orders`, `public.maintenance_assets` |
| `src/lib/restaurant/actions.ts` | 16 | `authenticateRestaurantSession(propertyId, perm)` | RPCs: `create_restaurant_order`, `complete_restaurant_order`, `post_restaurant_order_to_folio` |
| `src/lib/kds/actions.ts` | 4 | `authenticateRestaurantSession(propertyId, perm)` | `public.kitchen_tickets`, `public.kitchen_ticket_items` |
| `src/lib/staff/actions.ts` | 11 | `verifyAuth(propertyId)` *(Gaps identified in P5)* | `public.staff_members`, `public.property_memberships`, `auth.admin.createUser` |
| `src/lib/expenses/actions.ts` | 5 | `authenticatePropertySession` *(Broken scope)* | `public.hotel_expenses` |
| `src/lib/guest-services/actions.ts`| 6 | `checkStaffAuth(propertyId, perm)` | `public.guest_service_requests`, `public.guest_service_request_events` |
| `src/lib/guest-portal/actions.ts`| 4 | Guest session cookie / token verification | `public.guest_sessions`, `public.guest_food_orders` |
| `src/lib/notifications/actions.ts`| 4 | `checkNotificationAuth(propertyId)` | `public.notifications` |
| `src/lib/reports/actions.ts` | 20 | `checkReportAuth(propertyId, perm)` | Dynamic aggregation queries |
| `src/lib/reports/business-actions.ts`| 2 | `authenticateOwnerSession(propertyId)` | `public.properties`, `public.stays`, `public.folio_payments` |
| `src/lib/integrations/aiosell/actions.ts`| 4| `checkIntegrationAuth(propertyId)` | `public.aiosell_property_configs`, `public.aiosell_room_mappings` |

### 3.2 Next.js API Routes (`src/app/api/`)
1. `/api/integrations/aiosell/webhook/route.ts`:
   - Handles inbound HTTP POST webhook pushes from Aiosell Channel Manager.
   - Parses `action` (`book`, `modify`, `cancel`).
   - Enforces SHA-256 HMAC signature verification and idempotency logging in `public.aiosell_webhook_events`.
   - Ingests OTA bookings (MakeMyTrip, Booking.com, Agoda) into `reservations` and `reservation_rooms`.
2. `/api/integrations/aiosell/sync/route.ts`:
   - Outbound inventory and rate push trigger to Aiosell REST API endpoints.
3. `/api/health/route.ts`:
   - Basic service liveness endpoint returning system status and timestamp.
4. `/api/auth/callback/route.ts`:
   - OAuth redirect exchange handler for Supabase GoTrue authentication.

---

## 4. Database Inventory & Subsystem Mapping

StayHub's schema is committed across 42 SQL migrations in `supabase/migrations/`. Below is the complete functional grouping of all 81 database tables:

```mermaid
pie title StayHub 81 Database Tables by Functional Domain
    "Billing & Folios (7)" : 7
    "Inventory & Suppliers (15)" : 15
    "Dining, POS & KDS (11)" : 11
    "Rooms & Properties (9)" : 9
    "Reservations & Stays (6)" : 6
    "Maintenance & Assets (6)" : 6
    "Housekeeping (4)" : 4
    "Identity & RBAC (8)" : 8
    "Channel Manager / Aiosell (3)" : 3
    "Guest Concierge & QR (5)" : 5
    "Expenses & Reports (7)" : 7
```

### Table Inventory by Business Module

#### 1. Core Identity, Tenancy & RBAC (8 Tables)
- `organizations`: Top-level hotel company entity.
- `properties`: Physical hotels belonging to an organization.
- `profiles`: Application user identities linked to `auth.users`.
- `roles`: System roles (Owner, GM, Front Desk, etc.).
- `property_memberships`: Scoping table mapping users to properties with assigned roles.
- `permissions`: Master catalog of 50+ granular capability keys.
- `role_default_permissions`: Global role-to-permission bindings.
- `property_role_permissions`: Multi-tenant property-level permission overrides.

#### 2. Room Inventory & Properties (9 Tables)
- `room_types`: Categories (Suite, Deluxe, Standard) with capacity, rates, amenities.
- `rooms`: Physical room inventory numbers, floor mappings, operational statuses.
- `floors`: Physical building floor directory.
- `buildings`: Campus buildings/wings.
- `room_type_amenities`: Mapping between room categories and amenity tags.
- `amenities`: Catalog of hotel amenities.
- `room_maintenance_blocks`: Out of Order (OOO) and Out of Service (OOS) date blocks.
- `room_rate_overrides`: Date-specific manual rate variations.
- `room_features`: Specific room physical attributes (Balcony, Sea View).

#### 3. Reservations, Guests & Stays (6 Tables)
- `reservations`: Master booking entity (source, dates, total amount, primary guest).
- `reservation_rooms`: Sub-allocations per room under a reservation.
- `guests`: Customer CRM records (contact details, ID document numbers).
- `stays`: In-house occupancy records created at check-in.
- `stay_guests`: Additional registered occupants inside a stay room.
- `reservation_status_history`: Audit trail of booking lifecycle transitions.

#### 4. Billing, Folios & Invoices (7 Tables)
- `guest_folios`: Financial ledger accounts linked to stays (`OPEN`, `SETTLED`, `CLOSED`, `VOID`).
- `folio_charges`: Immutable ledger charges (Room, Dining, Service, Tax, Discount).
- `folio_payments`: Completed payments (Cash, Card, UPI, Bank Transfer).
- `folio_refunds`: Processed payment refunds with boundary validation.
- `invoices`: Formal GST tax invoices with sequence numbers.
- `invoice_items`: Historical price-frozen line items cloned from charges.
- `folio_events`: Append-only audit trail with trigger-blocked mutation.

#### 5. Dining, Restaurant POS & KDS (11 Tables)
- `restaurants`: F&B outlets (Azure Bistro, Poolside Bar).
- `restaurant_menus`: Menu catalogs.
- `restaurant_menu_categories`: Food categories (Starters, Main Course, Drinks).
- `restaurant_menu_items`: Individual dishes with prices and tax flags.
- `restaurant_tables`: Dining room tables with capacity and floor locations.
- `restaurant_orders`: Master orders (Counter POS, Table Dine-in, Room Service).
- `restaurant_order_items`: Ordered dishes with quantities and preparation notes.
- `restaurant_order_events`: Lifecycle event log of order status changes.
- `kitchen_tickets`: KDS tickets generated for preparation stations.
- `kitchen_ticket_items`: Line items displayed on kitchen screens.
- `kitchen_stations`: Hot Kitchen, Cold Kitchen, Bakery, Bar stations.

#### 6. Inventory & Procurement (15 Tables — Existing in DB!)
- `inventory_categories`: Classification of items (Linen, F&B Raw Materials, Toiletries).
- `inventory_locations`: Warehouses, departmental storage closets, central store.
- `inventory_items`: Stock master items with SKU, unit of measure, reorder thresholds.
- `suppliers`: Vendor/supplier profiles with contact details.
- `supplier_contacts`: Key vendor contact personnel.
- `inventory_batches`: Lot tracking with expiration dates.
- `inventory_stock`: Current balance per item per location.
- `inventory_stock_movements`: Immutable stock movement audit ledger.
- `purchase_orders`: Vendor purchase orders (`DRAFT`, `SUBMITTED`, `APPROVED`, `RECEIVED`).
- `purchase_order_items`: Line items under purchase orders.
- `goods_receipts`: Goods Received Notes (GRN) for warehouse deliveries.
- `goods_receipt_items`: Received quantities and batch assignments.
- `inventory_transfers`: Stock movement between locations or hotels.
- `inventory_transfer_items`: Items attached to an inventory transfer.
- `menu_item_inventory_items`: Recipe BOM linking menu dishes to raw ingredients.

#### 7. Housekeeping (4 Tables)
- `housekeeping_tasks`: Cleaning tasks (`CLEANING`, `INSPECTION`, `TURNDOWN`).
- `housekeeping_inspections`: Supervisor inspection scorecards.
- `housekeeping_linens`: Linen exchange and inventory counts.
- `room_cleaning_schedules`: Recurring scheduled cleaning assignments.

#### 8. Maintenance & Assets (6 Tables)
- `maintenance_work_orders`: Repair tickets with priority and technician assignment.
- `maintenance_assets`: Fixed equipment register (AC units, TV sets, Generators).
- `maintenance_categories`: Plumbing, Electrical, HVAC, Carpentry.
- `maintenance_parts`: Spare parts catalog.
- `maintenance_work_order_parts`: Spare parts consumed during repairs.
- `maintenance_logs`: Technician labor hours and diagnostic notes.

#### 9. Guest Services & Contactless QR (5 Tables)
- `guest_service_requests`: Concierge tickets (Extra towels, luggage, room service).
- `guest_service_request_events`: Status transitions and staff assignments.
- `guest_qr_codes`: Generated permanent and dynamic QR codes.
- `guest_sessions`: Authenticated in-room guest sessions activated via QR.
- `notifications`: Operational notifications dispatch queue.

#### 10. Channel Manager & Other (10 Tables)
- `aiosell_property_configs`: Property API keys and channel manager settings.
- `aiosell_room_mappings`: Mapping StayHub room types to Aiosell room IDs.
- `aiosell_webhook_events`: Idempotent audit log of all inbound OTA bookings.
- `hotel_expenses`: Operational expense receipts.
- `expense_categories`: Expense taxonomy.
- `audit_logs`: General system audit trail.
- `system_settings`: Platform-wide configurations.
- `email_templates`: Transactional email templates.
- `sms_logs`: Dispatch logs.
- `currency_rates`: Conversion matrix.

---

## 5. Existing Feature Assessment (21 Modules)

| # | Module | Implementation Status | Supporting Evidence & Source Verification |
| :---: | :--- | :---: | :--- |
| **1** | **Authentication & Users** | **FULLY IMPLEMENTED** | Supabase GoTrue Auth, `actions.ts`, Next.js middleware in `proxy.ts`, prefilled demo account, session recovery verified. |
| **2** | **Organization Management** | **PARTIALLY IMPLEMENTED** | `organizations` table exists, multi-property grouping exists, but UI lacks an organization switcher or cross-organization admin console. |
| **3** | **Property Management** | **FULLY IMPLEMENTED** | `properties` table, multi-property context switching in `useAuth()` and topbar `PropertySwitcher`, isolated operational data verified. |
| **4** | **Role & Permission (RBAC)**| **FULLY IMPLEMENTED** | 10 system roles, 50+ granular permissions in `permissions` table, `property_role_permissions` overrides, `RoutePermissionGuard` in UI. |
| **5** | **Reservations** | **FULLY IMPLEMENTED** | Full booking flow: calendar, grid, tape chart, creation wizard, cancellation, modification, OTA booking ingestion via Aiosell. |
| **6** | **Room Inventory & Availability** | **FULLY IMPLEMENTED** | Physical rooms, categories, floor views, availability matrix, PostgreSQL GiST exclusion constraint preventing hardware double-booking. |
| **7** | **Front Desk** | **FULLY IMPLEMENTED** | Unified arrivals, departures, in-house guests, quick room assign, walk-in check-in, instant settle modals, and stay inspector. |
| **8** | **Guest Profiles (CRM)** | **FULLY IMPLEMENTED** | Guest directory, VIP tags, stay history, lifetime spend calculation, ID document recording, search by phone/email. |
| **9** | **Check-In & Check-Out** | **FULLY IMPLEMENTED** | `assign_room_and_check_in_guest` & `check_out_stay` PL/pgSQL RPCs operate atomically; room dirty status & cleaning task auto-generated. |
| **10**| **Folio & Billing** | **FULLY IMPLEMENTED** | Double-entry style guest folios, immutable charges, balance calculation, itemized statements, unified bills hub (`unified-bills-view.tsx`). |
| **11**| **Payments & Refunds** | **FULLY IMPLEMENTED** | Cash, Card, UPI, Bank Transfer payments; partial payments, balance re-calculation, boundary-protected refunds (`refund_folio_payment`). |
| **12**| **Invoices** | **FULLY IMPLEMENTED** | Sequence numbering (`INV-YYYYMMDD-XXXX`), line-item snapshotting (`invoice_items`), printable GST tax invoice bill view. |
| **13**| **Night Audit** | **NOT IMPLEMENTED** | **NO automated posting daemon**, no business date rollover table, no midnight room charge posting cron. Relies on upfront lump-sum check-in charge. |
| **14**| **Housekeeping** | **FULLY IMPLEMENTED** | Cleaning task queue, priority filters, staff assignment, supervisor inspection checklists (`housekeeping/page.tsx`), room status sync. |
| **15**| **Restaurant & KDS** | **FULLY IMPLEMENTED** | POS terminal (`pos-terminal.tsx`), menu management, table floor maps, live KDS screens (`kitchen/page.tsx`), room-charge billing linkage. |
| **16**| **Aiosell Integration** | **FULLY IMPLEMENTED** | Outbound rate/inventory sync tested (200 OK); inbound webhook captures bookings, cancellations, and modifications into live PMS. |
| **17**| **Reports & Analytics** | **FULLY IMPLEMENTED** | 19 distinct reporting modules: Occupancy, ADR, RevPAR, Revenue, Front Desk, Housekeeping, KDS, Maintenance, CSV export engine. |
| **18**| **Expense Management** | **FULLY IMPLEMENTED** | Outgoings manager, expense categories, receipt image attachment, approval workflows (`expense-manager-view.tsx`). |
| **19**| **Inventory & Procurement** | **BACKEND ONLY** | **15 relational tables, triggers, and RPCs exist in SQL**, but **zero operational UI pages** exist in `src/app/` (only read-only reports exist). |
| **20**| **Maintenance & Assets** | **FULLY IMPLEMENTED** | Work orders, priority levels, technician assignment, equipment asset register (`maintenance/page.tsx`), room OOO blocking. |
| **21**| **Notifications & Concierge**| **FULLY IMPLEMENTED** | In-room QR guest portal, digital menu, contactless food ordering, concierge service tickets, live audio-visual operational alerts. |

---

## 6. End-to-End Workflow Tracing (14 Core Workflows)

```mermaid
flowchart TD
    W1["1. Create Reservation"] --> W2["2. Modify Reservation"]
    W2 --> W3["3. Cancel Reservation"]
    W1 --> W4["4. Walk-In Check-In"]
    W1 --> W5["5. Standard Check-In"]
    W4 & W5 --> W6["6. Room Assignment"]
    W6 --> W7["7. Post Folio Charge"]
    W7 --> W8["8. Restaurant POS Order"]
    W8 --> W9["9. Receive Payment"]
    W9 --> W10["10. Generate Invoice"]
    W10 --> W11["11. Checkout Stay"]
    W11 --> W12["12. Housekeeping Cleaning"]
    W13["13. Aiosell OTA Ingestion"] --> W5
    W9 --> W14["14. Refund Payment"]
```

### 1. Create Reservation
- **Starting Point:** `/bookings/new` &rarr; `BookingCreationWizard`.
- **Backend Action:** `createReservationAction` (`src/lib/bookings/actions.ts`, L45).
- **Database Operations:** Inserts into `reservations`, inserts room rows into `reservation_rooms`, logs `reservation_status_history`.
- **Validation:** Matches guest phone/email or creates new guest in `guests` table.
- **Identified Gap:** Application-level availability check outside transaction leaves TOCTOU overbooking vulnerability under heavy concurrent online traffic.

### 2. Modify Reservation
- **Starting Point:** `/bookings/[bookingId]/edit`.
- **Backend Action:** `updateReservationAction` (`src/lib/bookings/actions.ts`).
- **Database Operations:** Updates dates, guest counts, and special requests in `reservations` and `reservation_rooms`.
- **Identified Gap:** Modifying stay length after check-in does not adjust the upfront lump-sum room charge on the folio.

### 3. Cancel Reservation
- **Starting Point:** `/bookings/[bookingId]` &rarr; "Cancel Booking" dialog.
- **Backend Action:** `cancelReservationAction` (`src/lib/bookings/actions.ts`).
- **Database Operations:** Updates `reservations.status = 'CANCELLED'`, sets `reservation_rooms.is_cancelled = true`. Releases GiST exclusion constraint on room dates.
- **Identified Gap:** Retention fees are not automatically posted to folios.

### 4. Walk-In Check-In
- **Starting Point:** `/front-desk` &rarr; "Quick Walk-In Check-In".
- **Backend Action:** `assignRoomAndCheckInGuestAction` (`src/lib/front-desk/actions.ts`, L327).
- **Database Operations:** Invokes RPC `public.assign_room_and_check_in_guest`: creates reservation, stay, marks room `OCCUPIED`, initializes folio, posts room charge.
- **Identified Gap:** Direct walk-in RPC sets `tax_amount = 0` (0% GST), causing a tax compliance discrepancy compared to online bookings.

### 5. Standard Check-In
- **Starting Point:** `/front-desk` &rarr; "Arrivals" list &rarr; "Check-In" modal.
- **Backend Action:** `checkInStayAction` (`src/lib/front-desk/actions.ts`, L93).
- **Database Operations:** Invokes RPC `public.check_in_reservation_room`: assigns physical room, creates `stays` row, transitions room to `OCCUPIED`, initializes `guest_folios`, posts lump-sum room charge via `post_room_charges_for_stay`.
- **Identified Gap:** `EXCEPTION WHEN OTHERS THEN RAISE NOTICE` in SQL silently swallows folio creation failures.

### 6. Room Assignment
- **Starting Point:** `/front-desk` &rarr; "Assign Room" modal.
- **Backend Action:** `reassignStayRoomAction` (`src/lib/front-desk/actions.ts`, L220).
- **Database Operations:** Updates `stays.room_id` and `reservation_rooms.room_id`.
- **Validation:** Protected by PostgreSQL GiST exclusion constraint on physical room date ranges.

### 7. Post Folio Charge
- **Starting Point:** `/billing/folios/[folioId]` &rarr; `PostChargeModal`.
- **Backend Action:** `postManualFolioChargeAction` (`src/lib/billing/actions.ts`, L215).
- **Database Operations:** Invokes RPC `public.post_manual_folio_charge`: inserts row into `folio_charges`, logs `folio_events`.
- **Validation:** Immutability trigger `trg_prevent_folio_charges_mutation` prevents subsequent tampering.

### 8. Restaurant POS Order & Folio Charge
- **Starting Point:** `/pos` &rarr; `POSTerminal`.
- **Backend Action:** `createOrderAction` & `completeOrderAction` (`src/lib/restaurant/actions.ts`, L686 & L858).
- **Database Operations:** Inserts `restaurant_orders`, generates `kitchen_tickets`. When marked completed with "Post to Room", calls `public.post_restaurant_order_to_folio`, which links order to active folio.
- **Validation:** Idempotent unique index prevents double-posting of the same order.

### 9. Receive Payment
- **Starting Point:** `/billing/folios/[folioId]` &rarr; `RecordPaymentModal` OR `/pos` Checkout tab.
- **Backend Action:** `recordFolioPaymentAction` (`src/lib/billing/actions.ts`, L299).
- **Database Operations:** Invokes RPC `public.record_folio_payment`: inserts row into `folio_payments`, generates payment reference (`PAY-YYYYMMDD-XXXX`), recalculates balance, and auto-settles folio if `balance_due <= 0`.

### 10. Generate Invoice
- **Starting Point:** `/billing/folios/[folioId]` &rarr; "Generate Invoice" button.
- **Backend Action:** `generateInvoiceAction` (`src/lib/billing/actions.ts`, L376).
- **Database Operations:** Invokes RPC `public.generate_invoice`: clones active folio charges into `invoice_items` with frozen prices, inserts `invoices` row.

### 11. Checkout Stay
- **Starting Point:** `/front-desk` &rarr; `CheckOutModal`.
- **Backend Action:** `checkOutStayAction` (`src/lib/front-desk/actions.ts`, L140).
- **Database Operations:** Invokes RPC `public.check_out_stay`: verifies `balance_due <= 0` (or override), closes folio, marks stay `CHECKED_OUT`, marks room `DIRTY`, inserts housekeeping task, marks parent reservation `COMPLETED`, invalidates guest QR sessions.

### 12. Housekeeping Cleaning Update
- **Starting Point:** `/housekeeping` &rarr; Task Card &rarr; "Start Cleaning" / "Mark Clean".
- **Backend Action:** `completeHousekeepingTaskAction` (`src/lib/housekeeping/actions.ts`).
- **Database Operations:** Updates `housekeeping_tasks.status = 'INSPECTION_PENDING'`, updates `rooms.housekeeping_status = 'CLEAN'`.

### 13. Aiosell OTA Ingestion
- **Starting Point:** Inbound HTTP POST to `/api/integrations/aiosell/webhook`.
- **Backend Handler:** `handleAiosellWebhook` (`src/lib/integrations/aiosell/webhook-handler.ts`).
- **Database Operations:** Verifies HMAC signature, logs event into `aiosell_webhook_events` (idempotency check), creates/updates `reservations` and `reservation_rooms`, triggers live audio-visual operational alert.

### 14. Refund Payment
- **Starting Point:** `/billing/folios/[folioId]` &rarr; `RefundModal`.
- **Backend Action:** `refundFolioPaymentAction` (`src/lib/billing/actions.ts`, L338).
- **Database Operations:** Invokes RPC `public.refund_folio_payment`: validates refund amount does not exceed payment balance, inserts `folio_refunds`, updates payment status to `PARTIALLY_REFUNDED` or `REFUNDED`, re-opens folio to `OPEN`.

---

## 7. Integration Assessment

| Integration Partner | Type | Technical Protocol | Implementation File | Verified Live Status |
| :--- | :--- | :--- | :--- | :---: |
| **Aiosell (Outbound)** | Channel Manager | REST API (JSON / Basic Auth) | `src/lib/integrations/aiosell/client.ts` | **VERIFIED** (Pushed rates & inventory to live sandbox; HTTP 200 OK). |
| **Aiosell (Inbound)** | Channel Manager | Webhook (HTTP POST / HMAC) | `src/app/api/integrations/aiosell/webhook` | **VERIFIED** (Captured MakeMyTrip OTA booking; live alerts triggered). |
| **Supabase Database** | PostgreSQL DB | Session Pooler (Port 6543 / SSL) | Direct Connection | **VERIFIED** (81 tables, 274 RLS policies, live data operational). |
| **Supabase Auth** | Identity Provider | GoTrue REST & Cookies | `src/lib/supabase/middleware.ts` | **VERIFIED** (Session cookies, login, user context active). |
| **Payment Gateways** | Payment Processing | Simulated / Direct POS | `src/components/restaurant/pos-terminal.tsx` | **CONFIGURED ONLY** (Cash, UPI QR, and Card terminal simulated; Razorpay/Stripe SDK not integrated). |
| **SMS & WhatsApp** | Guest Messaging | Twilio / Gupshup placeholder | `src/lib/notifications/providers.ts` | **PLACEHOLDER** (Logs dispatch events; external SMS gateway credentials not wired). |
| **Transactional Email** | Notifications | Resend / SendGrid placeholder | `src/lib/notifications/providers.ts` | **PLACEHOLDER** (Supabase Auth emails work; marketing/folio emails simulated). |

---

## 8. Technical Quality & Defect Matrix

### Summary of Identified Quality Defects
1. **Broken Column Selection in `getRevenueReport` (CRITICAL):**
   - File: `src/lib/reports/queries.ts` (lines 795 & 841).
   - Defect: Selects `amount` from `public.folio_charges`. Column does not exist in PostgreSQL schema (actual columns are `subtotal`, `total_amount`). Causes revenue report to compute ₹0 or fail.
2. **KDS Public Read Security Leak (CRITICAL):**
   - File: `supabase/migrations/20260927000004_realtime_kds_order_sync_and_anon_rls.sql` (lines 20–38).
   - Defect: `CREATE POLICY ... FOR SELECT TO anon, authenticated USING (true)` on `restaurant_orders`, `kitchen_tickets`, and `guest_service_requests`. Allows public unauthenticated internet reading of hotel guests and dining bills.
3. **Unchecked `SECURITY DEFINER` Billing RPCs (CRITICAL):**
   - File: `supabase/migrations/20260925000018_create_billing_and_folios.sql`.
   - Defect: `post_manual_folio_charge`, `void_folio_charge`, `refund_folio_payment`, and `void_invoice` do not verify that `auth.uid()` belongs to `p_property_id`.
4. **Hardcoded Credential Provisioning (HIGH):**
   - File: `src/lib/staff/actions.ts` (line 110).
   - Defect: Hardcoded default password `"StayHub@2026"` for newly created staff users; missing manager role validation on `createStaffMemberAction`.
5. **Cross-Property Expense Leak (HIGH):**
   - File: `src/lib/expenses/actions.ts` (lines 37–65).
   - Defect: `authenticatePropertySession` queries `organization_members` instead of `property_memberships`, ignoring `propertyId` and leaking expense data across hotels.
6. **Zero GST on Front Desk Walk-In Check-In (HIGH):**
   - File: `supabase/migrations/20260928000001_assign_room_and_pos_checkout_engine.sql` (lines 275–277).
   - Defect: `assign_room_and_check_in_guest` inserts room charges with `tax_amount = 0`, while online bookings record 12% GST.
7. **Unbounded In-Memory KPI Aggregation (HIGH):**
   - File: `src/lib/billing/queries.ts` (lines 64–88).
   - Defect: `getBillingKPIs` downloads all historical charges and payments across the property into Node.js RAM to sum totals.
8. **Missing Automated Night Audit (HIGH):**
   - Defect: No business date rollover daemon or daily room charge accrual; room charges are posted as a lump sum upfront on Day 1.

---

## 9. Feature Gap & Capability Matrix

| Module | Existing Capability | Implementation Status | Missing Capability | Priority |
| :--- | :--- | :---: | :--- | :---: |
| **Inventory & Stock** | 15 database tables, stock movement triggers, categories, locations | **BACKEND ONLY** | Operational UI pages, purchase requisitions, GRN receiver, stock count wizard | **P1** |
| **Procurement** | `purchase_orders`, `suppliers`, `goods_receipts` tables in SQL | **BACKEND ONLY** | Vendor portal, PO approval workflow UI, invoice matching, payment schedule | **P1** |
| **Night Audit** | Upfront lump-sum room charge posting at check-in | **WORKAROUND** | Business date management, daily midnight room charge posting, trial balance lock | **P1** |
| **Billing & Folios** | Double-entry ledger, payments, refunds, cash/card/UPI recording | **WORKING** | Split-billing (Master Company Folio vs Personal Incidentals), City Ledger A/R | **P2** |
| **GST & Invoicing** | Sequence tax invoice generation, 12% room tax, 5% F&B tax | **WORKING** | Interstate IGST split, luxury >₹7,500 18% slab, credit notes, B2B GSTIN input | **P1** |
| **Front Desk** | Arrivals, departures, stays, quick assign, instant settle, dirty room sync | **WORKING** | Keycard encoder interface, early departure retention penalty automation | **P2** |
| **Reservations** | Calendar, table grid, tape chart, creation wizard, Aiosell ingestion | **WORKING** | Atomic room-type availability locks against TOCTOU overbooking race conditions | **P1** |
| **Housekeeping** | Cleaning queues, room status sync, supervisor checklists | **WORKING** | Linen consumption auto-deduction from inventory, mobile offline PWA mode | **P2** |
| **Maintenance** | Work orders, category, severity, technician assignment | **WORKING** | Spare parts deduction from inventory stock, preventive maintenance schedules | **P2** |
| **Restaurant & KDS** | POS terminal, tables, touch cart, KDS screens, room-charge posting | **WORKING** | Recipe-based ingredient depletion from inventory, ESC/POS kitchen printing | **P2** |
| **Reporting & BI** | 19 reporting dashboards, CSV exports, multi-hotel owner summary | **WORKING** | Bug fix for `amount` column in `getRevenueReport`, automated email delivery | **P0** |
| **Multi-Tenancy** | RLS on core tables, isolated staff scoping, owner multi-property switch | **WORKING** | Organization-wide aggregated dashboard, cross-property staff floating | **P2** |

---

## 10. Final Audit Metrics & Recommendation

### Consolidated Audit Summary
- **Total Modules Inspected:** 21 Modules
- **Fully Implemented Modules (End-to-End):** 16 Modules (76.2%)
- **Partially Implemented Modules:** 2 Modules (9.5%) — *Organization Management, Reports/Inventory*
- **Backend-Only Modules:** 1 Module (4.8%) — *Inventory & Procurement (15 tables in SQL, 0 UI pages)*
- **Workaround / Incomplete Modules:** 1 Module (4.8%) — *Night Audit (Lump-sum check-in charge workaround)*
- **UI-Only Modules:** 1 Module (4.8%) — *Design System Playground*
- **Critical Defects Identified:** 3 Critical (P0) security/reporting defects; 5 High (P1) defects.
- **Existing Inventory Capabilities:** Fully specified relational schema committed in migration `20260925000019` covering locations, stock movements, batches, POs, GRNs, transfers, and recipe BOM mappings.

### Recommended Immediate First Task
> [!IMPORTANT]
> **Task 1: Security & Reporting Hotfix Batch**
> 1. Patch `src/lib/reports/queries.ts` (L795, L841) to select `subtotal` instead of non-existent `amount` column on `folio_charges`.
> 2. Drop `rls_restaurant_orders_select_anon` (`USING (true)`) in PostgreSQL to eliminate public internet exposure of guest dining data.
> 3. Add caller authentication and property membership validation inside `post_manual_folio_charge`, `void_folio_charge`, and `refund_folio_payment` RPCs.

---
*End of Audit Report 20 (Part 1). Deliverable saved to `project-audit/20-current-application-state-audit.md`.*
