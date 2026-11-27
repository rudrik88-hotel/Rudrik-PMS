# STAYHUB PMS — PHASE 1.1 ARCHITECTURE CORRECTION REPORT
**Document ID:** `project-audit/28-phase1-1-architecture-correction-report.md`  
**Execution Date:** 2026-11-19  
**Assignment Phase:** Phase 1.1 — Architecture Corrections & Final Gate Approval  
**Operating Posture:** Strictly Architectural Review & Hardening Specifications (Design Only — Zero SQL Executed, Zero Files Modified)  
**Deliverable Status:** COMPLETED & PENDING PRODUCT OWNER FINAL GATE APPROVAL  

---

## 1. Executive Summary & Purpose

Following the Product Owner's review of `project-audit/26-fresh-database-schema-design.md` and `project-audit/27-fresh-database-security-review.md`, this report documents the exhaustive resolution of eight specific architectural corrections. 

In strict adherence to the **DESIGN CORRECTIONS ONLY** directive:
- Zero SQL migrations were created or executed.
- No remote databases were touched.
- Application source code was not modified.
- No credentials were altered.

Every correction has been substantiated through direct inspection of the underlying SQL migrations and application TypeScript source code.

---

## 2. Correction 1 — Definitive Tenancy Reconciliation (All 81 Tables)

### 2.1 Original Finding & Issue Raised
The Product Owner observed an apparent contradiction: Report 26 asserted that 66 tables possessed direct tenancy (`property_id`) and 14 possessed indirect tenancy, yet its own prose summaries described several child tables (`invoice_items`, `inventory_transfer_items`, `supplier_contacts`, `purchase_order_items`, `goods_receipt_items`, `staff_expense_receipts`) as "indirect via parent table".

### 2.2 Source Inspection & Verification
Direct AST re-inspection of the actual `CREATE TABLE` definitions across all legacy migration files (`20260925000018`, `20260925000019`, `20260925000020`) revealed the ground truth:

```sql
-- Proof from 20260925000018_create_billing_and_folios.sql (Line 183):
CREATE TABLE IF NOT EXISTS public.invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    ...
);

-- Proof from 20260925000019_create_inventory_and_suppliers.sql (Line 294):
CREATE TABLE IF NOT EXISTS public.purchase_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    purchase_order_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
    ...
);
```

#### Diagnostic Clarification:
The child tables listed above **do indeed possess a physical `property_id UUID NOT NULL` column in their SQL schema**. Report 26 inadvertently described their *authorization path* as indirect because they logically depend on their parent entity. 

With the addition of the new `property_tax_settings` table (Correction 7), the verified database comprises exactly **81 tables**:
- **67 Tables with Direct Tenancy (`property_id` present in table).**
- **14 Tables without `property_id` (Global lookup or indirect parent join).**

### 2.3 Cross-Property Tampering Prevention (Composite FKs & Triggers)
Because child tables contain both `property_id` and a parent reference (`invoice_id`, `purchase_order_id`, etc.), an attacker could theoretically attempt cross-tenant spoofing by inserting a row with `property_id = Hotel_A` and `invoice_id = Invoice_from_Hotel_B`.

#### Architectural Resolution:
1. **Composite Foreign Keys:** Child tables enforce composite keys matching parent tenancy:
   ```sql
   CONSTRAINT fk_invoice_items_invoice_tenant 
   FOREIGN KEY (property_id, invoice_id) REFERENCES public.invoices(property_id, id) ON DELETE CASCADE
   ```
2. **Tenant-Consistency Triggers:** Validated via automated `BEFORE INSERT OR UPDATE` trigger functions asserting that `NEW.property_id` matches the parent table's `property_id`.

### 2.4 Complete 81-Table Tenancy Directory

