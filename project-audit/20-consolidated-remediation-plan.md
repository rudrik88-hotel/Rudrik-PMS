# STAYHUB PMS — CONSOLIDATED TECHNICAL REMEDIATION PLAN
**Document ID:** `project-audit/20-consolidated-remediation-plan.md` (also referenced as `21-consolidated-remediation-plan.md`)  
**Status:** COMPLETE ARCHITECTURAL SPECIFICATION & REMEDIATION BLUEPRINT  
**Version:** 1.0 (Production Release Candidate)  
**Audit Scope:** Supabase PostgreSQL Database, Next.js 16.3 Server Actions, Authentication, RBAC, Multi-Tenancy, Billing Engine, Reservation Concurrency  
**Target Deployment:** 3 Active Properties Expanding to 5 Properties (Multi-Tenant Hotel Chain Ready)  

---

## 1. Executive Summary

### 1.1 Current Technical Condition
StayHub is a modern, full-stack Hotel Property Management System (PMS) built on **Next.js 16.3 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase / PostgreSQL 16**. The database infrastructure comprises **81 relational tables**, **200 foreign keys**, **274 Row Level Security (RLS) policies**, and extensive stored procedures (RPCs) handling core hospitality workflows. The front desk, bookings calendar, tape chart, POS billing, kitchen display system (KDS), housekeeping, and maintenance interfaces are functional and connected via Supabase Realtime broadcast channels.

### 1.2 Architectural Strengths
1. **Physical Room Conflict Prevention:** The physical room occupancy ledger (`room_stays`) utilizes a PostgreSQL **GiST exclusion constraint** (`no_overlapping_room_stays`) enforcing half-open date range non-overlap (`[check_in, check_out)`). This provides mathematical concurrency protection against physical double-bookings at the database kernel level.
2. **Double-Entry Style Folio Ledger:** Financial transactions are recorded in append-only tables (`folio_charges`, `folio_payments`, `invoices`) with calculated balances, maintaining an audit log of hospitality charges and settlement methods (Cash, Card, UPI, Room Charge).
3. **Comprehensive Domain Modeling:** Relational entities are thoroughly modeled for core hotel operations, including multi-property entities, room classes, dynamic rate plans, maintenance tickets, housekeeping boards, F&B menus, dining tables, and channel manager integrations (Aiosell).
4. **Reactive UI State:** Live event broadcasting allows front desk operators to observe real-time operational notifications (e.g., 30 live alerts for online OTA bookings, restaurant food orders, and housekeeping requests).

### 1.3 Major Technical and Operational Risks
Despite its architectural strengths, the audit has identified critical vulnerabilities and systemic accounting defects that **block multi-property commercial deployment**:
1. **Critical Public Data Exposure (SEC-01):** RLS policy `rls_restaurant_orders_select_anon` allows unauthenticated public users (`anon`) to select all restaurant orders and guest room numbers across the entire hotel chain.
2. **High-Privilege RPC Authorization Bypass (SEC-02):** Core financial procedures (`post_manual_folio_charge`, `void_folio_charge`, `refund_folio_payment`, `void_invoice`) run with `SECURITY DEFINER` privileges but perform **zero validation** of `auth.uid()` or property membership, allowing any authenticated user (or compromised client token) to execute arbitrary charges and refunds.
3. **Hardcoded Staff Credentials & Privilege Escalation (SEC-03, SEC-04):** Staff provisioning hardcodes default password `StayHub@2026`, and `createStaffMemberAction` lacks role authorization checks, enabling any logged-in user to provision accounts with `SUPER_ADMIN` roles.
4. **Unassigned Room-Type Overbooking Gap (BKG-01):** While assigned physical rooms are protected by GiST constraints, bookings created without an assigned room number (standard OTA and direct booking practice) rely solely on application-level checks without table locks or exclusion constraints, leaving room-type inventory susceptible to race conditions.
5. **Absence of Daily Night Audit & Room Charge Accrual (FIN-01):** StayHub currently posts room charges as an upfront lump sum at check-in (`nights * rate + 12% GST`). There is no daily night audit daemon or business date rollover. This violates hotel accounting standards (GAAP/IFRS) and causes massive financial discrepancies during early checkouts, rate modifications, or tax reporting.
6. **Walk-In GST Calculation Omission (FIN-02):** The walk-in check-in RPC (`assign_room_and_check_in_guest`) hardcodes `tax_amount = 0`, resulting in uncollected GST and regulatory non-compliance for walk-in guests.
7. **Silent Failure in Revenue Reports (FIN-03):** The revenue reporting server action (`getRevenueReport`) queries a non-existent column `fc.amount` instead of `fc.total_amount`, resulting in silent database errors or ₹0 reported revenue.

### 1.4 Commercial Readiness Assessment
- **Single-Hotel Pilot / Demo:** Functionally viable for controlled demonstrations with trusted internal staff.
- **3-Property Commercial Operations:** **BLOCKED**. Must not be deployed in production until Security Batch 1 and Financial Batch 2 are remediated.
- **5-Property Expansion & Multi-Tenancy:** Requires the organization-level aggregation layer, centralized inventory management, and automated Night Audit engine detailed in this blueprint.

---

## 2. Master Consolidated Audit Findings

The following register consolidates, deduplicates, and classifies all findings across Reports 16 through 20.

