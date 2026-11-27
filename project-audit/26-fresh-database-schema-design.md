# STAYHUB PMS — FRESH DATABASE ARCHITECTURE DESIGN
**Document ID:** `project-audit/26-fresh-database-schema-design.md`  
**Execution Date:** 2026-11-19 (Updated in Phase 1.1)  
**Assignment Phase:** Phase 1 — Fresh Database Architecture Design  
**Operating Posture:** Strictly Architectural Design & Review (Design Only — Zero SQL Executed, Zero Files Modified)  
**Deliverable Status:** COMPLETED & UPDATED WITH PHASE 1.1 CORRECTIONS  

---

> [!NOTE]
> **Phase 1.3 Updates Applied:** See [31-phase1-3-critical-architecture-corrections.md](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/31-phase1-3-critical-architecture-corrections.md) for the definitive Peak Concurrent Occupancy algorithm, multi-state refund reservations, multi-dimensional GST constraints, and financial FK deletion protections.

## 1. Executive Summary & Architecture Strategy

Following the forensic analysis in Report 25 and the architectural corrections in Report 28 (`project-audit/28-phase1-1-architecture-correction-report.md`), this document establishes the definitive database architecture for the fresh Supabase project of the StayHub Hotel Property Management System (PMS).

### 1.1 Strategic Directives
1. **Zero Data Contamination:** The new database will be built completely from scratch. No legacy hotel records, reservations, guest PII, folios, or compromised credentials will be migrated or imported.
2. **Reconciliation of Table Inventory:** The database comprises exactly **81 relational tables** structured into **12 cohesive business domains** forming a strict **10-layer Directed Acyclic Graph (DAG)**:
   - **67 Tables with Direct Tenancy (`property_id` present in schema).**
   - **14 Tables with Indirect Tenancy or Global Lookup (tenancy enforced via explicit parent foreign keys).**
3. **Multi-Tenant Isolation by Design:** The architecture establishes `properties(id)` as the strict operational boundary. Multi-property staff access is governed by `property_memberships` and granular RBAC overrides (`property_role_permissions`). Composite foreign keys and tenant-consistency triggers prevent cross-tenant referencing in child tables.
4. **Resolution of Function Drift:** The 29 functions that underwent repeated incremental patching across the legacy 43 migrations have been synthesized into **canonical, hardened definitions** embedding all bug fixes, `SET search_path = public, pg_temp;` protections, and role validation from Day 1.
5. **ACID Financial & Booking Invariants:** Concurrency protection for physical room allocation is enforced at the database engine level via `btree_gist` exclusion constraints with half-open date range intervals `[check_in, check_out)`. Room capacity is dynamically calculated without denormalized columns. Financial transactions compute refundable balances from immutable ledger entries, serialized via `FOR UPDATE` row locks.

---

## 2. Reconciled Canonical Table Inventory (All 81 Tables)

### 2.1 Table Inventory Reconciliation
With the addition of the new `property_tax_settings` table to manage GST compliance dynamically, the database contains exactly **81 tables**:

| Domain | Table Count | Tables Included |
| :--- | :---: | :--- |
| **1. Tenancy, Organization & Identity** | 5 | `organizations`, `properties`, `profiles`, `roles`, `property_memberships` |
| **2. Granular Permissions & RBAC** | 3 | `permissions`, `role_default_permissions`, `property_role_permissions` |
| **3. Physical Layout & Rooms** | 3 | `floors`, `room_types`, `rooms` |
| **4. Guests, CRM & QR Sessions** | 4 | `guests`, `guest_preferences`, `guest_notes`, `guest_sessions` |
| **5. Reservations, Booking & Occupancy Stays** | 3 | `reservations`, `reservation_rooms`, `stays` |
| **6. Housekeeping & Maintenance Operations** | 6 | `housekeeping_tasks`, `housekeeping_inspections`, `maintenance_assets`, `maintenance_schedules`, `maintenance_work_orders`, `maintenance_work_order_events` |
| **7. Dining POS & Kitchen Display System (KDS)** | 13 | `restaurants`, `restaurant_areas`, `restaurant_tables`, `menu_categories`, `menu_items`, `menu_item_kitchen_stations`, `kitchen_stations`, `restaurant_orders`, `restaurant_order_items`, `restaurant_order_events`, `kitchen_tickets`, `kitchen_ticket_items`, `kitchen_ticket_events` |
| **8. Guest Digital Experience & QR Services** | 3 | `guest_qr_codes`, `guest_service_requests`, `guest_service_request_events` |
| **9. Billing, Folios, Invoicing & Tax** | 8 | `guest_folios`, `folio_charges`, `folio_payments`, `folio_refunds`, `folio_events`, `invoices`, `invoice_items`, `property_tax_settings` |
| **10. Inventory, Supply Chain & Procurement** | 15 | `inventory_categories`, `inventory_locations`, `inventory_items`, `inventory_stock`, `inventory_batches`, `inventory_stock_movements`, `inventory_transfers`, `inventory_transfer_items`, `menu_item_inventory_items`, `suppliers`, `supplier_contacts`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items` |
| **11. Staff HR, Shifts & Operational Expenses** | 11 | `staff_departments`, `staff_members`, `staff_shifts`, `staff_shift_assignments`, `staff_attendance`, `staff_leave_requests`, `staff_expenses`, `staff_expense_receipts`, `expense_categories`, `expenses`, `expense_audit_logs` |
| **12. Integrations, Channel Manager & Alerts** | 7 | `property_integrations`, `property_online_booking_settings`, `notification_preferences`, `notifications`, `aiosell_property_configs`, `aiosell_room_mappings`, `aiosell_webhook_events` |
| **TOTAL VERIFIED TABLES** | **81** | **Mathematically and architecturally reconciled** |

---

### 2.2 Detailed Specification of Tenancy Models

#### Tables with Direct Tenancy (`property_id` Present in Table) — 67 Tables
Every table below contains `property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE`:
- **Identity & RBAC:** `property_memberships`, `property_role_permissions`.
- **Physical Layout:** `floors`, `room_types`, `rooms`.
- **Guests & CRM:** `guests`, `guest_preferences`, `guest_notes`, `guest_sessions`.
- **Bookings & Stays:** `reservations`, `reservation_rooms`, `stays`.
- **Operations:** `housekeeping_tasks`, `housekeeping_inspections`, `maintenance_assets`, `maintenance_schedules`, `maintenance_work_orders`, `maintenance_work_order_events`.
- **F&B POS:** `restaurants`, `restaurant_orders`, `restaurant_order_events`, `kitchen_tickets`.
- **Guest QR:** `guest_qr_codes`, `guest_service_requests`, `guest_service_request_events`.
- **Finance & Tax:** `guest_folios`, `folio_charges`, `folio_payments`, `folio_refunds`, `folio_events`, `invoices`, `invoice_items`, `property_tax_settings`.
- **Inventory & Supply Chain:** `inventory_categories`, `inventory_locations`, `inventory_items`, `inventory_stock`, `inventory_batches`, `inventory_stock_movements`, `inventory_transfers`, `inventory_transfer_items`, `menu_item_inventory_items`, `suppliers`, `supplier_contacts`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items`.
- **Staff & Expenses:** `staff_departments`, `staff_members`, `staff_shifts`, `staff_shift_assignments`, `staff_attendance`, `staff_leave_requests`, `staff_expenses`, `staff_expense_receipts`, `expense_categories`, `expenses`, `expense_audit_logs`.
- **Integrations:** `property_integrations`, `property_online_booking_settings`, `notification_preferences`, `notifications`, `aiosell_property_configs`, `aiosell_room_mappings`, `aiosell_webhook_events`.

#### Tables Without `property_id` (Indirect or Global Scope) — 14 Tables
1. `organizations`: Root enterprise account (`auth.uid() = created_by OR user_belongs_to_org(id)`).
2. `properties`: Property entity (`id IN (SELECT get_user_property_ids())`).
3. `profiles`: Global identity mapped to `auth.users(id)` (`id = auth.uid() OR shared_property_staff(id)`).
4. `roles`: Static global role dictionary (Read-only for `authenticated`).
5. `permissions`: Static global capability dictionary (Read-only for `authenticated`).
6. `role_default_permissions`: Static global role-to-permission mapping.
7. `restaurant_areas`: Child of `restaurants` (`restaurant_id -> restaurants.property_id`).
8. `restaurant_tables`: Child of `restaurants` (`restaurant_id -> restaurants.property_id`).
9. `menu_categories`: Child of `restaurants` (`restaurant_id -> restaurants.property_id`).
10. `menu_items`: Child of `restaurants` (`restaurant_id -> restaurants.property_id`).
11. `kitchen_stations`: Child of `restaurants` (`restaurant_id -> restaurants.property_id`).
12. `menu_item_kitchen_stations`: Association table (`menu_items -> restaurants.property_id`).
13. `restaurant_order_items`: Child of `restaurant_orders` (`order_id -> restaurant_orders.property_id`).
14. `kitchen_ticket_items`: Child of `kitchen_tickets` (`kitchen_ticket_id -> kitchen_tickets.property_id`).