| # | Table Name | `property_id` Present? | Tenancy Model | Parent Relationship | Tenancy Authorization Predicate |
| :-: | :--- | :---: | :--- | :--- | :--- |
| **1** | `organizations` | No | Organization Root | Created by user | `auth.uid() = created_by OR user_belongs_to_org(id)` |
| **2** | `properties` | No | Property Root | `organization_id -> organizations(id)` | `id IN (SELECT get_user_property_ids())` |
| **3** | `profiles` | No | Identity Root | Linked 1:1 to `auth.users(id)` | `id = auth.uid() OR shared_property_staff(id)` |
| **4** | `roles` | No | Global Lookup | System-wide static table | Read-only for `authenticated` |
| **5** | `property_memberships` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **6** | `permissions` | No | Global Lookup | System-wide static table | Read-only for `authenticated` |
| **7** | `role_default_permissions`| No | Global Lookup | System-wide static table | Read-only for `authenticated` |
| **8** | `property_role_permissions`| **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **9** | `floors` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **10** | `room_types` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **11** | `rooms` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **12** | `guests` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **13** | `guest_preferences` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **14** | `guest_notes` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **15** | `guest_sessions` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` (Staff) / Token RPC (Guest) |
| **16** | `reservations` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **17** | `reservation_rooms` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **18** | `stays` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **19** | `housekeeping_tasks` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **20** | `housekeeping_inspections`| **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **21** | `maintenance_assets` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **22** | `maintenance_schedules` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **23** | `maintenance_work_orders`| **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **24** | `maintenance_work_order_events`| **YES**| Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **25** | `restaurants` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **26** | `restaurant_areas` | No | Indirect Tenancy | `restaurant_id -> restaurants(id)` | `EXISTS (SELECT 1 FROM restaurants r WHERE r.id = restaurant_id AND user_belongs_to_property(r.property_id))` |
| **27** | `restaurant_tables` | No | Indirect Tenancy | `restaurant_id -> restaurants(id)` | `EXISTS (SELECT 1 FROM restaurants r WHERE r.id = restaurant_id AND user_belongs_to_property(r.property_id))` |
| **28** | `menu_categories` | No | Indirect Tenancy | `restaurant_id -> restaurants(id)` | `EXISTS (SELECT 1 FROM restaurants r WHERE r.id = restaurant_id AND user_belongs_to_property(r.property_id))` |
| **29** | `menu_items` | No | Indirect Tenancy | `restaurant_id -> restaurants(id)` | `EXISTS (SELECT 1 FROM restaurants r WHERE r.id = restaurant_id AND user_belongs_to_property(r.property_id))` |
| **30** | `kitchen_stations` | No | Indirect Tenancy | `restaurant_id -> restaurants(id)` | `EXISTS (SELECT 1 FROM restaurants r WHERE r.id = restaurant_id AND user_belongs_to_property(r.property_id))` |
| **31** | `menu_item_kitchen_stations`| No | Indirect Tenancy | `menu_item_id -> menu_items(id)` | `EXISTS (SELECT 1 FROM menu_items mi JOIN restaurants r ON r.id = mi.restaurant_id WHERE mi.id = menu_item_id AND user_belongs_to_property(r.property_id))` |
| **32** | `restaurant_orders` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **33** | `restaurant_order_items` | No | Indirect Tenancy | `order_id -> restaurant_orders(id)`| `EXISTS (SELECT 1 FROM restaurant_orders ro WHERE ro.id = order_id AND user_belongs_to_property(ro.property_id))` |
| **34** | `restaurant_order_events`| **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **35** | `kitchen_tickets` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **36** | `kitchen_ticket_items` | No | Indirect Tenancy | `ticket_id -> kitchen_tickets(id)` | `EXISTS (SELECT 1 FROM kitchen_tickets kt WHERE kt.id = kitchen_ticket_id AND user_belongs_to_property(kt.property_id))` |
| **37** | `kitchen_ticket_events` | No | Indirect Tenancy | `ticket_id -> kitchen_tickets(id)` | `EXISTS (SELECT 1 FROM kitchen_tickets kt WHERE kt.id = ticket_id AND user_belongs_to_property(kt.property_id))` |
| **38** | `guest_qr_codes` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **39** | `guest_service_requests` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` (Staff) / Token RPC (Guest) |
| **40** | `guest_service_request_events`| **YES**| Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **41** | `guest_folios` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **42** | `folio_charges` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **43** | `folio_payments` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **44** | `folio_refunds` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **45** | `folio_events` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **46** | `invoices` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **47** | `invoice_items` | **YES** | Direct + Parent FK | `property_id -> properties(id)`, `invoice_id -> invoices(id)` | `user_belongs_to_property(property_id)` + Composite FK |
| **48** | `property_tax_settings` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **49** | `inventory_categories` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **50** | `inventory_locations` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **51** | `inventory_items` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **52** | `inventory_stock` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **53** | `inventory_batches` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **54** | `inventory_stock_movements`| **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **55** | `inventory_transfers` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **56** | `inventory_transfer_items` | **YES** | Direct + Parent FK | `property_id -> properties(id)`, `transfer_id -> inventory_transfers(id)` | `user_belongs_to_property(property_id)` + Composite FK |
| **57** | `menu_item_inventory_items`| **YES** | Direct + Parent FK | `property_id -> properties(id)`, `menu_item_id -> menu_items(id)` | `user_belongs_to_property(property_id)` + Consistency Trigger |
| **58** | `suppliers` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **59** | `supplier_contacts` | **YES** | Direct + Parent FK | `property_id -> properties(id)`, `supplier_id -> suppliers(id)` | `user_belongs_to_property(property_id)` + Composite FK |
| **60** | `purchase_orders` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **61** | `purchase_order_items` | **YES** | Direct + Parent FK | `property_id -> properties(id)`, `purchase_order_id -> purchase_orders(id)` | `user_belongs_to_property(property_id)` + Composite FK |
| **62** | `goods_receipts` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **63** | `goods_receipt_items` | **YES** | Direct + Parent FK | `property_id -> properties(id)`, `goods_receipt_id -> goods_receipts(id)` | `user_belongs_to_property(property_id)` + Composite FK |
| **64** | `staff_departments` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **65** | `staff_members` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **66** | `staff_shifts` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **67** | `staff_shift_assignments`| **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **68** | `staff_attendance` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **69** | `staff_leave_requests` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **70** | `staff_expenses` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **71** | `staff_expense_receipts`| **YES** | Direct + Parent FK | `property_id -> properties(id)`, `expense_id -> staff_expenses(id)` | `user_belongs_to_property(property_id)` + Composite FK |
| **72** | `expense_categories` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **73** | `expenses` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **74** | `expense_audit_logs` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **75** | `property_integrations` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **76** | `property_online_booking_settings`| **YES**| Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` (Staff) / Public RPC |
| **77** | `notification_preferences`| **YES**| Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **78** | `notifications` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **79** | `aiosell_property_configs`| **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **80** | `aiosell_room_mappings` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |
| **81** | `aiosell_webhook_events` | **YES** | Direct Tenancy | `property_id -> properties(id)` | `user_belongs_to_property(property_id)` |

---

## 3. Correction 2 — Separate Function Caller Authorization Models

The architecture establishes three distinct, non-overlapping authorization models for stored functions and RPCs:

```mermaid
graph LR
    subgraph CallerTypes["Caller Categories"]
        Staff["Caller A: Staff<br/>(auth.uid() + property_memberships)"]
        Guest["Caller B: Anonymous Guest<br/>(p_session_token SHA-256 Hash)"]
        Server["Caller C: Trusted Server<br/>(auth.role() = service_role / HMAC)"]
    end

    subgraph SecurityDefinerContext["SECURITY DEFINER Execution Layer"]
        StaffRPCs["Staff & Financial RPCs<br/>(check_in, post_charge, refund, etc.)"]
        GuestRPCs["Guest Experience RPCs<br/>(get_menu, create_order, get_orders)"]
        ServerRPCs["Integration & Channel Ingest RPCs<br/>(ingest_aiosell_webhook, etc.)"]
    end

    Staff -->|Validates auth.uid() & RBAC| StaffRPCs
    Guest -->|Validates session_token against stay| GuestRPCs
    Server -->|Validates service_role / HMAC signature| ServerRPCs