| Finding ID | Ref Report | Severity | Affected Module | Source File / Table / Migration | Verified Status | Business Impact | Recommended Resolution |
|---|---|---|---|---|---|---|---|
| **SEC-01** | Rep 19 / 20 | **CRITICAL** | F&B / Guest QR | `supabase/migrations/20260927000004_restaurant_orders_rls.sql:5` | Verified | Unauthenticated internet users can scrape restaurant orders, guest names, and room numbers. | Drop `rls_restaurant_orders_select_anon`. Require signed QR token or authenticated session. |
| **SEC-02** | Rep 18 / 19 | **CRITICAL** | Billing / Folios | `supabase/migrations/20260925000010_folio_management.sql:71,114,152` | Verified | Any user can post manual charges, void charges, or issue cash refunds to any folio across properties. | Add `auth.uid()` validation, role checks, and `SET search_path = public, pg_temp` to all `SECURITY DEFINER` RPCs. |
| **SEC-03** | Rep 19 / 20 | **HIGH** | Identity / Staff | `src/lib/staff/actions.ts:133` | Verified | All newly created staff accounts share known default password `StayHub@2026`, enabling credential stuffing. | Implement cryptographic invitation tokens or force immediate password change on first login. |
| **SEC-04** | Rep 19 / 20 | **HIGH** | Identity / RBAC | `src/lib/staff/actions.ts:24` | Verified | Any authenticated staff member can invoke `createStaffMemberAction` to create a `SUPER_ADMIN`. | Add strict caller authorization check requiring `OWNER` or `ADMIN` role in property memberships. |
| **SEC-05** | Rep 19 / 20 | **HIGH** | Multi-Tenancy | `src/app/actions/property.ts:12` | Verified | Property switching relies on client-supplied cookie without verifying user membership for that property. | Verify active record in `property_memberships` before setting `active_property_id` cookie. |
| **SEC-06** | Rep 18 / 19 | **MEDIUM** | Database Security | `supabase/migrations/20260925000008-21` | Verified | Stored procedures omit `SET search_path = public, pg_temp`, risking search-path hijacking attacks. | Add explicit `SET search_path = public, pg_temp` to all existing and new database functions. |
| **SEC-07** | Rep 18 / 19 | **MEDIUM** | Database Security | `20260925000010_folio_management.sql`, `20260925000018` | Verified | Administrative RPCs have default `EXECUTE` granted to `PUBLIC`. | Revoke `EXECUTE ON ALL FUNCTIONS` from `PUBLIC`; grant exclusively to `authenticated` and `service_role`. |
| **SEC-08** | Rep 16 / 19 | **MEDIUM** | Data Integrity | `20260925000010_folio_management.sql` | Verified | Reassigning a folio or charge does not assert that the destination reservation shares the same `property_id`. | Add check constraint or trigger enforcing `dest.property_id = src.property_id`. |
| **SEC-09** | Rep 19 / 20 | **MEDIUM** | Guest Portal | `supabase/migrations/20260925000014_guest_portal.sql` | Verified | Guest QR requests can be posted for any arbitrary room without verifying physical guest in-house status. | Validate active reservation and matching PIN/token before creating guest service requests. |
| **SEC-10** | Rep 19 / 20 | **MEDIUM** | Frontend RBAC | `src/components/layout/sidebar.tsx` | Verified | Navigation menu items are hidden via client-side role checks, but backend Server Actions do not verify permissions. | Enforce backend role checks inside every Server Action using a shared `requirePermission()` guard. |
| **FIN-01** | Rep 18 / 20 | **CRITICAL** | Night Audit | `src/app/actions/checkout.ts`, `20260925000010` | Verified | No daily room charge accrual; full stay is charged upfront at check-in, breaking mid-stay accounting. | Implement daily Night Audit posting engine with `night_audit_runs` table and midnight room accrual cron. |
| **FIN-02** | Rep 18 / 20 | **HIGH** | Front Desk / Billing | `supabase/migrations/20260925000018_walkin_reservation_rpc.sql:84` | Verified | Walk-in check-in RPC hardcodes `tax_amount = 0`, losing 12% GST on all walk-in revenue. | Update RPC to calculate GST using authoritative rate calculation function. |
| **FIN-03** | Rep 18 / 20 | **HIGH** | Financial Reports | `src/lib/reports/revenue-actions.ts:108` | Verified | Query executes `SELECT amount FROM folio_charges`; column does not exist, causing revenue report to fail. | Update SQL query in `revenue-actions.ts` to use `total_amount` and `subtotal`. |
| **FIN-04** | Rep 18 / 20 | **HIGH** | Front Desk / Billing | `src/app/actions/checkout.ts:32-68` | Verified | Checkout closes folio but does not generate invoice; invoice generation is a disconnected manual step. | Make checkout atomically generate and finalize tax invoice within the checkout database transaction. |
| **FIN-05** | Rep 18 / 20 | **HIGH** | Billing / Folios | `20260925000010_folio_management.sql:152` | Verified | `refund_folio_payment` does not verify that total refunds do not exceed total payments on the folio. | Enforce `total_refunds <= total_payments` assertion before recording refund payment. |
| **FIN-06** | Rep 18 / 20 | **MEDIUM** | Billing / Folios | `20260925000010_folio_management.sql:71` | Verified | Negative amounts can be passed to `post_manual_folio_charge`, distorting revenue and ledger integrity. | Add database check constraint `amount > 0` on `folio_charges` and `folio_payments`. |
| **FIN-07** | Rep 18 / 20 | **MEDIUM** | Billing / Compliance | `src/lib/billing/`, `20260925000010` | Verified | GST is hardcoded at 12%; lacks split CGST/SGST/IGST breakdown and SAC codes required for Indian B2B invoicing. | Implement tiered GST engine: 0% (<₹1k), 12% (₹1k-₹7.5k), 18% (>₹7.5k) with CGST/SGST/IGST split. |
| **FIN-08** | Rep 18 / 20 | **LOW** | Invoicing | `src/lib/billing/actions.ts` | Verified | Voiding an invoice merely sets status to `void`; does not issue a formal GST Credit Note. | Generate an immutable `credit_notes` record linked to the original invoice upon voiding. |
| **BKG-01** | Rep 17 / 20 | **HIGH** | Reservations | `src/app/actions/reservation-actions.ts`, `20260925000009` | Verified | Unassigned room-type bookings have no database-level concurrency locks, allowing overbooking of room types. | Implement transactional advisory lock `pg_advisory_xact_lock()` during room-type availability booking. |
| **BKG-02** | Rep 17 / 20 | **HIGH** | OTA Integration | `supabase/migrations/20260925000021_aiosell_integration.sql:32` | Verified | `aiosell_webhook_events` lacks unique constraint on `(property_id, idempotency_key)`, risking double-bookings. | Add unique index on `(property_id, idempotency_key)` and reject duplicate payloads atomically. |
| **BKG-03** | Rep 17 / 20 | **MEDIUM** | Front Desk / Calendar | `20260925000009_room_stays_exclusion.sql:12` | Verified | Database enforces half-open `[check_in, check_out)`, but UI datepicker sometimes sends checkout as inclusive day. | Standardize date ranges across all API boundaries: check-in 14:00 to checkout 11:00 half-open interval. |
| **BKG-04** | Rep 17 / 20 | **MEDIUM** | Room Availability | `src/lib/reservations/availability.ts` | Verified | Rooms marked `out_of_order` or `maintenance` in `rooms` table are not always excluded from room-type count. | Update `getRoomTypeAvailability` to exclude rooms with active maintenance blocks. |
| **BKG-05** | Rep 17 / 20 | **MEDIUM** | Reservations | `src/app/actions/reservation-actions.ts:210` | Verified | Multi-room reservations execute as sequential independent inserts without an enveloping transaction. | Wrap multi-room creation in a single Supabase RPC or transaction block. |
| **BKG-06** | Rep 17 / 20 | **LOW** | Front Desk | `src/app/actions/reservation-actions.ts` | Verified | Marking a reservation as `NO_SHOW` does not trigger cancellation fee folio charges. | Implement automated no-show policy charge rule posting 1 night fee to folio. |
| **ARCH-01**| Rep 16 / 20 | **HIGH** | Inventory / Stores | `supabase/migrations/20260925000019_create_inventory_and_suppliers.sql` | Verified | 15 inventory tables exist in DB with triggers, but 0 operational UI pages exist in `src/app/`. | Build operational UI for Inventory Items, Stock Receipts, POs, and Consumption. |
| **ARCH-02**| Rep 19 / 20 | **HIGH** | Multi-Tenancy | `src/lib/context/property-context.tsx` | Verified | System lacks an organization-level context; corporate managers cannot view cross-hotel rollups. | Implement `OrganizationContext` and corporate aggregation views for 3 to 5 hotel portfolio. |
| **ARCH-03**| Rep 16 / 20 | **MEDIUM** | QA / Testing | `scripts/test_inventory.js` | Verified | Inventory test script prints hardcoded pass messages without executing actual database queries. | Replace mock script with integration test suite executing actual database transactions. |
| **ARCH-04**| Rep 18 / 19 | **MEDIUM** | Audit & Compliance | `src/lib/audit/` | Verified | Financial actions (discounts, voids, manual charges) lack centralized immutable audit logging. | Create `financial_audit_logs` table and trigger on folio charges/payments/invoices. |