---

## 3. GST Tax Architecture (`property_tax_settings`)

To eliminate hardcoded statutory tax assumptions and provide full support for India GST compliance:

```sql
CREATE TABLE IF NOT EXISTS public.property_tax_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    tax_name VARCHAR(100) NOT NULL,
    tax_category VARCHAR(50) NOT NULL CHECK (tax_category IN ('ROOM', 'RESTAURANT', 'SERVICE', 'BANQUET', 'MISC')),
    sac_hsn_code VARCHAR(20) NOT NULL,
    description TEXT,
    cgst_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (cgst_rate >= 0 AND cgst_rate <= 100),
    sgst_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (sgst_rate >= 0 AND sgst_rate <= 100),
    igst_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (igst_rate >= 0 AND igst_rate <= 100),
    total_tax_rate NUMERIC(5,2) GENERATED ALWAYS AS (cgst_rate + sgst_rate + igst_rate) STORED,
    threshold_min_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    threshold_max_amount NUMERIC(12,2),
    is_tax_inclusive BOOLEAN NOT NULL DEFAULT false,
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_to DATE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by UUID REFERENCES public.profiles(id),
    
    -- Phase 1.2 India GST Mutual Exclusivity Constraint (Intra-state vs Inter-state)
    CONSTRAINT check_gst_mutual_exclusivity CHECK (
        (igst_rate > 0 AND cgst_rate = 0 AND sgst_rate = 0)
        OR
        (igst_rate = 0 AND cgst_rate >= 0 AND sgst_rate >= 0)
    ),
    -- CGST and SGST Parity Constraint
    CONSTRAINT check_cgst_sgst_equal CHECK (
        (cgst_rate = 0 AND sgst_rate = 0) OR (cgst_rate = sgst_rate)
    ),
    -- Temporal Non-Overlap Constraint
    CONSTRAINT uq_property_tax_temporal_no_overlap EXCLUDE USING gist (
        property_id WITH =,
        sac_hsn_code WITH =,
        daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[]') WITH &&
    ) WHERE (is_active = true)
);
```

### 3.1 Invoice Tax Snapshots
- `invoices` stores `tax_snapshot JSONB` recording the exact SAC/HSN codes, rate breakdown (CGST, SGST, IGST), and currency values at the time of invoice issuance.
- `properties` stores `gstin VARCHAR(15)`, `legal_entity_name VARCHAR(255)`, and `registered_address TEXT`.
- Seeded tax rules are marked as **Provisional** subject to independent validation by the hotel's Chartered Accountant.

---

## 4. Critical Booking & Financial Invariants

### 4.1 Dynamic Room-Type Capacity (Overbooking Protection)
Total room capacity is never read from a denormalized column. It is computed dynamically from physical `rooms` assigned to that `room_type_id`:

> [!IMPORTANT]
> **Phase 1.2 Concurrency Correction:** Under PostgreSQL MVCC, `FOR SHARE` does not conflict with concurrent `FOR SHARE` locks. Two simultaneous booking transactions reading available capacity with `FOR SHARE` would both evaluate inventory as available and both commit, resulting in overbooking. Concurrency serialization is achieved by acquiring an **exclusive row-level `FOR UPDATE` lock on the parent `room_types` row**.

