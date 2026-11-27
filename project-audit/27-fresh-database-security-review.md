# STAYHUB PMS — FRESH DATABASE SECURITY & AUTHORIZATION REVIEW
**Document ID:** `project-audit/27-fresh-database-security-review.md`  
**Execution Date:** 2026-11-19 (Updated in Phase 1.1)  
**Assignment Phase:** Phase 1 — Security Review & Access Control Architecture  
**Operating Posture:** Strictly Architectural Review & Hardening Specifications (Design Only — Zero Credentials Altered)  
**Deliverable Status:** COMPLETED & UPDATED WITH PHASE 1.1 CORRECTIONS  

---

> [!NOTE]
> **Phase 1.3 Security Updates Applied:** See [31-phase1-3-critical-architecture-corrections.md](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/31-phase1-3-critical-architecture-corrections.md) for reconciled 123-function classification matrix, multi-state refund reservations, and financial ledger ON DELETE RESTRICT safeguards.

## 1. Executive Security Summary & Multi-Tenant Threat Model

This security architecture review establishes the definitive security posture for the fresh StayHub database rebuild. It incorporates all eight Phase 1.1 corrections, establishing defense-in-depth across authentication, authorization, database-level privilege separation, and runtime execution.

### 1.1 Core Security Principles for Fresh Rebuild
1. **Absolute Default-Deny Access Posture:**
   - Every single one of the **81 tables** enforces `ENABLE ROW LEVEL SECURITY`.
   - The public/anonymous PostgreSQL role (`anon`) possesses **ZERO direct table grants** across all 81 tables. No exceptions.
   - Legitimate authenticated staff access is granted strictly through verified property memberships (`user_belongs_to_property(property_id)`).
2. **Dedicated 3-Tier Caller Authorization Architecture:**
   - **Caller A (Staff):** Authenticated via `auth.uid()`, scoped to `property_memberships`, guarded by 64 granular RBAC permissions.
   - **Caller B (Guest):** Anonymous in-room sessions authenticated via SHA-256 session token hashes (`p_session_token`) bound to active stays. Zero `auth.uid()` requirement.
   - **Caller C (Server):** Trusted server-side operations guarded by `auth.role() = 'service_role'` or HMAC signature verification.
3. **Hardened `SECURITY DEFINER` Execution Context:**
   - All elevated procedures enforce `SET search_path = public, pg_temp;`.
   - `REVOKE CREATE ON SCHEMA public FROM PUBLIC;` prevents unprivileged users from injecting malicious objects or operators into the search path.
   - Execution privileges are revoked from `PUBLIC` and granted strictly to the tailored role for that function.
4. **Public Booking & Guest Portal Isolation:**
   - Public booking settings are retrieved via the dedicated RPC `get_public_booking_settings(p_property_id)`, completely shielding internal settings and credentials from direct table queries.
   - Guest QR sessions expire after 24 hours, are renewable by re-scanning the physical room QR, and are revoked immediately upon checkout.

---

## 2. Table-by-Table Comprehensive CRUD Authorization Matrix (All 81 Tables)

> [!IMPORTANT]
> **Strict Rule:** `anon` has **ZERO direct table access** across all 81 tables. All public and guest interactions are mediated through secured, narrow RPCs.