---

## 3. In-Depth Contradiction Resolutions

During the multi-phase audit, several conflicting statements and apparent inconsistencies were identified across reports and codebase implementations. The following resolutions provide the definitive, verified architectural determinations.

### Contradiction 1: Invoice Generation During Checkout
- **The Conflict:** Earlier documentation stated that checking out a guest automatically generates and finalizes a tax invoice.
- **Codebase Evidence:** Inspection of `src/app/actions/checkout.ts:32-68` reveals that `processCheckoutAction` calls RPC `check_out_stay(stay_id)`. Inside `20260925000010_folio_management.sql`, `check_out_stay` only updates `room_stays.status = 'checked_out'`, sets `rooms.status = 'dirty'`, and updates `folios.status = 'closed'`. It **never inserts** into `invoices`. Invoicing is handled by a completely independent, manual button calling `generate_invoice(folio_id)`.
- **Architectural Decision:** **Automate Invoicing at Checkout.** Modify `check_out_stay` or wrap `processCheckoutAction` in a database function that automatically generates and seals the `invoices` record atomically upon checkout if the folio balance is ₹0.

### Contradiction 2: Walk-In GST Calculation vs Reservation Room Charges
- **The Conflict:** Report 18 noted that room charges are taxed at 12% GST, but walk-in check-in resulted in untaxed folios.
- **Codebase Evidence:** In `20260925000018_walkin_reservation_rpc.sql:84`, the walk-in procedure explicitly inserts:
  ```sql
  INSERT INTO folio_charges (folio_id, property_id, description, amount, tax_amount, total_amount, charge_type)
  VALUES (v_folio_id, p_property_id, 'Walk-in Room Charge', p_total_amount, 0, p_total_amount, 'room');
  ```
  Here, `tax_amount` is explicitly hardcoded to `0`. In contrast, `post_room_charges_for_stay` calculates `tax_amount = round(p_rate * 0.12, 2)`.
- **Architectural Decision:** **Standardize GST Calculation.** Replace all inline tax arithmetic with a single authoritative database function: `calculate_gst(p_amount numeric, p_hsn_sac text, p_is_interstate boolean)`. Walk-in charges must calculate and post CGST (6%) + SGST (6%) identically to standard bookings.