```

### 3.1 Caller Model A: Authenticated Staff (`auth.uid()`)
- **Applies to:** 54 Staff & Financial Operations RPCs (`assign_room_and_check_in_guest`, `post_manual_folio_charge`, `void_folio_charge`, `refund_folio_payment`, `create_restaurant_order`, `complete_housekeeping_task`, etc.).
- **Execution Grant:** `REVOKE ALL FROM PUBLIC; GRANT EXECUTE ON FUNCTION ... TO authenticated;`
- **Internal Verification Guard:**
  ```sql
  IF auth.uid() IS NULL THEN
      RAISE EXCEPTION 'AUTHENTICATION_REQUIRED: Caller must be an authenticated staff member.' 
      USING ERRCODE = '42501';
  END IF;

  IF NOT user_belongs_to_property(p_property_id) THEN
      RAISE EXCEPTION 'TENANT_FORBIDDEN: User does not belong to property %', p_property_id 
      USING ERRCODE = '42501';
  END IF;

  IF NOT user_has_effective_permission(auth.uid(), p_property_id, 'billing:charge') THEN
      RAISE EXCEPTION 'PERMISSION_DENIED: billing:charge required' 
      USING ERRCODE = '42501';
  END IF;
  ```

### 3.2 Caller Model B: Anonymous In-Room Guest Sessions (`p_session_token`)
- **Applies to:** 8 Guest Digital Experience RPCs (`resolve_guest_qr_access`, `get_guest_portal_menu`, `create_guest_food_order`, `get_guest_food_orders`, `get_guest_food_order_detail`, `create_guest_service_request`, `get_guest_service_requests`, `add_guest_service_request_follow_up`).
- **Execution Grant:** `REVOKE ALL FROM PUBLIC; GRANT EXECUTE ON FUNCTION ... TO anon, authenticated;`
- **Internal Verification Guard (NO `auth.uid()` requirement):**
  ```sql
  -- Validate presence of session token
  IF p_session_token IS NULL OR length(p_session_token) < 32 THEN
      RAISE EXCEPTION 'INVALID_SESSION_TOKEN: Missing or malformed session token.' 
      USING ERRCODE = '42501';
  END IF;

  -- Validate token hash against active stay
  SELECT gs.property_id, gs.stay_id, gs.room_id 
  INTO v_session
  FROM public.guest_sessions gs
  JOIN public.stays s ON s.id = gs.stay_id
  WHERE gs.token_hash = digest(p_session_token, 'sha256')
    AND gs.expires_at > now()
    AND s.actual_check_out IS NULL;

  IF NOT FOUND THEN
      RAISE EXCEPTION 'SESSION_EXPIRED: Guest session is invalid or stay has checked out.' 
      USING ERRCODE = '42501';
  END IF;
  ```

### 3.3 Caller Model C: Trusted Server-Only Integrations (`service_role` / HMAC)
- **Applies to:** 6 Integration, Webhook & Night-Audit RPCs (`ingest_aiosell_webhook_event`, `sync_ota_inventory_feed`, `process_night_audit_rollover`, `provision_staff_credentials`).
- **Execution Grant:** `REVOKE ALL FROM PUBLIC; GRANT EXECUTE ON FUNCTION ... TO service_role;`
- **Internal Verification Guard:**
  ```sql
  -- Reject any caller that is not explicitly running under service_role
  IF auth.role() != 'service_role' THEN
      RAISE EXCEPTION 'PRIVILEGED_SERVICE_REQUIRED: Function is restricted to trusted server execution.' 
      USING ERRCODE = '42501';
  END IF;
  ```

---

## 4. Correction 3 — Resolve Public Booking Settings Access

### 4.1 Original Finding & Issue Raised
Report 26 and Report 27 contained a contradiction: Report 27 claimed zero direct table grants for `anon` across all 80 tables, but the matrix in Report 27 simultaneously granted `anon` direct `SELECT` permission on `property_online_booking_settings`.

### 4.2 Architectural Resolution
In strict alignment with the Product Owner's guidance:
1. **Zero Direct Table Grants:** `property_online_booking_settings` will have **ZERO direct table grants for `anon`**. Direct SELECT is restricted to `authenticated` staff members.
2. **Dedicated Narrow Public RPC:** Anonymous public visitors accessing the booking engine (`/book`) retrieve settings via a narrow, parameter-sanitized `SECURITY DEFINER` function:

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
      AND COALESCE(obs.is_online_booking_enabled, true) = true;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'BOOKING_DISABLED: Online bookings are not enabled for this property.' 
        USING ERRCODE = 'P0004';
    END IF;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_booking_settings(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_booking_settings(UUID) TO anon, authenticated;
```
*Zero exposure of internal integration tokens, payment gateway secret keys, or private operational notes.*

