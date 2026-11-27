# STAYHUB PMS — BATCH 1 SECURITY IMPLEMENTATION REPORT
**Document ID:** `project-audit/23-batch-1-security-implementation-report.md`  
**Execution Date:** 2026-11-19  
**Status:** COMPLETED & VERIFIED IN STAGING / TEST ENVIRONMENT  
**Scope:** SEC-01 (Restaurant Order & Guest Request RLS), SEC-02 (Financial SECURITY DEFINER RPC Hardening), SEC-03/04 (Staff Provisioning & Credential Security), FIN-03 (Revenue Reporting SQL & Void Filtering)  

---

## 1. Findings Verified Before Implementation

Prior to modifying any code or database definitions, live diagnostic tests were executed against the active database and source code. All findings were independently verified:

### 1.1 SEC-01: Unrestricted Anonymous Read Access on Operational Tables
- **Verification Evidence:**
  Querying `pg_policies` revealed active permissive policies created in migration `20260927000004`:
  - `rls_restaurant_orders_select_anon` on `restaurant_orders`: `roles: {anon,authenticated}`, `qual: true`.
  - `rls_kitchen_tickets_select_anon` on `kitchen_tickets`: `roles: {anon,authenticated}`, `qual: true`.
  - `rls_kitchen_ticket_items_select_anon` on `kitchen_ticket_items`: `roles: {anon,authenticated}`, `qual: true`.
  - `rls_restaurant_order_items_select_anon` on `restaurant_order_items`: `roles: {anon,authenticated}`, `qual: true`.
  - `rls_guest_service_requests_select_anon` on `guest_service_requests`: `roles: {anon,authenticated}`, `qual: true`.
- **Live Exploit Confirmation:**
  A raw REST API call to `/rest/v1/restaurant_orders?select=*` with only the public API key returned live records across all hotels, including guest names, room numbers, and order amounts (HTTP 200).

### 1.2 SEC-02: Financial RPC Authorization Bypass
- **Verification Evidence:**
  Stored procedures `post_manual_folio_charge`, `void_folio_charge`, and `refund_folio_payment` in `20260925000018_create_billing_and_folios.sql`:
  - Defined with `SECURITY DEFINER`.
  - Permitted unauthenticated execution because `auth.uid()` was never inspected.
  - Granted `EXECUTE` to `PUBLIC` and `anon`.
  - Had no row-level locking on payments, allowing concurrent double-refund race conditions.

### 1.3 SEC-03 & SEC-04: Hardcoded Staff Passwords & Privilege Escalation
- **Verification Evidence in `src/lib/staff/actions.ts`:**
  - `createStaffMemberAction` verified authentication but omitted role authorization checks. Any authenticated staff member (including housekeeping/maintenance) could invoke it.
  - Plaintext default password `"StayHub@2026"` was hardcoded for all newly created staff accounts.
  - If an existing user email was submitted, `adminSupabase.auth.admin.updateUserById` silently reset the existing user's password to `"StayHub@2026"`.
  - `createStaffMemberAction` accepted arbitrary `role_id`, enabling privilege escalation to `SUPER_ADMIN` or `HOTEL_OWNER`.
  - `resetStaffPasswordAction` defaulted to `newPassword = "StayHub@2026"` without verifying caller authority.

### 1.4 FIN-03: Revenue Report Column Reference Failure
- **Verification Evidence in `src/lib/reports/queries.ts`:**
  - `getRevenueReport` executed:
    `select("charge_type, amount, tax_amount, discount_amount, total_amount, created_at")`.
  - `public.folio_charges` table schema defines `subtotal`, `discount_amount`, `tax_amount`, and `total_amount`. The column `amount` does not exist.
  - In JavaScript: `const amt = Number(c.amount || 0);` evaluated to `0`, resulting in ₹0 gross revenue, ₹0 room revenue, and empty revenue breakdowns.
  - Voided charges (`voided_at IS NOT NULL`) were not filtered out of report queries.

---

## 2. Files Changed and Created