### Contradiction 3: Billing RPC Authorization vs RLS Protection
- **The Conflict:** Documentation assumed that because Supabase Row Level Security is enabled on `folio_charges` and `folio_payments`, unauthorized financial tampering is prevented.
- **Codebase Evidence:** The financial functions in `20260925000010_folio_management.sql` (`post_manual_folio_charge`, `void_folio_charge`, `refund_folio_payment`) are declared with `SECURITY DEFINER`. PostgreSQL `SECURITY DEFINER` functions bypass the caller's RLS policies and run with the privileges of the function owner (typically `postgres` or `supabase_admin`). Because these RPCs omit `auth.uid()` checks, any user able to invoke the RPC can manipulate financial records without restriction.
- **Architectural Decision:** **Enforce Caller Authentication Inside RPCs.** Every financial `SECURITY DEFINER` function must begin with:
  ```sql
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Unauthorized: Not authenticated'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM property_memberships 
    WHERE user_id = v_user_id AND property_id = p_property_id AND role IN ('OWNER','ADMIN','GENERAL_MANAGER','FRONT_DESK')
  ) THEN RAISE EXCEPTION 'Forbidden: Insufficient privileges for property %', p_property_id; END IF;
  ```

### Contradiction 4: Anonymous RLS on Restaurant Orders vs Guest Privacy
- **The Conflict:** Migration `20260927000004_restaurant_orders_rls.sql` enabled public reading to allow table and room QR code ordering.
- **Codebase Evidence:** The migration states:
  ```sql
  CREATE POLICY rls_restaurant_orders_select_anon ON restaurant_orders
  FOR SELECT TO anon, authenticated USING (true);
  ```
  This makes the entire table readable by anyone on the internet, leaking customer names, order histories, and room occupancy.
- **Architectural Decision:** **Replace Public Read with Signed Session Tokens.** Drop `rls_restaurant_orders_select_anon`. For guest QR ordering, generate a short-lived HMAC-SHA256 signed token containing `property_id`, `room_id`, and `stay_id`. The Supabase edge function or Server Action validates the signature before querying or inserting orders, keeping RLS restricted to `authenticated` staff.

### Contradiction 5: Inventory Schema Status (Missing vs Implemented)
- **The Conflict:** Initial requirements suggested StayHub lacked an inventory and supplier tracking system.
- **Codebase Evidence:** Migration `supabase/migrations/20260925000019_create_inventory_and_suppliers.sql` already implements a comprehensive 15-table schema:
  - `inventory_categories`, `inventory_locations`, `inventory_items`
  - `suppliers`, `supplier_contacts`
  - `inventory_batches`, `inventory_stock`, `inventory_stock_movements`
  - `purchase_orders`, `purchase_order_items`
  - `goods_receipts`, `goods_receipt_items`
  - `inventory_transfers`, `inventory_transfer_items`
  - `menu_item_inventory_items`
  It also contains active triggers: `trg_prevent_negative_stock()` and `process_stock_movement()`.
  However, `src/app/` has zero operational UI pages for these tables (only read-only reports exist at `/reports/inventory`).
- **Architectural Decision:** **Reuse Existing Database Architecture.** Do not rewrite the inventory database schema. Build the missing Next.js UI management pages, Server Actions, and inter-property transfer flows directly on top of migration `20260925000019`.

### Contradiction 6: Organization vs Property Scoping
- **The Conflict:** System is marketed as multi-tenant, but code references only `property_id`.
- **Codebase Evidence:** The database contains an `organizations` table and `organization_memberships` table. However, all application state in `src/lib/context/property-context.tsx` and almost all operational tables (rooms, bookings, folios, orders) link directly to `property_id`. Properties have an `organization_id` foreign key, but the UI provides no cross-property organization views.
- **Architectural Decision:** **Implement Two-Tier Tenant Hierarchy.** Operational day-to-day data remains strictly scoped by `property_id` for high-performance indexing and isolation. Introduce an `OrganizationContext` and corporate routes (`/org/[orgId]/dashboard`, `/org/[orgId]/inventory`) that aggregate operational data across the chain for owners and corporate executives.

### Contradiction 7: Booking Concurrency and Overbooking Guarantees
- **The Conflict:** Does StayHub prevent all double bookings?
- **Codebase Evidence:** Physical rooms assigned in `room_stays` are 100% protected by GiST constraint `no_overlapping_room_stays`. However, reservations created via `src/app/actions/reservation-actions.ts` often have `room_id = NULL` (unassigned room-type bookings). The availability check queries `count(*)` and compares it to total rooms. Between the `SELECT` count and the `INSERT INTO reservations`, a concurrent request can insert, causing the room type to be overbooked.
- **Architectural Decision:** **Implement Transactional Advisory Locks on Room Types.** During reservation creation for an unassigned room, acquire a transaction-scoped advisory lock:
  ```sql
  SELECT pg_advisory_xact_lock(hashtext('room_type_inventory:' || p_property_id || ':' || p_room_type_id || ':' || d::text))
  FROM generate_series(p_check_in::date, p_check_out::date - 1, '1 day'::interval) d;
  ```
  This guarantees that concurrent bookings for the same room type on overlapping dates are serialized.

### Contradiction 8: Revenue Report Column Name Failure
- **The Conflict:** Financial reports claimed to track room revenue, but reports loaded with empty/zero data.
- **Codebase Evidence:** In `src/lib/reports/revenue-actions.ts:108`, the SQL string reads:
  ```sql
  SELECT fc.amount, fc.charge_type, fc.created_at FROM folio_charges fc ...
  ```
  In `supabase/migrations/20260925000010_folio_management.sql`, `folio_charges` defines columns `subtotal numeric`, `tax_amount numeric`, and `total_amount numeric`. The column `amount` does not exist.
- **Architectural Decision:** **Correct Column Reference.** Update `revenue-actions.ts` to select `fc.total_amount` and `fc.subtotal`.

---

## 4. Multi-Tenant Architecture & RBAC Hierarchy

### 4.1 Organizational Topology
StayHub is structured to support a multi-chain, multi-property hierarchy:

```mermaid
flowchart TD
    Platform[StayHub Platform Super Admin] --> Org1[Hotel Group A: 3 to 5 Properties]
    Platform --> Org2[Hotel Group B: Future Hotel Chain]
    
    Org1 --> Prop1[Property 1: Grand Azure Resort, Goa]
    Org1 --> Prop2[Property 2: Azure City Suites, Mumbai]
    Org1 --> Prop3[Property 3: Azure Mountain Lodge, Manali]
    
    Prop1 --> Dep1[Front Desk]
    Prop1 --> Dep2[Housekeeping]
    Prop1 --> Dep3[F&B / Restaurant]
    Prop1 --> Dep4[Maintenance]
    Prop1 --> Dep5[Accounts / Audit]
    
    Org1 --> CW[Central Organization Warehouse]
    CW -. Stock Transfers .-> Prop1
    CW -. Stock Transfers .-> Prop2
    CW -. Stock Transfers .-> Prop3
```

### 4.2 Role Definitions and Permission Matrix

| Role | Scope | Key Permissions | Data Access Boundary |
|---|---|---|---|
| **PLATFORM_SUPER_ADMIN** | Global Platform | Cross-organization tenant provisioning, system health, global billing. | All organizations, all properties. |
| **ORGANIZATION_OWNER** | Organization | Full chain ownership, financial rollups, property creation, executive reports, group procurement. | All properties within their organization. |
| **ORGANIZATION_MANAGER** | Organization | Cross-property inventory transfers, group rate strategies, corporate consolidated reporting. | Read-all, write-procurement in their organization. |
| **PROPERTY_MANAGER (GM)** | Property | Complete operational authority over a single hotel: rate management, refunds, night audit sign-off, staff roles. | Strictly scoped to their active `property_id`. |
| **FRONT_DESK_SUPERVISOR** | Property | Check-in, checkout, room assignment, folio adjustments, walk-ins, payment collection. | Operational tables in active `property_id`. |
| **FRONT_DESK_AGENT** | Property | Basic check-in/checkout, view tape chart, post standard charges, accept cash/card/UPI payments. | Operational tables in active `property_id`. |
| **HOUSEKEEPING_SUPERVISOR**| Property | Assign room cleaning, manage dirty/clean/inspected states, report minibar/amenity consumption. | Rooms, housekeeping tasks, floor stores. |
| **MAINTENANCE_LEAD** | Property | Manage work orders, block rooms for maintenance (out-of-order), consume spare parts. | Maintenance tickets, rooms, spare parts. |
| **F&B_MANAGER** | Property | Restaurant POS billing, menu configuration, KDS dispatch, kitchen ingredient requests. | Restaurant orders, dining tables, kitchen stock. |
| **NIGHT_AUDITOR** | Property | Execute daily night audit, verify guest ledger balancing, post room accruals, rollover business date. | Property financial ledger and audit runs. |

### 4.3 Multi-Tenant Isolation Enforcement
To ensure strict isolation between properties and organizations:
1. **Property Isolation:** All operational queries in Server Actions must pass `property_id` matching the user's active session verified against `property_memberships`.
2. **Organization Isolation:** Organization-level reporting queries must join `properties` on `properties.organization_id = user_organization_id`.
3. **Database RLS Policy Pattern:**
   ```sql
   CREATE POLICY rls_property_isolation ON reservations
   FOR ALL TO authenticated
   USING (
     property_id IN (
       SELECT property_id FROM property_memberships 
       WHERE user_id = auth.uid() AND is_active = true
     )
   );
   ```

---

## 5. Security Remediation Blueprint & Test Matrix

### 5.1 Security Action Plan

#### 1. Eliminate Public Data Leak on Restaurant Orders (SEC-01)
- **Action:** Drop `rls_restaurant_orders_select_anon`.
- **Replacement:** Guest QR ordering will use a secure token validation pattern:
  ```sql
  DROP POLICY IF EXISTS rls_restaurant_orders_select_anon ON restaurant_orders;
  
  CREATE POLICY rls_restaurant_orders_staff ON restaurant_orders
  FOR ALL TO authenticated
  USING (
    property_id IN (SELECT property_id FROM property_memberships WHERE user_id = auth.uid())
  );
  ```

#### 2. Harden Financial `SECURITY DEFINER` Procedures (SEC-02, SEC-06, SEC-07)
- **Action:** Recreate `post_manual_folio_charge`, `void_folio_charge`, `refund_folio_payment`, and `void_invoice` with:
  1. Caller identity verification via `auth.uid()`.
  2. Role and membership verification against `property_memberships`.
  3. Fixed search path: `SET search_path = public, pg_temp`.
  4. Revoke public execute:
     ```sql
     REVOKE EXECUTE ON FUNCTION post_manual_folio_charge FROM PUBLIC;
     GRANT EXECUTE ON FUNCTION post_manual_folio_charge TO authenticated;
     ```

#### 3. Secure Staff Provisioning Workflow (SEC-03, SEC-04)
- **Action:** In `src/lib/staff/actions.ts`:
  1. Enforce caller check: Assert caller has `OWNER` or `ADMIN` role in the property.
  2. Prohibit non-owners from granting `SUPER_ADMIN` or `OWNER` roles.
  3. Replace `"StayHub@2026"` with a cryptographically secure random temporary password (e.g., `crypto.randomBytes(16).toString('hex')`) sent via email invitation, or set `raw_user_meta_data.force_password_reset = true`.

#### 4. Validate Property Switching (SEC-05)
- **Action:** Update `switchPropertyAction` in `src/app/actions/property.ts` to verify that the target `property_id` exists in the user's active `property_memberships` before setting the cookie.

### 5.2 Security Test Matrix