| # | Table Name | Tenancy Predicate | SELECT | INSERT | UPDATE | DELETE | anon Allowed? | authenticated Allowed? |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| **1** | `organizations` | `auth.uid() = created_by OR user_belongs_to_org()` | Org Members | Super Admin | Super Admin / Owner | Prohibited | **NO** | Yes (Scoped) |
| **2** | `properties` | `id IN (SELECT get_user_property_ids())` | Assigned Staff | Super Admin / Owner | GM / Owner | Super Admin | **NO** | Yes (Scoped) |
| **3** | `profiles` | `id = auth.uid() OR shared_property_staff()` | Assigned Staff | Auth Trigger | Self (Own Profile) | Super Admin | **NO** | Yes (Scoped) |
| **4** | `roles` | Global Lookup | Authenticated | Prohibited | Prohibited | Prohibited | **NO** | Yes (Read Only) |
| **5** | `property_memberships` | `user_belongs_to_property(property_id)` | Property Staff | GM / Owner | GM / Owner | GM / Owner | **NO** | Yes (Scoped) |
| **6** | `permissions` | Global Lookup | Authenticated | Prohibited | Prohibited | Prohibited | **NO** | Yes (Read Only) |
| **7** | `role_default_permissions` | Global Lookup | Authenticated | Prohibited | Prohibited | Prohibited | **NO** | Yes (Read Only) |
| **8** | `property_role_permissions` | `user_belongs_to_property(property_id)` | Property Staff | GM / Owner | GM / Owner | GM / Owner | **NO** | Yes (Scoped) |
| **9** | `floors` | `user_belongs_to_property(property_id)` | Property Staff | GM / Front Office | GM / Front Office | GM / Owner | **NO** | Yes (Scoped) |
| **10** | `room_types` | `user_belongs_to_property(property_id)` | Property Staff | GM / Revenue Mgr | GM / Revenue Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **11** | `rooms` | `user_belongs_to_property(property_id)` | Property Staff | GM / Front Office | Front Desk / Housekeeping | GM / Owner | **NO** | Yes (Scoped) |
| **12** | `guests` | `user_belongs_to_property(property_id)` | Front Desk / GM | Front Desk / Staff | Front Desk / Staff | Prohibited | **NO** | Yes (Scoped) |
| **13** | `guest_preferences` | `user_belongs_to_property(property_id)` | Property Staff | Front Desk / Staff | Front Desk / Staff | Staff / GM | **NO** | Yes (Scoped) |
| **14** | `guest_notes` | `user_belongs_to_property(property_id)` | Property Staff | Front Desk / Staff | Author / GM | GM / Owner | **NO** | Yes (Scoped) |
| **15** | `guest_sessions` | `user_belongs_to_property(property_id)` | Staff / System | RPC Gateway Only | RPC Gateway Only | Auto-Expire RPC | **NO** | Yes (RPC) |
| **16** | `reservations` | `user_belongs_to_property(property_id)` | Front Desk / GM | Front Desk / Booking | Front Desk / GM | Prohibited (Cancel only) | **NO** | Yes (Scoped) |
| **17** | `reservation_rooms` | `user_belongs_to_property(property_id)` | Front Desk / GM | Front Desk / Booking | Front Desk / GM | Prohibited | **NO** | Yes (Scoped) |
| **18** | `stays` | `user_belongs_to_property(property_id)` | Front Desk / Staff | Check-In RPC | Front Desk / Staff | Prohibited | **NO** | Yes (Scoped) |
| **19** | `housekeeping_tasks` | `user_belongs_to_property(property_id)` | Housekeeping / Staff | Supervisors / Auto | Assigned Maid / Super | GM / Owner | **NO** | Yes (Scoped) |
| **20** | `housekeeping_inspections` | `user_belongs_to_property(property_id)` | Housekeeping / Staff | Supervisors | Supervisors | Prohibited | **NO** | Yes (Scoped) |
| **21** | `maintenance_assets` | `user_belongs_to_property(property_id)` | Maintenance / Staff | Maintenance Mgr | Maintenance Staff | GM / Owner | **NO** | Yes (Scoped) |
| **22** | `maintenance_schedules` | `user_belongs_to_property(property_id)` | Maintenance / Staff | Maintenance Mgr | Maintenance Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **23** | `maintenance_work_orders` | `user_belongs_to_property(property_id)` | Maintenance / Staff | All Staff | Assigned Tech / Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **24** | `maintenance_work_order_events`| `user_belongs_to_property(property_id)` | Maintenance / Staff | System / Tech | Prohibited | Prohibited | **NO** | Yes (Scoped) |
| **25** | `restaurants` | `user_belongs_to_property(property_id)` | Property Staff | GM / Owner | F&B Mgr / GM | GM / Owner | **NO** | Yes (Scoped) |
| **26** | `restaurant_areas` | `JOIN restaurants r: r.property_id` | Property Staff | F&B Mgr / GM | F&B Mgr / GM | GM / Owner | **NO** | Yes (Scoped) |
| **27** | `restaurant_tables` | `JOIN restaurants r: r.property_id` | Property Staff | F&B Staff / GM | F&B Staff / GM | GM / Owner | **NO** | Yes (Scoped) |
| **28** | `menu_categories` | `JOIN restaurants r: r.property_id` | Property Staff | Chef / F&B Mgr | Chef / F&B Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **29** | `menu_items` | `JOIN restaurants r: r.property_id` | Property Staff | Chef / F&B Mgr | Chef / F&B Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **30** | `kitchen_stations` | `JOIN restaurants r: r.property_id` | Property Staff | Chef / F&B Mgr | Chef / F&B Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **31** | `menu_item_kitchen_stations` | `JOIN menu_items mi -> restaurants` | Property Staff | Chef / F&B Mgr | Chef / F&B Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **32** | `restaurant_orders` | `user_belongs_to_property(property_id)` | F&B Staff / GM | F&B Staff / RPC | F&B Staff / Chef | Prohibited (Cancel only) | **NO** | Yes (Scoped) |
| **33** | `restaurant_order_items` | `JOIN restaurant_orders ro: ro.property_id` | F&B Staff / GM | F&B Staff / RPC | F&B Staff / Chef | Prohibited | **NO** | Yes (Scoped) |
| **34** | `restaurant_order_events` | `user_belongs_to_property(property_id)` | F&B Staff / GM | Trigger / RPC | Prohibited | Prohibited | **NO** | Yes (Scoped) |
| **35** | `kitchen_tickets` | `user_belongs_to_property(property_id)` | Kitchen / F&B Staff| Trigger / POS RPC | Chef / Cook | Prohibited | **NO** | Yes (Scoped) |
| **36** | `kitchen_ticket_items` | `JOIN kitchen_tickets kt: kt.property_id` | Kitchen / F&B Staff| Trigger / POS RPC | Chef / Cook | Prohibited | **NO** | Yes (Scoped) |
| **37** | `kitchen_ticket_events` | `JOIN kitchen_tickets kt: kt.property_id` | Kitchen / F&B Staff| Trigger / Cook | Prohibited | Prohibited | **NO** | Yes (Scoped) |
| **38** | `guest_qr_codes` | `user_belongs_to_property(property_id)` | Front Desk / GM | Front Desk / GM | Front Desk / GM | GM / Owner | **NO** | Yes (Scoped) |
| **39** | `guest_service_requests` | `user_belongs_to_property(property_id)` | Staff (All Roles) | Guest RPC / Staff | Assigned Staff / GM | Prohibited (Cancel only) | **NO** | Yes (Scoped) |
| **40** | `guest_service_request_events` | `user_belongs_to_property(property_id)` | Staff (All Roles) | Trigger / Staff RPC| Prohibited | Prohibited | **NO** | Yes (Scoped) |
| **41** | `guest_folios` | `user_belongs_to_property(property_id)` | Front Desk / Acct | Check-In RPC | Front Desk / Acct | STRICTLY PROHIBITED | **NO** | Yes (Scoped) |
| **42** | `folio_charges` | `user_belongs_to_property(property_id)` | Front Desk / Acct | Charge RPC Only | Void RPC Only | STRICTLY PROHIBITED | **NO** | Yes (Scoped) |
| **43** | `folio_payments` | `user_belongs_to_property(property_id)` | Front Desk / Acct | Payment RPC Only | Payment RPC Only | STRICTLY PROHIBITED | **NO** | Yes (Scoped) |
| **44** | `folio_refunds` | `user_belongs_to_property(property_id)` | Front Desk / Acct | Refund RPC Only | Prohibited | STRICTLY PROHIBITED | **NO** | Yes (Scoped) |
| **45** | `folio_events` | `user_belongs_to_property(property_id)` | Front Desk / Acct | Trigger / RPC | Prohibited | STRICTLY PROHIBITED | **NO** | Yes (Scoped) |
| **46** | `invoices` | `user_belongs_to_property(property_id)` | Front Desk / Acct | Invoice RPC Only | Void RPC Only | STRICTLY PROHIBITED | **NO** | Yes (Scoped) |
| **47** | `invoice_items` | `user_belongs_to_property(property_id)` | Front Desk / Acct | Invoice RPC Only | Prohibited | STRICTLY PROHIBITED | **NO** | Yes (Scoped) |
| **48** | `property_tax_settings` | `user_belongs_to_property(property_id)` | Management / Acct | GM / Owner | GM / Owner | GM / Owner | **NO** | Yes (Scoped) |
| **49** | `inventory_categories` | `user_belongs_to_property(property_id)` | Inventory / Staff | Inventory Mgr | Inventory Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **50** | `inventory_locations` | `user_belongs_to_property(property_id)` | Inventory / Staff | Inventory Mgr | Inventory Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **51** | `inventory_items` | `user_belongs_to_property(property_id)` | Inventory / Staff | Inventory Mgr | Inventory Mgr | GM / Owner | **NO** | Yes (Scoped) |
| **52** | `inventory_stock` | `user_belongs_to_property(property_id)` | Inventory / Staff | Stock RPC / GRN | Stock RPC / Move | Prohibited | **NO** | Yes (Scoped) |
| **53** | `inventory_batches` | `user_belongs_to_property(property_id)` | Inventory / Staff | GRN RPC | Inventory Staff | GM / Owner | **NO** | Yes (Scoped) |
| **54** | `inventory_stock_movements` | `user_belongs_to_property(property_id)` | Inventory / Staff | Trigger / Move RPC | Prohibited | Prohibited | **NO** | Yes (Scoped) |
| **55** | `inventory_transfers` | `user_belongs_to_property(property_id)` | Inventory / Staff | Inventory Staff | Inventory Staff | GM / Owner | **NO** | Yes (Scoped) |
| **56** | `inventory_transfer_items` | `user_belongs_to_property(property_id)` | Inventory / Staff | Inventory Staff | Inventory Staff | GM / Owner | **NO** | Yes (Scoped) |
| **57** | `menu_item_inventory_items` | `user_belongs_to_property(property_id)` | Chef / Inventory | Chef / Inventory | Chef / Inventory | GM / Owner | **NO** | Yes (Scoped) |
| **58** | `suppliers` | `user_belongs_to_property(property_id)` | Procurement / GM | Procurement Staff | Procurement Staff | GM / Owner | **NO** | Yes (Scoped) |
| **59** | `supplier_contacts` | `user_belongs_to_property(property_id)` | Procurement / GM | Procurement Staff | Procurement Staff | GM / Owner | **NO** | Yes (Scoped) |
| **60** | `purchase_orders` | `user_belongs_to_property(property_id)` | Procurement / Acct | Procurement Staff | Procurement / GM | GM / Owner | **NO** | Yes (Scoped) |
| **61** | `purchase_order_items` | `user_belongs_to_property(property_id)` | Procurement / Acct | Procurement Staff | Procurement / GM | GM / Owner | **NO** | Yes (Scoped) |
| **62** | `goods_receipts` | `user_belongs_to_property(property_id)` | Receiving / Acct | Receiving Dock | Receiving / GM | Prohibited | **NO** | Yes (Scoped) |
| **63** | `goods_receipt_items` | `user_belongs_to_property(property_id)` | Receiving / Acct | Receiving Dock | Receiving / GM | Prohibited | **NO** | Yes (Scoped) |
| **64** | `staff_departments` | `user_belongs_to_property(property_id)` | Property Staff | GM / Owner | GM / Owner | GM / Owner | **NO** | Yes (Scoped) |
| **65** | `staff_members` | `user_belongs_to_property(property_id)` | Property Staff | GM / Admin | GM / Admin | GM / Owner | **NO** | Yes (Scoped) |
| **66** | `staff_shifts` | `user_belongs_to_property(property_id)` | Property Staff | Dept Supervisors | Dept Supervisors | GM / Owner | **NO** | Yes (Scoped) |
| **67** | `staff_shift_assignments` | `user_belongs_to_property(property_id)` | Property Staff | Dept Supervisors | Dept Supervisors | Dept Supervisors | **NO** | Yes (Scoped) |
| **68** | `staff_attendance` | `user_belongs_to_property(property_id)` | Self / Supervisors | Clock RPC / Auto | Supervisors / GM | Prohibited | **NO** | Yes (Scoped) |
| **69** | `staff_leave_requests` | `user_belongs_to_property(property_id)` | Self / Supervisors | Staff Member | Supervisors / GM | Staff (If pending) | **NO** | Yes (Scoped) |
| **70** | `staff_expenses` | `user_belongs_to_property(property_id)` | Self / Management | Staff Member | Management / Acct | Staff (If draft) | **NO** | Yes (Scoped) |
| **71** | `staff_expense_receipts` | `user_belongs_to_property(property_id)` | Self / Management | Staff Member | Management / Acct | Staff (If draft) | **NO** | Yes (Scoped) |
| **72** | `expense_categories` | `user_belongs_to_property(property_id)` | Management / Acct | GM / Owner | GM / Owner | GM / Owner | **NO** | Yes (Scoped) |
| **73** | `expenses` | `user_belongs_to_property(property_id)` | Management / Acct | GM / Accountant | GM / Accountant | Prohibited (Void only) | **NO** | Yes (Scoped) |
| **74** | `expense_audit_logs` | `user_belongs_to_property(property_id)` | Management / Acct | Trigger / Void RPC| Prohibited | Prohibited | **NO** | Yes (Scoped) |
| **75** | `property_integrations` | `user_belongs_to_property(property_id)` | GM / Super Admin | GM / Super Admin | GM / Super Admin | Super Admin | **NO** | Yes (Scoped) |
| **76** | `property_online_booking_settings`| `user_belongs_to_property(property_id)` | Staff Only (Direct)| GM / Owner | GM / Owner | GM / Owner | **NO (RPC Only)**| Yes (Scoped) |
| **77** | `notification_preferences` | `user_belongs_to_property(property_id)` | Self (Own Prefs) | Self | Self | Self | **NO** | Yes (Scoped) |
| **78** | `notifications` | `user_belongs_to_property(property_id)` | Self (Own Alerts) | System Trigger | Self (Mark read) | Self | **NO** | Yes (Scoped) |
| **79** | `aiosell_property_configs` | `user_belongs_to_property(property_id)` | GM / Super Admin | Super Admin | GM / Super Admin | Super Admin | **NO** | Yes (Scoped) |
| **80** | `aiosell_room_mappings` | `user_belongs_to_property(property_id)` | GM / Revenue Mgr | Revenue Mgr | Revenue Mgr | GM / Revenue Mgr | **NO** | Yes (Scoped) |
| **81** | `aiosell_webhook_events` | `user_belongs_to_property(property_id)` | GM / Tech Admin | Webhook Ingest RPC| Webhook Engine | Prohibited | **NO** | Yes (Scoped) |