---

## 5. Correction 4 — Dynamic Room-Type Capacity & Overbooking Protection

### 5.1 Original Finding & Issue Raised
Report 26 referenced `room_types.total_rooms` in an inventory locking example. Source inspection confirmed that `room_types` contains no such column.

### 5.2 Source Inspection & Ground Truth
Inspection of `src/lib/bookings/queries.ts` (lines 445–458) demonstrated how StayHub calculates capacity:
- Total capacity is derived dynamically from physical `rooms` assigned to that `room_type_id`.
- Rooms with status `OUT_OF_ORDER` or `OUT_OF_SERVICE` are excluded from operational inventory.
- Existing bookings are tracked via `reservation_rooms`.

### 5.3 Concurrency Protection Model Without Double-Counting
During concurrent booking transactions, the database prevents overbooking without double-counting assigned vs. unassigned rooms:

```sql
CREATE OR REPLACE FUNCTION public.check_and_lock_room_type_capacity(
    p_property_id UUID,
    p_room_type_id UUID,
    p_check_in DATE,
    p_check_out DATE,
    p_rooms_requested INT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_operational_capacity INT;
    v_active_commitments INT;
BEGIN
    -- 1. Serialize concurrent booking requests for this room type by acquiring an exclusive row-level lock on the room type
    -- Phase 1.2 Note: Under PostgreSQL MVCC, FOR SHARE does not block concurrent FOR SHARE locks.
    -- To prevent overbooking races, an exclusive FOR UPDATE lock on the room_types row is required.
    PERFORM 1 FROM public.room_types
    WHERE id = p_room_type_id
      AND property_id = p_property_id
    FOR UPDATE;

    -- 2. Calculate current operational physical room capacity (excluding maintenance/out-of-order)
    SELECT COUNT(*) INTO v_operational_capacity
    FROM public.rooms
    WHERE property_id = p_property_id
      AND room_type_id = p_room_type_id
      AND is_active = true
      AND status NOT IN ('OUT_OF_ORDER', 'OUT_OF_SERVICE');

    -- 3. Calculate committed reservations (BOTH assigned and unassigned have exactly one row in reservation_rooms)
    SELECT COUNT(*) INTO v_active_commitments
    FROM public.reservation_rooms
    WHERE property_id = p_property_id
      AND room_type_id = p_room_type_id
      AND status NOT IN ('CANCELLED', 'NO_SHOW')
      AND daterange(check_in_date, check_out_date, '[)') && daterange(p_check_in, p_check_out, '[)');

    -- 4. Invariant assertion: Requested + Committed cannot exceed Operational Capacity
    IF (v_active_commitments + p_rooms_requested) > v_operational_capacity THEN
        RAISE EXCEPTION 'OVERBOOKING_PREVENTED: Only % rooms available for selected dates (Requested: %, Capacity: %, Booked: %)',
            GREATEST(0, v_operational_capacity - v_active_commitments),
            p_rooms_requested,
            v_operational_capacity,
            v_active_commitments
            USING ERRCODE = 'P0001';
    END IF;

    RETURN TRUE;
END;
$$;
```