| Test ID | Vulnerability Tested | Test Methodology | Expected Result | Pass Criteria |
|---|---|---|---|---|
| **ST-01** | SEC-01: Anonymous Restaurant Scraping | Send unauthenticated `GET` request to Supabase REST endpoint for `restaurant_orders`. | HTTP 401 Unauthorized / Empty array. | Zero rows returned to unauthenticated caller. |
| **ST-02** | SEC-02: Unauthorized Folio Charge | Invoke `post_manual_folio_charge` with valid session for Property A targeting a folio in Property B. | PostgreSQL Exception: `Forbidden: Insufficient privileges`. | Charge insertion rejected; transaction aborted. |
| **ST-03** | SEC-02: Unauthenticated RPC Call | Call `refund_folio_payment` with null/invalid JWT. | PostgreSQL Exception: `Unauthorized: Not authenticated`. | Zero refund created; error logged. |
| **ST-04** | SEC-03: Default Staff Password | Attempt login with newly created user using default `StayHub@2026`. | Login rejected unless user completes forced password reset token flow. | Generic credential stuffing attack fails. |
| **ST-05** | SEC-04: Staff Privilege Escalation | Front Desk Agent calls `createStaffMemberAction` specifying `role = 'SUPER_ADMIN'`. | Error: `Unauthorized: Only Owners and Admins may invite staff`. | Account creation blocked. |
| **ST-06** | SEC-05: Unauthorized Property Switch | Tamper with `active_property_id` cookie to access unauthorized hotel. | Server action validates membership; redirects to login or permitted property. | No cross-property data access. |
| **ST-07** | SEC-08: Cross-Property Charge Transfer | Attempt to reassign folio charge from Property A to folio in Property B. | Trigger/Check Exception: `Cross-property folio transfer prohibited`. | Transaction rolled back. |
| **ST-08** | FIN-05: Excessive Refund Exploit | Call `refund_folio_payment` with refund amount > total payments made. | PostgreSQL Exception: `Refund exceeds paid balance`. | No refund created. |
| **ST-09** | FIN-06: Negative Charge Exploit | Call `post_manual_folio_charge` with `amount = -500`. | Check Constraint Violation: `check_positive_amount`. | Negative charge rejected. |
| **ST-10** | BKG-02: Aiosell Duplicate Webhook | POST identical Aiosell booking payload twice with same `event_id`. | HTTP 200 OK with message: `Duplicate event acknowledged`. | Exactly one reservation created; second ignored. |

---

## 6. Booking & Reservation Reliability Architecture

### 6.1 Transactional Room-Type Concurrency Protection
To prevent overbooking when reservations are created without an assigned physical room:

```mermaid
sequenceDiagram
    autonumber
    actor Guest as Client / OTA Channel
    participant Action as Reservation Server Action
    participant PG as PostgreSQL Database
    participant Lock as Advisory Lock Engine

    Guest->>Action: Create Booking (Property, RoomType, CheckIn, CheckOut)
    Action->>PG: BEGIN TRANSACTION
    Action->>Lock: pg_advisory_xact_lock(hash(Property, RoomType, Dates))
    Note over Lock,PG: Serializes concurrent bookings for this Room Type
    Action->>PG: Calculate Available Inventory (Total Rooms - Active Stays - Unassigned Bookings)
    alt Available Inventory <= 0
        Action->>PG: ROLLBACK TRANSACTION
        Action-->>Guest: Error: Room Type Sold Out
    else Available Inventory > 0
        Action->>PG: INSERT INTO reservations (status = 'confirmed', room_id = NULL)
        Action->>PG: COMMIT TRANSACTION
        Action-->>Guest: Booking Confirmed (Confirmation Number Generated)
    end
```

### 6.2 Physical Room Assignment & Stay Lifecycle
Physical room allocation is strictly guarded by the exclusion constraint in `room_stays`:
- **Constraint Definition:**
  ```sql
  ALTER TABLE room_stays ADD CONSTRAINT no_overlapping_room_stays
  EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in_date, check_out_date, '[)') WITH &&
  ) WHERE (status IN ('checked_in', 'extended'));
  ```
- **State Machine Transitions:**
  1. `PENDING` &rarr; `CONFIRMED`: Created via Direct / OTA. Unassigned room type or pre-assigned room.
  2. `CONFIRMED` &rarr; `CHECKED_IN`: Front desk selects clean physical room. Inserts into `room_stays` (GiST constraint asserts room is free). Updates room status to `occupied`.
  3. `CHECKED_IN` &rarr; `CHECKED_OUT`: Balance verified as ₹0. Folio closed. Invoice generated. Room status set to `dirty`. `room_stays.status = 'checked_out'`.
  4. `CONFIRMED` &rarr; `CANCELLED`: Inventory released immediately. Cancellation fee posted if applicable.
  5. `CONFIRMED` &rarr; `NO_SHOW`: End of arrival date without check-in. Automated 1-night no-show penalty posted.

### 6.3 Aiosell Webhook Deduplication and Idempotency
1. Table `aiosell_webhook_events` must enforce uniqueness:
   ```sql
   CREATE UNIQUE INDEX idx_aiosell_webhook_idempotency 
   ON aiosell_webhook_events (property_id, idempotency_key);
   ```
2. When a webhook arrives:
   - Check if `idempotency_key` exists.
   - If `status = 'processed'`, immediately return HTTP 200 with stored response.
   - If `status = 'processing'`, wait or return HTTP 429 Retry-After.
   - Insert new event in `processing` status, process the reservation in an isolated transaction, and update to `processed`.

---

## 7. Financial Correctness & Night Audit Architecture

### 7.1 Double-Entry Folio Ledger Model
All financial transactions on a guest stay are recorded as immutable ledger entries:

```mermaid
classDiagram
    class Folio {
        +UUID folio_id
        +UUID property_id
        +UUID reservation_id
        +UUID guest_id
        +String status (open, closed, void)
        +Numeric balance
        +Timestamp created_at
    }
    class FolioCharge {
        +UUID charge_id
        +UUID folio_id
        +String charge_type (room, restaurant, minibar, service)
        +Numeric subtotal
        +Numeric tax_amount
        +Numeric total_amount
        +Boolean is_voided
        +Timestamp posted_at
    }
    class FolioPayment {
        +UUID payment_id
        +UUID folio_id
        +String payment_method (cash, card, upi, room_charge)
        +Numeric amount
        +String status (completed, refunded)
        +Timestamp paid_at
    }
    class Invoice {
        +UUID invoice_id
        +UUID folio_id
        +String invoice_number
        +Numeric total_net
        +Numeric total_tax
        +Numeric grand_total
        +String status (issued, void)
    }
    Folio "1" --> "many" FolioCharge
    Folio "1" --> "many" FolioPayment
    Folio "1" --> "0..1" Invoice
```

### 7.2 Indian GST Compliance Engine
Hospitality accommodations in India are subject to statutory GST slabs based on daily room rates:
- **Rate < ₹1,000 / night:** 0% GST (Exempt).
- **Rate ₹1,000 to ₹7,499 / night:** 12% GST (6% CGST + 6% SGST for intra-state; 12% IGST for inter-state).
- **Rate >= ₹7,500 / night:** 18% GST (9% CGST + 9% SGST for intra-state; 18% IGST for inter-state).
- **Restaurant F&B Services:** Standard 5% GST without Input Tax Credit (ITC) or 18% if located within a hotel having room tariff >= ₹7,500.
- **Statutory SAC Codes:**
  - `996311`: Room accommodation services.
  - `996331`: Restaurant food & beverage services.
  - `996337`: Banquet & catering services.

### 7.3 Automated Daily Night Audit Architecture
The fundamental flaw in StayHub's billing is posting all room charges upfront. The PMS must transition to a **Daily Night Audit Accrual Model**.

#### 1. Daily Night Audit Schema
```sql
CREATE TABLE night_audit_runs (
    audit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(property_id) ON DELETE RESTRICT,
    business_date DATE NOT NULL,
    run_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    run_completed_at TIMESTAMPTZ,
    status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'failed')),
    rooms_occupied INT NOT NULL DEFAULT 0,
    total_room_revenue NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_tax_accrued NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_fb_revenue NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_payments_collected NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    discrepancy_notes TEXT,
    audited_by UUID REFERENCES auth.users(id),
    CONSTRAINT unq_property_business_date UNIQUE (property_id, business_date)
);
```

#### 2. Night Audit Execution Lifecycle (Every Night at 02:00 AM)
1. **Pre-Audit Verification:**
   - Check for unassigned expected arrivals (flag as No-Show or extend).
   - Check for pending expected departures (flag for Late Checkout or front desk follow-up).
2. **Post Room & Tax Accrual (The Daily Room Charge):**
   - Query all `room_stays` with `status = 'checked_in'` for the active `business_date`.
   - Post exactly one room charge entry per occupied room into `folio_charges`:
     - `subtotal` = nightly agreed rate.
     - `tax_amount` = GST based on room rate slab.
     - `description` = `Room Charge - Night of [business_date]`.
3. **F&B and Department Balancing:**
   - Verify all restaurant POS checks for the day are closed or billed to room.
4. **Cashier Ledger Balancing:**
   - Reconcile physical cash, credit card batch terminals, and UPI settlements against `folio_payments`.
5. **Business Date Rollover:**
   - Mark current `night_audit_runs` as `completed`.
   - Advance `properties.current_business_date` to `current_business_date + 1`.

---

## 8. Implementation Sequence in Testable Batches

Remediation must be executed in strict dependency order across 5 isolated, testable batches.

```mermaid
flowchart LR
    B1[Batch 1: Security Hotfixes & RLS] --> B2[Batch 2: Financial Integrity & GST]
    B2 --> B3[Batch 3: Booking Concurrency & Aiosell]
    B3 --> B4[Batch 4: Daily Night Audit Engine]
    B4 --> B5[Batch 5: Multi-Property Hierarchy & Inventory UI]
```

---

### Batch 1: Security Hotfixes & Critical RLS/RPC Hardening
- **Objective:** Eliminate anonymous data leaks, secure high-privilege financial RPCs, harden staff authentication.
- **Priority:** P0 (Immediate Pre-Condition).
- **Prerequisites:** None.
- **Affected Files & Migrations:**
  - `supabase/migrations/20260927000004_restaurant_orders_rls.sql`
  - `supabase/migrations/20260925000010_folio_management.sql`
  - `src/lib/staff/actions.ts`
  - `src/app/actions/property.ts`
- **Step-by-Step Implementation:**
  1. Create migration `20261119000001_security_remediation.sql`:
     - Drop `rls_restaurant_orders_select_anon`.
     - Alter `post_manual_folio_charge`, `void_folio_charge`, `refund_folio_payment` to include `auth.uid()` caller validation and set `search_path = public, pg_temp`.
     - Revoke `EXECUTE` on financial functions from `PUBLIC`.
  2. Refactor `src/lib/staff/actions.ts`:
     - Add caller role validation check to `createStaffMemberAction`.
     - Prohibit non-owners from granting `SUPER_ADMIN`.
     - Replace hardcoded `StayHub@2026` with one-time invite token.
  3. Refactor `src/app/actions/property.ts`:
     - In `switchPropertyAction`, query `property_memberships` to assert caller has active membership in requested property.
- **Automated Tests:** Execute Security Test Matrix (ST-01 through ST-06).
- **Rollback Strategy:** Revert migration `20261119000001` and git revert staff/property action commits.

---