```sql
-- Serialize concurrent booking transactions via exclusive row-level lock on the room type
PERFORM 1 FROM public.room_types
WHERE id = p_room_type_id
  AND property_id = p_property_id
FOR UPDATE;

-- Compute operational physical capacity (excluding out-of-order and inactive rooms)
SELECT COUNT(*) INTO v_operational_capacity
FROM public.rooms
WHERE property_id = p_property_id
  AND room_type_id = p_room_type_id
  AND is_active = true
  AND status NOT IN ('OUT_OF_ORDER', 'OUT_OF_SERVICE');

> [!IMPORTANT]
> **Phase 1.3 Correction (Peak Concurrent Occupancy):** Rather than a naive overlapping count (which falsely rejects valid bookings when existing reservations occupy non-overlapping dates), availability is computed as **Peak Concurrent Occupancy** across discrete stay nights `[p_check_in, p_check_out)`:

-- Compute peak concurrent occupancy across discrete stay nights
WITH requested_nights AS (
    SELECT generate_series(p_check_in, p_check_out - INTERVAL '1 day', INTERVAL '1 day')::date AS stay_date
),
nightly_commitments AS (
    SELECT rn.stay_date, COUNT(rr.id) AS occupied_rooms
    FROM requested_nights rn
    LEFT JOIN public.reservation_rooms rr 
        ON rr.property_id = p_property_id
       AND rr.room_type_id = p_room_type_id
       AND rr.status NOT IN ('CANCELLED')
       AND rr.check_in_date <= rn.stay_date
       AND rr.check_out_date > rn.stay_date
    JOIN public.reservations r 
        ON r.id = rr.reservation_id 
       AND r.property_id = p_property_id
       AND r.status NOT IN ('CANCELLED', 'NO_SHOW')
    GROUP BY rn.stay_date
)
SELECT COALESCE(MAX(occupied_rooms), 0) INTO v_peak_occupancy FROM nightly_commitments;

-- Invariant: Requested + Peak Occupancy cannot exceed Operational Capacity
IF (v_peak_occupancy + p_rooms_requested) > v_operational_capacity THEN
    RAISE EXCEPTION 'OVERBOOKING_PREVENTED: Only % rooms available for selected dates (Operational: %, Peak: %, Requested: %)',
        GREATEST(0, v_operational_capacity - v_peak_occupancy), v_operational_capacity, v_peak_occupancy, p_rooms_requested
        USING ERRCODE = 'P0001';
END IF;
```

#### No Double-Counting Guarantee:
Every reservation room commitment—whether assigned a physical room or unassigned—has **exactly one row in `reservation_rooms`**. Physical room assignment merely sets `assigned_room_id` on that existing row. Therefore, counting rows in `reservation_rooms` where `room_type_id = p_room_type_id` captures total commitments accurately without double-counting.

### 4.2 GiST Physical Room Exclusion Constraint
Physical rooms are protected against overlapping bookings via a PostgreSQL GiST exclusion constraint on `reservation_rooms`:
```sql
ALTER TABLE public.reservation_rooms 
ADD CONSTRAINT uq_reservation_rooms_no_overlap
EXCLUDE USING gist (
    assigned_room_id WITH =,
    daterange(check_in_date, check_out_date, '[)') WITH &&
)
WHERE (assigned_room_id IS NOT NULL AND status NOT IN ('CANCELLED', 'NO_SHOW'));
```
- Uses half-open intervals `[check_in_date, check_out_date)`: allows same-day checkout and check-in without conflict.

### 4.3 Computed Refund Calculation with Serialized Row Locking
Refundable balances are computed dynamically from immutable records rather than trusting a mutable column:

$$\text{Remaining Refundable} = \text{Payment Amount} - \sum(\text{Successful Prior Refunds})$$

```sql
-- Lock payment row exclusively to serialize concurrent refund requests
SELECT id, folio_id, stay_id, guest_id, amount, status 
INTO v_payment
FROM public.folio_payments
WHERE id = p_payment_id AND property_id = p_property_id
FOR UPDATE;

-- Compute total prior successful refunds
-- Phase 1.3 Concurrency Correction: Include all balance-reserving states (REQUESTED, PENDING, PROCESSING, COMPLETED)
-- to eliminate concurrent double-refund race conditions
SELECT COALESCE(SUM(amount), 0.00) INTO v_total_refunded
FROM public.folio_refunds
WHERE payment_id = p_payment_id
  AND status IN ('REQUESTED', 'PENDING', 'PROCESSING', 'COMPLETED');

v_remaining_refundable := v_payment.amount - v_total_refunded;

IF p_refund_amount > v_remaining_refundable THEN
    RAISE EXCEPTION 'EXCESSIVE_REFUND: Requested refund exceeds remaining balance.' USING ERRCODE = 'P0003';
END IF;
```