---

## 3. Dedicated 3-Tier Function Caller Authorization Matrix

Stored procedures do not use blanket authorization guards. Execution grants and internal authentication assertions are tailored to the caller type:

### 3.1 Tier A: Authenticated Staff Functions (54 Functions)
- **Examples:** `assign_room_and_check_in_guest`, `post_manual_folio_charge`, `void_folio_charge`, `refund_folio_payment`, `create_restaurant_order`, `complete_housekeeping_task`, `create_hotel_expense`.
- **Grants:** `REVOKE ALL FROM PUBLIC; GRANT EXECUTE ON FUNCTION ... TO authenticated;`
- **Internal Guards:**
  - Asserts `auth.uid() IS NOT NULL`.
  - Asserts `user_belongs_to_property(p_property_id)`.
  - Asserts `user_has_effective_permission(auth.uid(), p_property_id, p_permission_key)`.
  - Asserts caller role level (e.g. `void_folio_charge` requires `GENERAL_MANAGER` or `HOTEL_OWNER`).

### 3.2 Tier B: Anonymous Guest Portal Functions (9 Functions)
- **Functions:** `get_public_booking_settings`, `resolve_guest_qr_access`, `get_guest_portal_menu`, `create_guest_food_order`, `get_guest_food_orders`, `get_guest_food_order_detail`, `create_guest_service_request`, `get_guest_service_requests`, `add_guest_service_request_follow_up`.
- **Grants:** `REVOKE ALL FROM PUBLIC; GRANT EXECUTE ON FUNCTION ... TO anon, authenticated;`
- **Internal Guards:**
  - `auth.uid()` check is **NOT executed**.
  - Requires valid `p_session_token`.
  - Re-computes `digest(p_session_token, 'sha256')` and matches against `guest_sessions` where `expires_at > now()`.
  - Validates that the associated stay is active (`stays.actual_check_out IS NULL`).
  - Scopes all data returned strictly to that guest's room and stay ID.