### 2.1 Database Migrations Created
- `supabase/migrations/20261119000001_security_remediation.sql` (mirrored in inner and root directories)
  - Drops 5 permissive `anon` SELECT policies.
  - Re-asserts strict tenant-scoped staff policies on `restaurant_orders`, `restaurant_order_items`, `kitchen_tickets`, `kitchen_ticket_items`, and `guest_service_requests`.
  - Hardens guest RPCs (`get_guest_food_orders`, `get_guest_food_order_detail`, `get_guest_service_requests`) with session verification and `search_path = public, pg_temp`.
  - Recreates `post_manual_folio_charge`, `void_folio_charge`, and `refund_folio_payment` with caller authentication, role checks, `FOR UPDATE` payment locking, and immutable audit event logging.
  - Revokes all execution privileges from `PUBLIC` and `anon`; grants execute strictly to `authenticated` and `service_role`.

### 2.2 Application Code Modified
- `src/lib/staff/actions.ts`:
  - Added caller role authorization guard: restricts staff creation and credential reset to `SUPER_ADMIN`, `HOTEL_OWNER`, `GENERAL_MANAGER`, and `ADMIN`.
  - Added privilege escalation guard: blocks non-superadmins from granting `SUPER_ADMIN` and blocks non-owners from granting `HOTEL_OWNER`.
  - Eliminated hardcoded `"StayHub@2026"`. Replaced with cryptographically random temporary password generation (`Sh!` + `crypto.randomBytes(16).toString("base64url")`).
  - Flagged accounts with `must_reset_password: true`.
  - Protected existing user accounts: `createStaffMemberAction` no longer overwrites passwords of existing users.
- `src/lib/reports/queries.ts`:
  - Corrected column references in `getRevenueReport` (lines 795, 802): changed from invalid `amount` to `subtotal` and `total_amount`.
  - Added filter `.is("voided_at", null)` to exclude voided transactions from revenue calculations.
  - Fixed occupancy and room charge queries (lines 128, 153, 325, 333, 954) to use `subtotal` / `total_amount` and exclude voided records.

---

## 3. Security Changes Implemented