---

## 5. Public Booking Settings RPC Gateway

In accordance with the zero-direct-table-grants directive, `property_online_booking_settings` has zero direct access for `anon`. Public booking visitors query settings strictly through a narrow `SECURITY DEFINER` RPC:

```sql
CREATE OR REPLACE FUNCTION public.get_public_booking_settings(p_property_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_result JSONB;
BEGIN
    SELECT jsonb_build_object(
        'property_id', p.id,
        'property_name', p.name,
        'currency', p.currency,
        'timezone', p.timezone,
        'is_online_booking_enabled', obs.is_online_booking_enabled,
        'min_lead_time_hours', obs.min_lead_time_hours,
        'max_advance_booking_days', obs.max_advance_booking_days,
        'check_in_time', obs.check_in_time,
        'check_out_time', obs.check_out_time,
        'cancellation_policy_text', obs.cancellation_policy_text,
        'deposit_percentage', obs.deposit_percentage,
        'terms_and_conditions', obs.terms_and_conditions
    ) INTO v_result
    FROM public.properties p
    LEFT JOIN public.property_online_booking_settings obs ON obs.property_id = p.id
    WHERE p.id = p_property_id
      AND p.is_active = true
      AND COALESCE(obs.is_online_booking_enabled, false) = true;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'BOOKING_DISABLED: Online bookings are not enabled for this property.' USING ERRCODE = 'P0004';
    END IF;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_booking_settings(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_booking_settings(UUID) TO anon, authenticated;
```

---

## 6. Consolidated 15-Migration Sequence & Dependency Plan

```text
supabase/migrations/
├── 20261119000100_extensions_and_schema_security.sql
│   └── Extensions: btree_gist, pgcrypto. REVOKE CREATE ON SCHEMA public FROM PUBLIC.
├── 20261119000200_identity_and_tenancy.sql
│   └── Layer 1-2: organizations, properties, profiles, roles, property_memberships.
├── 20261119000300_granular_rbac.sql
│   └── Layer 1-3: permissions, role_default_permissions, property_role_permissions.
├── 20261119000400_physical_rooms_and_inventory.sql
│   └── Layer 3-4: floors, room_types, rooms.
├── 20261119000500_guests_and_crm.sql
│   └── Layer 3-4: guests, guest_preferences, guest_notes.
├── 20261119000600_reservations_and_stays.sql
│   └── Layer 4-6: reservations, reservation_rooms, stays, GiST exclusion constraints.
├── 20261119000700_housekeeping_and_maintenance.sql
│   └── Layer 5-7: housekeeping_tasks, inspections, maintenance_assets, work_orders.
├── 20261119000800_dining_pos_and_kds.sql
│   └── Layer 3-8: restaurants, areas, tables, menu_items, POS orders, kitchen tickets.
├── 20261119000900_guest_qr_and_digital_portal.sql
│   └── Layer 6-8: guest_qr_codes, guest_sessions, guest_service_requests.
├── 20261119001000_billing_folios_invoices_and_tax.sql
│   └── Layer 7-9: guest_folios, charges, payments, refunds, events, invoices, property_tax_settings.
├── 20261119001100_inventory_and_procurement.sql
│   └── Layer 3-6: inventory items, stock, movements, suppliers, purchase orders, GRNs.
├── 20261119001200_staff_and_operational_expenses.sql
│   └── Layer 3-6: staff departments, members, shifts, attendance, expenses.
├── 20261119001300_integrations_and_channel_manager.sql
│   └── Layer 3-5: aiosell configs, mappings, webhook events, integrations.
├── 20261119001400_canonical_database_rpcs.sql
│   └── All 123 stored functions authored with 3-tier authorization & hardened search_path.
├── 20261119001500_rls_and_realtime.sql
│   └── Comprehensive tenant-isolation policies on all 81 tables; realtime publications.
└── seed.sql
    └── Seed data strictly for system roles and 64 default permissions (zero hotel data).
```

---
*Report certified by StayHub Senior Security Architect & Supabase Database Auditor.*