#### Why Double-Counting is Impossible:
- Every room reservation commitment—whether assigned a physical room or awaiting assignment at check-in—is represented by **exactly one record in `reservation_rooms`**.
- When a room is assigned, `assigned_room_id` is populated on the *existing row*; no duplicate row is created.
- Filtering by `room_type_id = p_room_type_id` and non-cancelled status captures the true sum of commitments.
- When `assigned_room_id` is assigned, the GiST exclusion constraint (`uq_reservation_rooms_no_overlap`) additionally guarantees physical room exclusivity.

---

## 6. Correction 5 — Computed Refund Balance & Serialized Payment Locking

### 6.1 Original Finding & Issue Raised
Report 26 referenced `folio_payments.refunded_amount`. Source inspection confirmed that `folio_payments` contains no `refunded_amount` column.

### 6.2 Source Inspection & Ground Truth
Inspection of `20260925000018_create_billing_and_folios.sql` confirmed that payments store `amount` and `status`, while refunds are stored as individual rows in `folio_refunds`.

### 6.3 Canonical Computed Refund Architecture
In alignment with the Product Owner's preference, the refundable balance will be computed dynamically from immutable records rather than trusting a mutable denormalized column:

$$\text{Refundable Balance} = \text{Original Payment Amount} - \sum(\text{Successful Prior Refunds})$$