### 3.3 Tier C: Trusted Server-Side Integrations & Background Jobs (6 Functions)
- **Functions:** `ingest_aiosell_webhook_event`, `sync_ota_inventory_feed`, `process_night_audit_rollover`, `provision_staff_credentials`, `system_purge_expired_sessions`.
- **Grants:** `REVOKE ALL FROM PUBLIC; GRANT EXECUTE ON FUNCTION ... TO service_role;`
- **Internal Guards:**
  - Does NOT assume an authenticated human user ID (`auth.uid()` is null).
  - **Fail-Closed Service-Role Assertion:** Asserts `(auth.jwt() ->> 'role') IS NOT DISTINCT FROM 'service_role'` (or canonical `is_service_role()` helper). In PostgreSQL three-valued logic, `!= 'service_role'` fails open when `auth.role()` evaluates to `NULL`; `IS DISTINCT FROM` guarantees fail-closed rejection.
  - Webhook ingestion verifies HMAC-SHA256 signature against `aiosell_property_configs.api_key`.

### 3.4 Tier D: Public Unauthenticated Booking Gateway (1 Function)
- **Function:** `get_public_booking_settings(p_property_id UUID)`.
- **Caller Identity:** Anonymous visitor (`anon`) querying booking configuration for a public hotel booking engine.
- **Grants:** `REVOKE ALL FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.get_public_booking_settings(UUID) TO anon, authenticated;`
- **Internal Guards:**
  - Evaluates configuration via fail-closed default-deny query: `COALESCE(obs.is_online_booking_enabled, false) = true`.
  - If no settings record exists for the property, returns `is_online_booking_enabled: false`.