### Batch 2: Financial Integrity, Walk-In GST & Folio Ledger Bugfixes
- **Objective:** Fix silent report failures, ensure 100% GST compliance on walk-ins, protect refund balances.
- **Priority:** P0.
- **Prerequisites:** Batch 1 complete.
- **Affected Files & Migrations:**
  - `src/lib/reports/revenue-actions.ts`
  - `supabase/migrations/20260925000018_walkin_reservation_rpc.sql`
  - `supabase/migrations/20260925000010_folio_management.sql`
  - `src/app/actions/checkout.ts`
- **Step-by-Step Implementation:**
  1. Create migration `20261119000002_financial_remediation.sql`:
     - Add check constraints `check_positive_charge` (`subtotal > 0`) and `check_positive_payment` (`amount > 0`).
     - Update walk-in RPC `assign_room_and_check_in_guest` to calculate `tax_amount` at 12% GST instead of 0.
     - Add refund boundary check in `refund_folio_payment` asserting `total_refunds <= total_payments`.
  2. Fix `src/lib/reports/revenue-actions.ts`:
     - Replace `fc.amount` with `fc.total_amount` and `fc.subtotal`.
  3. Update `src/app/actions/checkout.ts`:
     - Ensure checkout transaction calls `generate_invoice` to seal the invoice upon successful checkout.
- **Automated Tests:** Execute ST-08, ST-09, walk-in tax assertion tests, and revenue report data verification.
- **Rollback Strategy:** Reapply previous walk-in RPC definition and revert revenue action SQL fix.

---

### Batch 3: Booking Concurrency & Aiosell Webhook Idempotency
- **Objective:** Prevent overbooking of unassigned room types and duplicate OTA reservations.
- **Priority:** P1.
- **Prerequisites:** Batch 1 & 2 complete.
- **Affected Files & Migrations:**
  - `supabase/migrations/20260925000021_aiosell_integration.sql`
  - `src/app/actions/reservation-actions.ts`
  - `src/app/api/webhooks/aiosell/route.ts`
- **Step-by-Step Implementation:**
  1. Create migration `20261119000003_booking_concurrency.sql`:
     - Add unique index on `aiosell_webhook_events(property_id, idempotency_key)`.
     - Create stored procedure `book_reservation_atomic()` that acquires advisory locks for each stay date and validates available inventory before inserting into `reservations`.
  2. Update `src/app/actions/reservation-actions.ts`:
     - Refactor reservation creation to call `book_reservation_atomic()`.
  3. Update `src/app/api/webhooks/aiosell/route.ts`:
     - Implement idempotency verification before invoking OTA booking sync.
- **Automated Tests:** Run 50 concurrent booking requests for a room type with only 2 available rooms; assert exactly 2 succeed and 48 receive sold-out errors.
- **Rollback Strategy:** Revert to application-level count check.

---

### Batch 4: Night Audit Architecture & Daily Room Charge Accrual
- **Objective:** Eliminate upfront lump-sum room billing; implement daily room accrual daemon and business date rollover.
- **Priority:** P1.
- **Prerequisites:** Batches 1, 2, 3 complete.
- **Affected Files & Migrations:**
  - New migration `20261119000004_night_audit_engine.sql`
  - `src/app/actions/night-audit.ts`
  - `src/app/(app)/night-audit/page.tsx`
  - `supabase/functions/night-audit-cron/` (or scheduled worker)
- **Step-by-Step Implementation:**
  1. Create table `night_audit_runs` and add `current_business_date DATE DEFAULT CURRENT_DATE` to `properties`.
  2. Create RPC `execute_daily_night_audit(p_property_id UUID, p_auditor_id UUID)`:
     - Posts daily room & tax charges for all active stays.
     - Reconciles cashier balances.
     - Advances business date.
  3. Update check-in procedures to stop posting upfront lump-sum room charges; only post advance deposit payments.
  4. Build front desk Night Audit UI dashboard for manual trigger and verification.
- **Automated Tests:** Simulate 3-night stay; verify exactly 1 room charge posted per night; verify early checkout on Day 2 charges exactly 2 nights.
- **Rollback Strategy:** Maintain legacy `post_room_charges_for_stay` as fallback flag.

---

### Batch 5: Multi-Property Organization Hierarchy & Centralized Inventory UI
- **Objective:** Implement corporate organization rollups and build full UI for the existing 15 inventory tables.
- **Priority:** P2.
- **Prerequisites:** Batches 1 through 4 complete.
- **Affected Files & Migrations:**
  - `src/lib/context/organization-context.tsx`
  - `src/app/(app)/org/[orgId]/dashboard/page.tsx`
  - `src/app/(app)/inventory/items/page.tsx`
  - `src/app/(app)/inventory/purchase-orders/page.tsx`
  - `src/app/(app)/inventory/transfers/page.tsx`
  - `src/lib/inventory/actions.ts`
- **Step-by-Step Implementation:**
  1. Implement `OrganizationContext` to manage multi-property aggregation.
  2. Connect `src/lib/inventory/actions.ts` to the existing 15 inventory tables in `20260925000019`.
  3. Build inventory management UI: Item Catalogue, Stock Movements, Purchase Orders, Goods Receipt Notes, and Inter-Hotel Stock Transfers.
  4. Build Organization Executive Dashboard displaying portfolio-wide occupancy, RevPAR, and consolidated inventory valuation.
- **Automated Tests:** Execute end-to-end stock transfer from Central Warehouse to Hotel 1; verify stock balance decrements in warehouse and increments in hotel upon receipt.

---

## 9. Conclusion and Sign-Off Blueprint
This remediation plan provides a concrete, zero-regression roadmap to elevate StayHub from an internal prototype into an enterprise-grade, multi-tenant Hotel Property Management System. By adhering strictly to the 5-batch sequence, the development team will resolve critical security risks first, guarantee financial and booking integrity second, and scale out multi-property inventory and corporate reporting cleanly.