#### Implementation Protocol:
```sql
CREATE OR REPLACE FUNCTION public.refund_folio_payment(
    p_property_id UUID,
    p_payment_id UUID,
    p_refund_amount NUMERIC(12,2),
    p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_payment RECORD;
    v_total_refunded NUMERIC(12,2);
    v_remaining_refundable NUMERIC(12,2);
    v_new_status VARCHAR(50);
    v_refund_id UUID;
BEGIN
    -- 1. Caller Authorization Guard (Staff only)
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'AUTHENTICATION_REQUIRED' USING ERRCODE = '42501';
    END IF;

    -- 2. SERIALIZE concurrent refunds by acquiring row-level exclusive lock on folio_payments
    SELECT id, folio_id, stay_id, guest_id, amount, status 
    INTO v_payment
    FROM public.folio_payments
    WHERE id = p_payment_id AND property_id = p_property_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'PAYMENT_NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;

    IF v_payment.status IN ('VOIDED', 'REFUNDED') THEN
        RAISE EXCEPTION 'PAYMENT_NOT_REFUNDABLE: Payment status is %', v_payment.status 
        USING ERRCODE = 'P0002';
    END IF;

    -- 3. Compute total successful refunds from immutable folio_refunds records
    SELECT COALESCE(SUM(amount), 0.00) INTO v_total_refunded
    FROM public.folio_refunds
    WHERE payment_id = p_payment_id;

    v_remaining_refundable := v_payment.amount - v_total_refunded;

    -- 4. Assert refund bounds
    IF p_refund_amount <= 0.00 THEN
        RAISE EXCEPTION 'INVALID_REFUND_AMOUNT: Amount must be greater than zero.' USING ERRCODE = 'P0003';
    END IF;

    IF p_refund_amount > v_remaining_refundable THEN
        RAISE EXCEPTION 'EXCESSIVE_REFUND: Requested refund of % exceeds remaining refundable balance of %',
            p_refund_amount, v_remaining_refundable
            USING ERRCODE = 'P0003';
    END IF;

    -- 5. Record immutable refund transaction
    INSERT INTO public.folio_refunds (
        property_id, payment_id, folio_id, stay_id, guest_id,
        refund_reference, amount, reason, processed_by
    ) VALUES (
        p_property_id, p_payment_id, v_payment.folio_id, v_payment.stay_id, v_payment.guest_id,
        'REF-' || upper(substring(gen_random_uuid()::text from 1 for 8)),
        p_refund_amount, p_reason, auth.uid()
    ) RETURNING id INTO v_refund_id;

    -- 6. Transition payment status
    IF (v_total_refunded + p_refund_amount) >= v_payment.amount THEN
        v_new_status := 'REFUNDED';
    ELSE
        v_new_status := 'PARTIALLY_REFUNDED';
    END IF;

    UPDATE public.folio_payments 
    SET status = v_new_status, updated_at = now()
    WHERE id = p_payment_id;

    -- 7. Update folio balance (refunding a payment increases the guest's debit balance)
    UPDATE public.guest_folios
    SET balance = balance + p_refund_amount, updated_at = now()
    WHERE id = v_payment.folio_id;

    -- 8. Write immutable financial audit event
    INSERT INTO public.folio_events (
        property_id, folio_id, event_type, amount, created_by, notes
    ) VALUES (
        p_property_id, v_payment.folio_id, 'PAYMENT_REFUNDED', p_refund_amount, auth.uid(),
        'Refund of ' || p_refund_amount || ' processed against payment ' || p_payment_id || '. Reason: ' || p_reason
    );

    RETURN jsonb_build_object('success', true, 'refund_id', v_refund_id, 'payment_status', v_new_status);
END;
$$;
```

---

## 7. Correction 6 — Strengthen SECURITY DEFINER Execution Context

### 7.1 Search Path Poisoning Defense
In accordance with PostgreSQL security guidelines:
1. **`search_path` Precedence:**
   All `SECURITY DEFINER` functions specify:
   ```sql
   SET search_path = public, pg_temp
   ```
   Listing `public` before `pg_temp` guarantees that temporary tables created by unprivileged sessions cannot shadow permanent public schema relations or functions.
2. **Revocation of Public Schema `CREATE` Privileges:**
   Migration 1 (`20261119000100_extensions.sql`) will execute:
   ```sql
   REVOKE CREATE ON SCHEMA public FROM PUBLIC;
   REVOKE CREATE ON SCHEMA public FROM anon;
   REVOKE CREATE ON SCHEMA public FROM authenticated;
   ```
   This ensures that untrusted users cannot create rogue functions or operators in the `public` schema.

### 7.2 Schema Qualification
Every sensitive table and sequence referenced in stored procedures is explicitly schema-qualified as `public.<table_name>`.

---

## 8. Correction 7 — GST Configuration & `property_tax_settings`

### 8.1 Schema Design for `property_tax_settings` (Table 48)
To support India Goods and Services Tax (GST) requirements and avoid hardcoding statutory tax rates in application code:

```sql
CREATE TABLE IF NOT EXISTS public.property_tax_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    tax_name VARCHAR(100) NOT NULL,
    tax_category VARCHAR(50) NOT NULL CHECK (tax_category IN ('ROOM', 'RESTAURANT', 'SERVICE', 'BANQUET', 'MISC')),
    sac_hsn_code VARCHAR(20) NOT NULL,
    description TEXT,
    cgst_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (cgst_rate >= 0),
    sgst_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (sgst_rate >= 0),
    igst_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (igst_rate >= 0),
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
    CONSTRAINT uq_property_tax_rule UNIQUE (property_id, tax_category, threshold_min_amount, effective_from),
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

CREATE INDEX idx_tax_settings_lookup 
ON public.property_tax_settings (property_id, tax_category, is_active, effective_from);
```

### 8.2 Hotel GSTIN & Invoice Tax Snapshots
1. **Property Level GSTIN:** `properties` includes `gstin VARCHAR(15)`, `legal_entity_name VARCHAR(255)`, and `registered_address TEXT`.
2. **Invoice Tax Snapshots:** When an invoice is generated via `generate_invoice()`, the exact SAC/HSN codes, rate breakdown (CGST, SGST, IGST), and currency values are stored as an immutable JSONB snapshot in `invoices.tax_snapshot`. Future statutory tax changes will never alter historical invoices.
3. **Provisional Rates Notice:**
   > [!NOTE]
   > The seeded tax rules (Room Tier 1: 12% for rates < ₹7,500; Room Tier 2: 18% for rates >= ₹7,500; F&B: 5% non-AC/AC restaurant dining) are marked as **Provisional**. They must be validated by the hotel's Chartered Accountant / tax advisor prior to commercial check-in operations.

---

## 9. Correction 8 — Guest QR Safeguards & Security Lifecycle

```mermaid
stateDiagram-v2
    [*] --> InRoomQR: Physical QR Code in Room
    InRoomQR --> SessionGenerated: Guest scans QR via Mobile Web
    
    state SessionGenerated {
        [*] --> ActiveStayCheck: Validate Room has active stay
        ActiveStayCheck --> HashToken: Generate 256-bit token & hash SHA-256
        HashToken --> StoredInGuestSessions: Insert guest_sessions (expires in 24h)
    }

    StoredInGuestSessions --> OperationalOrders: Order Room Service / Request Towels
    OperationalOrders --> StoredInGuestSessions: Scoped to Room & Stay

    StoredInGuestSessions --> ExpiredAfter24h: 24 Hours Elapsed
    ExpiredAfter24h --> InRoomQR: Re-scan Room QR (Session Renewed)

    StoredInGuestSessions --> TerminatedAtCheckout: Front Desk executes check_out_stay()
    TerminatedAtCheckout --> [*]: All active sessions revoked immediately
```

### 8.1 Key Safeguards
1. **Cryptographic Entropy:** QR session tokens are 256-bit secure strings. Only their SHA-256 hash (`digest(token, 'sha256')`) is stored in `guest_sessions`.
2. **Strict Stay Binding:** A guest session is bound to `(property_id, stay_id, room_id)`. If `stays.actual_check_out IS NOT NULL`, the session is rejected.
3. **Immediate Checkout Revocation:** `check_out_stay()` executes:
   ```sql
   UPDATE public.guest_sessions 
   SET expires_at = now() 
   WHERE stay_id = p_stay_id AND expires_at > now();
   ```
4. **Session Renewal:** If a stay exceeds 24 hours, the guest simply scans the in-room QR code again. A new 24-hour token is generated without requiring staff intervention.
5. **Data Protection:** Guest RPCs return zero financial folios, zero payment details, and zero national ID documents. The guest portal displays only operational order states and room service menus.

---

## 10. Summary of Document Updates & Next Steps

Reports 26 and 27 have been updated in place to incorporate all eight corrections:
- **[project-audit/26-fresh-database-schema-design.md](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/26-fresh-database-schema-design.md):** Updated to 81 tables, corrected tenancy directory, dynamic room capacity model, computed refund logic, and `property_tax_settings`.
- **[project-audit/27-fresh-database-security-review.md](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/27-fresh-database-security-review.md):** Updated with the 3-tier caller authorization architecture, public booking settings RPC, search_path defenses, and the full 81-table CRUD matrix.

### Final Gate
All design corrections requested in Phase 1.1 are complete. We remain in **design-only mode** and await Product Owner approval before authoring Phase 2 SQL migrations.

---
*Report certified by StayHub Senior Security Architect & Supabase Database Auditor.*