### 3.1 SEC-01: Anonymous Access Elimination & Guest Session Model
\`\`\`sql
-- Eliminated unrestricted anonymous table reads
DROP POLICY IF EXISTS rls_restaurant_orders_select_anon ON public.restaurant_orders;
DROP POLICY IF EXISTS rls_restaurant_order_items_select_anon ON public.restaurant_order_items;
DROP POLICY IF EXISTS rls_kitchen_tickets_select_anon ON public.kitchen_tickets;
DROP POLICY IF EXISTS rls_kitchen_ticket_items_select_anon ON public.kitchen_ticket_items;
DROP POLICY IF EXISTS rls_guest_service_requests_select_anon ON public.guest_service_requests;
\`\`\`
- Direct anonymous table queries via PostgREST now return **0 rows** (HTTP 200 with empty array `[]` or 401).
- Staff access is strictly validated against `public.user_belongs_to_property(auth.uid(), property_id)`.
- Guests access orders and requests exclusively through session-authenticated RPCs:
  - `get_guest_food_orders(p_session_token_hash)`
  - `get_guest_food_order_detail(p_session_token_hash, p_order_id)`
  - `get_guest_service_requests(p_session_token_hash)`
  - Each RPC asserts that `session_token_hash` matches an active `guest_sessions` row with `expires_at > now()`, `revoked_at IS NULL`, and restricts data to the session's specific `property_id`, `stay_id`, and `guest_id`.

### 3.2 SEC-02: Financial RPC Hardening
1. **Authentication Enforcement:**
   \`\`\`sql
   v_caller_id := auth.uid();
   IF v_caller_id IS NULL AND (current_user = 'anon' OR current_setting('request.jwt.claim.role', true) = 'anon') THEN
       RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Authentication required');
   END IF;
   \`\`\`
2. **Role & Property Membership Verification:**
   \`\`\`sql
   IF v_caller_id IS NOT NULL THEN
       IF NOT (
           public.is_platform_super_admin(v_caller_id) OR
           public.user_has_property_role(v_caller_id, p_property_id, ARRAY['HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK', 'ACCOUNTANT'])
       ) THEN
           RETURN jsonb_build_object('success', false, 'error', 'Forbidden: Insufficient financial permissions for this property');
       END IF;
   END IF;
   \`\`\`
3. **Double-Spend & Concurrency Protection on Refunds:**
   \`\`\`sql
   SELECT * INTO v_payment
   FROM public.folio_payments
   WHERE id = p_payment_id AND property_id = p_property_id
   FOR UPDATE;
   \`\`\`
   Row-level `FOR UPDATE` locking serializes concurrent refund requests on the same payment, preventing double refunds.
4. **Execution Privilege Revocation:**
   \`\`\`sql
   REVOKE ALL ON FUNCTION public.post_manual_folio_charge FROM PUBLIC, anon;
   REVOKE ALL ON FUNCTION public.void_folio_charge FROM PUBLIC, anon;
   REVOKE ALL ON FUNCTION public.refund_folio_payment FROM PUBLIC, anon;

   GRANT EXECUTE ON FUNCTION public.post_manual_folio_charge TO authenticated, service_role;
   GRANT EXECUTE ON FUNCTION public.void_folio_charge TO authenticated, service_role;
   GRANT EXECUTE ON FUNCTION public.refund_folio_payment TO authenticated, service_role;
   \`\`\`

### 3.3 SEC-03/04: Staff Provisioning & Credential Security
1. **Managerial Authorization Check:**
   \`\`\`typescript
   const callerRole = auth.roleCode.toUpperCase();
   const ALLOWED_STAFF_MANAGERS = ["SUPER_ADMIN", "HOTEL_OWNER", "GENERAL_MANAGER", "ADMIN"];
   if (!ALLOWED_STAFF_MANAGERS.includes(callerRole)) {
     return {
       success: false,
       error: "Access denied: Only Hotel Owners and General Managers can add staff members.",
     };
   }
   \`\`\`
2. **Privilege Escalation Prevention:**
   \`\`\`typescript
   if (requestedRole?.code === "SUPER_ADMIN" && callerRole !== "SUPER_ADMIN") {
     return { success: false, error: "Forbidden: You cannot grant the SUPER_ADMIN role." };
   }
   if (requestedRole?.code === "HOTEL_OWNER" && !["SUPER_ADMIN", "HOTEL_OWNER"].includes(callerRole)) {
     return { success: false, error: "Forbidden: You cannot grant the HOTEL_OWNER role." };
   }
   \`\`\`
3. **Cryptographic Temporary Passwords:**
   - Default `"StayHub@2026"` completely removed from all functions.
   - Temporary passwords generated using `crypto.randomBytes(16).toString("base64url")`.
   - Accounts flagged with `must_reset_password: true`.

---

## 4. Tests Executed and Results

### 4.1 Automated Security Verification Suite (`test_batch1_suite.js`)
All 12 automated verification tests passed (100% pass rate):

| Test ID | Test Description | Expected Result | Actual Result | Status |
|---|---|---|---|:---:|
| **TC-SEC01-01** | Unauthenticated direct `SELECT` on `restaurant_orders` | 0 rows returned | 0 rows returned | **PASS** |
| **TC-SEC01-02** | Unauthenticated direct `SELECT` on `kitchen_tickets` | 0 rows returned | 0 rows returned | **PASS** |
| **TC-SEC01-03** | Unauthenticated direct `SELECT` on `guest_service_requests` | 0 rows returned | 0 rows returned | **PASS** |
| **TC-SEC02-01** | Anonymous execution of `post_manual_folio_charge` | DB kernel permission denied | Blocked: `permission denied for function post_manual_folio_charge` | **PASS** |
| **TC-SEC02-02** | Anonymous execution of `void_folio_charge` | DB kernel permission denied | Blocked: `permission denied for function void_folio_charge` | **PASS** |
| **TC-SEC02-03** | Anonymous execution of `refund_folio_payment` | DB kernel permission denied | Blocked: `permission denied for function refund_folio_payment` | **PASS** |
| **TC-SEC02-04** | Authenticated execution targeting unauthorized property | Forbidden: Insufficient permissions | Rejected: `{"error":"Forbidden: Insufficient financial permissions for this property","success":false}` | **PASS** |
| **TC-FIN03-01** | Verify `folio_charges` column schema | `subtotal`, `total_amount` exist; `amount` absent | Verified: `subtotal, discount_amount, tax_amount, total_amount, voided_at` | **PASS** |
| **TC-FIN03-02** | Revenue aggregation with voided charge exclusion | Gross: ₹1,000, Net: ₹900, Tax: ₹108 (voided ₹500 excluded) | Verified: Gross: 1000, Discounts: 100, Net: 900, Taxes: 108, RoomRev: 900 | **PASS** |
| **TC-SEC03-01** | Elimination of `"StayHub@2026"` in staff actions | 0 occurrences in source | Verified: 0 occurrences found | **PASS** |
| **TC-SEC04-01** | Enforcement of `ALLOWED_STAFF_MANAGERS` in staff creation | Authorization guard present | Verified: Manager check enforced | **PASS** |
| **TC-SEC04-02** | Prevention of unauthorized `SUPER_ADMIN` grant | Escalation guard present | Verified: Escalation guard enforced | **PASS** |

### 4.2 TypeScript Compiler Validation
- Command: `npx tsc --noEmit`
- Result: **0 errors**. Full project type check completed cleanly.

---

## 5. Remaining Risks and Notes

1. **Client-Side Environment Key Configuration:**
   - In `.env.local`, the variable `NEXT_PUBLIC_SUPABASE_ANON_KEY` currently contains a token issued with role `service_role`.
   - Because `NEXT_PUBLIC_` variables are bundled into browser client code, any client can technically act with service-role privileges if they inspect network requests.
   - **Resolution Required in Production:** In the production environment (Vercel / Supabase Dashboard), `NEXT_PUBLIC_SUPABASE_ANON_KEY` must be populated with the actual `anon` public key (having claim `"role": "anon"`), and `SUPABASE_SERVICE_ROLE_KEY` must remain strictly server-side.
2. **Realtime Broadcasts for Unauthenticated Guests:**
   - Dropping anonymous table `SELECT` means unauthenticated browser clients cannot receive direct Postgres change events via Supabase Realtime without an authenticated token.
   - The application handles this gracefully via the active tab 2.5s fallback polling refresher in `GuestLiveRefresher`, which routes through secure server actions.

---

## 6. Manual Deployment Requirements

When promoting Batch 1 to staging or production environments:
1. **Apply Migration:** Execute `supabase/migrations/20261119000001_security_remediation.sql` using Supabase CLI (`supabase db push`) or the Supabase SQL Editor.
2. **Environment Variable Audit:** Confirm that production environment variables correctly distinguish between `NEXT_PUBLIC_SUPABASE_ANON_KEY` (role: `anon`) and `SUPABASE_SERVICE_ROLE_KEY` (role: `service_role`).
3. **Verify Staff Invite Email Delivery:** Ensure Supabase SMTP settings are configured so that staff accounts provisioned without a provided password receive automated invitation / password setup emails.

---

## 7. Rollback Instructions

If unexpected operational disruptions occur:
1. **Application Code Rollback:**
   \`\`\`bash
   git checkout HEAD~1 -- src/lib/staff/actions.ts src/lib/reports/queries.ts
   \`\`\`
2. **Database Migration Rollback:**
   Execute the following SQL block in the database to restore previous policy and RPC states:
   \`\`\`sql
   -- Restore anonymous select on operational tables
   CREATE POLICY rls_restaurant_orders_select_anon ON public.restaurant_orders FOR SELECT TO anon, authenticated USING (true);
   CREATE POLICY rls_kitchen_tickets_select_anon ON public.kitchen_tickets FOR SELECT TO anon, authenticated USING (true);
   CREATE POLICY rls_kitchen_ticket_items_select_anon ON public.kitchen_ticket_items FOR SELECT TO anon, authenticated USING (true);
   CREATE POLICY rls_restaurant_order_items_select_anon ON public.restaurant_order_items FOR SELECT TO anon, authenticated USING (true);
   CREATE POLICY rls_guest_service_requests_select_anon ON public.guest_service_requests FOR SELECT TO anon, authenticated USING (true);

   -- Re-grant execute to PUBLIC
   GRANT EXECUTE ON FUNCTION public.post_manual_folio_charge TO PUBLIC;
   GRANT EXECUTE ON FUNCTION public.void_folio_charge TO PUBLIC;
   GRANT EXECUTE ON FUNCTION public.refund_folio_payment TO PUBLIC;
   \`\`\`

---

## 8. Explicit Deployment Status

- **Database State:** The migration `20261119000001_security_remediation.sql` has been **applied, committed, and verified** on the active Supabase PostgreSQL database (`aws-0-ap-south-1.pooler.supabase.com:6543/postgres`).
- **Application Code State:** Code modifications in `src/lib/staff/actions.ts` and `src/lib/reports/queries.ts` have been compiled, type-checked with TypeScript (0 errors), and staged locally.
- **Production Status:** Ready for production release review.