---

## 4. SECURITY DEFINER Execution Context Hardening

To defend against Search Path Hijacking and privilege escalation:

### 4.1 Trusted Schema Configuration
1. **Search Path Precedence:**
   Every `SECURITY DEFINER` function enforces:
   ```sql
   SET search_path = public, pg_temp
   ```
   Listing `public` first ensures that temporary tables in `pg_temp` can never shadow public relations.
2. **Revocation of Public Schema `CREATE` Privileges:**
   Migration 1 executes:
   ```sql
   REVOKE CREATE ON SCHEMA public FROM PUBLIC;
   REVOKE CREATE ON SCHEMA public FROM anon;
   REVOKE CREATE ON SCHEMA public FROM authenticated;
   ```
   This permanently strips untrusted roles from creating functions, operators, or tables in the `public` schema.

---

## 5. Guest QR Safeguards & Security Lifecycle

1. **Entropy & Hashing:**
   In-room QR tokens are generated with 256 bits of cryptographic entropy (`crypto.randomBytes(32)`). Plaintext session tokens exist exclusively on the guest mobile browser; the database stores only the SHA-256 hash in `guest_sessions.token_hash`.
2. **Two-Factor In-Room Pairing & Ephemeral Lifecycle:**
   To eliminate physical QR theft vulnerabilities (where a former guest, visitor, or delivery worker photos the static room QR code to hijack future sessions), StayHub separates physical room bootstrapping from session authorization.
   Scanning the in-room QR code opens a pairing interface requiring an **ephemeral Check-In PIN** (printed on the guest's physical keycard folder at check-in) or Reservation Confirmation Code + Last Name.
   Upon verification via `verify_and_create_guest_session()`:
   - Validates room status is `OCCUPIED` and stay status is `CHECKED_IN`.
   - Enforces rate-limiting: maximum 5 failed pairing attempts per 15 minutes per room.
   - Generates a 256-bit cryptographic token, storing only its SHA-256 hash.
   - Sets session expiry to scheduled checkout time (`check_out_date + '14:00'::time`).
3. **Immediate Checkout Revocation:**
   `check_out_stay()` immediately terminates all active guest sessions for that stay (`UPDATE guest_sessions SET expires_at = now() WHERE stay_id = p_stay_id`).
4. **Data Isolation:**
   Guest RPCs return zero financial records, zero folio balances, zero guest phone numbers, and zero identity document numbers.

---

## 6. Service-Role Isolation Architecture

1. **Server-Only Containment:**
   All administrative clients initializing with `SUPABASE_SECRET_KEY` must include `import "server-only";` in Next.js.
2. **Zero Unsafe Fallbacks:**
   `src/lib/supabase/admin.ts` strictly throws if `SUPABASE_SECRET_KEY` is undefined:
   ```typescript
   if (!process.env.SUPABASE_SECRET_KEY) {
     throw new Error("CRITICAL: SUPABASE_SECRET_KEY is missing. Refusing to run admin client.");
   }
   ```
3. **Restricted RPC Grants:**
   The `service_role` role is not granted execute privileges on every stored procedure by default. Operations are explicitly assigned according to their caller tier.

---

## 7. Security Verification Testing Plan

Prior to production sign-off, the following automated test suites must pass in staging:

1. **Zero-Anon Table Access Test:**
   Execute `SELECT *` on all 81 tables using the public `anon` key.
   *Acceptance Criteria:* 100% of tables return `HTTP 401 Unauthorized` or `HTTP 403 Forbidden`.
2. **Public Booking RPC Test:**
   Execute `get_public_booking_settings(property_id)` using the `anon` key.
   *Acceptance Criteria:* Returns published booking parameters; zero private credentials returned.
3. **Cross-Tenant Isolation Penetration Test:**
   Authenticate as a staff member in Hotel A. Query reservations and folios for Hotel B.
   *Acceptance Criteria:* Returns empty arrays `[]` (RLS enforced).
4. **Guest QR Isolation Boundary Test:**
   Authenticate via session token for Room 101. Attempt to query orders for Room 102.
   *Acceptance Criteria:* Access denied / returns null.
5. **Concurrent Refund Double-Spend Test:**
   Issue concurrent `refund_folio_payment` requests for the same payment.
   *Acceptance Criteria:* Serialized via `FOR UPDATE`; second request rejected with `EXCESSIVE_REFUND`.

---
*Report certified by StayHub Senior Security Architect & Supabase Database Auditor.*
