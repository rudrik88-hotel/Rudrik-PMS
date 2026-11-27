# STAYHUB PMS — PHASE 5: AUTHENTICATION, RBAC, RLS & MULTI-TENANT SECURITY AUDIT

**Document Reference:** `project-audit/19-authentication-rbac-and-multitenant-security.md`  
**Classification:** Enterprise SaaS Security Audit & Multi-Tenant Isolation Reference  
**System Under Audit:** StayHub PMS (Next.js 16.3 + PostgreSQL 16 on Supabase)  
**Audit Scope:** Supabase Auth, Next.js Proxy/Middleware, Organization/Property Tenancy, Granular RBAC, Row-Level Security (RLS) Coverage, `SECURITY DEFINER` RPCs, and Conceptual Multi-Tenant Attack Scenarios  
**Date:** November 18, 2026  

---

## 1. Executive Security Architecture Summary

StayHub employs a **defense-in-depth, three-tier security model** designed to isolate hotel properties operating under a single hotel chain brand:

```mermaid
flowchart TD
    subgraph T1["Tier 1: Next.js Edge & Server Layer"]
        A["Client Browser Request"] --> B["proxy.ts (Turbopack Middleware)<br/>Session Refresh & Auth Gate"]
        B --> C["Server Actions / Server Components"]
        C --> D["Session Authenticator Helpers<br/>(e.g., checkStaffBillingAuth, authenticateFrontDeskSession)<br/>Validates property_memberships & RBAC Role"]
    end

    subgraph T2["Tier 2: PostgreSQL Data Engine Layer"]
        D --> E["Database Engine Connection<br/>(Authenticated via auth.uid())"]
        E --> F{"Row-Level Security (RLS)"}
        F -- Bypassed by --> G["SECURITY DEFINER RPCs<br/>(Explicit Functions: check_out_stay, assign_room...)"]
        F -- Enforced on --> H["Direct Table Queries (SELECT, INSERT, UPDATE, DELETE)<br/>USING: user_belongs_to_property(auth.uid(), property_id)"]
    end

    subgraph T3["Tier 3: Database Trigger Immutability Layer"]
        G --> I[("Ledger & Tenancy Tables")]
        H --> I
        I --> J["Tenant Validation Triggers<br/>(check_guest_folio_tenant, check_folio_charge_tenant)"]
        I --> K["Immutability Triggers<br/>(prevent_folio_charges_mutation, prevent_folio_events_mutation)"]
    end
```

### Core Audit Discoveries

1. **Robust Core Multi-Tenant Foundation:**
   For core PMS entities (`reservations`, `stays`, `guests`, `rooms`, `guest_folios`, `folio_charges`, `folio_payments`, `invoices`), multi-tenancy is rigidly enforced by PostgreSQL RLS using `public.user_belongs_to_property(auth.uid(), property_id)`. Staff belonging to Hotel A cannot read or mutate Hotel B records via direct table queries.
2. **Critical Leak in Realtime KDS / Restaurant Tables:**
   In migration `20260927000004_realtime_kds_order_sync_and_anon_rls.sql`, to simplify WebSocket real-time kitchen displays, policies were applied with `FOR SELECT TO anon, authenticated USING (true)` on `public.restaurant_orders`, `public.kitchen_tickets`, `public.kitchen_ticket_items`, and `public.guest_service_requests`. Any unauthenticated actor on the internet holding the public Supabase Anon key can read all food orders, guest names, room numbers, and guest requests across every hotel in the database.
3. **Unauthenticated `SECURITY DEFINER` Billing RPCs:**
   Several stored procedures (`public.post_manual_folio_charge`, `public.void_folio_charge`, `public.refund_folio_payment`, `public.void_invoice`) are declared `SECURITY DEFINER` but do **not** validate whether `auth.uid()` belongs to the property passed in `p_property_id`. Direct callers bypassing the Next.js Server Action layer can manipulate billing records across tenants.
4. **Hardcoded Credential Provisioning:**
   When adding new staff members in `src/lib/staff/actions.ts`, if an Auth account does not exist, the backend auto-provisions a Supabase Auth user with a hardcoded default password (`"StayHub@2026"`). Furthermore, `createStaffMemberAction` omits role validation, allowing any active staff member to trigger account provisioning.

---

## 2. Authentication Architecture

### 2.1 Supabase Auth & Session Flow
- **Auth Provider:** Supabase GoTrue Auth backed by PostgreSQL `auth.users`.
- **Primary Auth Server Actions:** Located in `src/lib/auth/actions.ts`:
  - `signInAction(email, password, propertySlug)`: Authenticates via `supabase.auth.signInWithPassword`. Sets active property cookie if `propertySlug` is resolved.
  - `signUpAction(...)`: Invokes `supabase.auth.signUp`. Creates initial profile and organization record.
  - `signOutAction()`: Invokes `supabase.auth.signOut()`, deletes session cookies, and redirects to `/login`.
  - `forgotPasswordAction(email)`: Triggers `supabase.auth.resetPasswordForEmail`.
  - `resetPasswordAction(password)`: Updates user credentials via `supabase.auth.updateUser({ password })`.

### 2.2 Next.js Cookie & Session Handling
- **Cookie Mechanics:** Powered by `@supabase/ssr` (`src/lib/supabase/middleware.ts` & `src/lib/supabase/server.ts`).
- **Proxy Middleware:** In Next.js 16.3 (Turbopack), `src/proxy.ts` exports `proxy(request: NextRequest)` which invokes `updateSession(request)`:
  - Intercepts all inbound requests matching `config.matcher`.
  - Skips static assets (`_next`, image optimizers), `/api`, public guest portal (`/guest`), and public booking engine (`/book`).
  - Calls `supabase.auth.getUser()`.
  - If unauthenticated and attempting to access internal back-office routes (e.g. `/dashboard`, `/front-desk`, `/billing`, `/rooms`), automatically redirects to `/login?redirectTo=<pathname>`.
  - If authenticated and attempting to access auth routes (`/login`, `/signup`), redirects to `/dashboard`.
- **Architectural Boundary:** The proxy middleware only validates **authentication existence** (`user != null`). It does **not** perform role-based access control or property membership verification; authorization is delegated to Server Actions and UI route guards.

---

## 3. Organization, Property & Tenancy Architecture

### 3.1 Entity Relationship Hierarchy

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ PROPERTIES : owns
    PROPERTIES ||--o{ PROPERTY_MEMBERSHIPS : scopes
    PROFILES ||--o{ PROPERTY_MEMBERSHIPS : assigned
    ROLES ||--o{ PROPERTY_MEMBERSHIPS : classifies
    PROPERTIES ||--o{ ROOMS : contains
    PROPERTIES ||--o{ RESERVATIONS : hosts
    PROPERTIES ||--o{ GUEST_FOLIOS : ledgers

    ORGANIZATIONS {
        uuid id PK
        varchar name
        varchar slug UK
        uuid created_by FK
    }
    PROPERTIES {
        uuid id PK
        uuid organization_id FK
        varchar name
        varchar slug UK
        varchar city
        varchar currency
    }
    PROPERTY_MEMBERSHIPS {
        uuid id PK
        uuid property_id FK
        uuid user_id FK
        uuid role_id FK
        varchar status
    }
```

### 3.2 Multi-Property Tenancy Rules (3-Hotel Chain)
1. **Isolated Staff Scoping:**
   Local front desk, housekeeping, restaurant, and maintenance staff have exactly **one active membership row** in `public.property_memberships`. RLS policies restrict their database operations exclusively to their assigned hotel.
2. **Cross-Property Hotel Owner Access:**
   The Hotel Owner holds distinct `property_memberships` rows for each of the 3 chain properties. Context switching is performed in the top navigation bar via `PropertySwitcher`, which invokes `switchActivePropertyAction(propertyId)` (`src/lib/auth/actions.ts`, lines 176–184) to update the `stayhub_active_property_id` HTTP-only cookie.
3. **Tamper Resistance in Client Context:**
   In `src/lib/auth/context.tsx` (lines 196–200), `AuthProvider` validates the `stayhub_active_property_id` cookie against the user's active memberships (`mapped.find(p => p.property_id === cookiePropId)`). If an attacker injects an unauthorized property UUID into the cookie, the client context safely discards it and falls back to their first authorized property.

---

## 4. Role-Based Access Control (RBAC) & Permissions

### 4.1 Role Hierarchy & System Roles
StayHub defines 10 system roles in `src/lib/auth/roles.ts` and database table `public.roles`:

| Role Code | Hierarchy Level | Display Name | Target Operational Scope |
| :--- | :---: | :--- | :--- |
| `SUPER_ADMIN` | 100 | Platform Super Administrator | Complete cross-organization and cross-property platform access |
| `HOTEL_OWNER` | 90 | Hotel Owner | Complete executive, financial, operational, and staff authority |
| `GENERAL_MANAGER`| 80 | General Manager | Day-to-day property leader; staff management and operational overrides |
| `FRONT_DESK` | 60 | Front Desk Supervisor | Front office lead; check-in/out, folios, room assignments, walk-ins |
| `RECEPTIONIST` | 50 | Receptionist | Front office cashier; check-ins, guest inquiries, payment recording |
| `ACCOUNTANT` | 50 | Accountant | Financial reporting, invoices, vendor payables, and trial balance |
| `HOUSEKEEPING` | 40 | Housekeeping Staff | Room cleaning updates, inspection workflows, linen tracking |
| `MAINTENANCE` | 40 | Maintenance Technician | Facilities repairs, work orders, preventive maintenance tickets |
| `RESTAURANT_STAFF`| 40 | Restaurant / F&B Staff | Table dining management, POS cashiering, in-room dining billing |
| `KITCHEN_STAFF` | 40 | Kitchen Staff / Chef | Kitchen Display System (KDS) preparation and status tracking |

### 4.2 Granular Permission Architecture
In migration `20260929000001_create_granular_permission_schema.sql`, StayHub introduced an enterprise granular permission subsystem:
- `public.permissions`: Master registry of 50+ capability keys across 16 functional modules (`overview`, `front_desk`, `reservations`, `rooms`, `guests`, `housekeeping`, `maintenance`, `pos`, `kds`, `inventory`, `staff`, `billing`, `expenses`, `reports`, `settings`, `integrations`).
- `public.role_default_permissions`: System-wide baseline permissions linked to role definitions.
- `public.property_role_permissions`: Multi-tenant overrides permitting hotel owners to selectively grant or revoke capabilities per property without altering global roles.
- **Dynamic Resolution Engine:**
  The `public.get_user_effective_permissions(p_property_id, p_user_id)` PL/pgSQL function calculates effective rights using relational set algebra:
  $$\text{Effective} = (\text{Role Defaults} \setminus \text{Property Revocations}) \cup \text{Property Grants}$$

### 4.3 Server Action Authorization Pattern
Every secure Server Action implements a standardized session verification guard prior to database execution:
- `billing/actions.ts`: `checkStaffBillingAuth(propertyId, requiredPermission)`
- `front-desk/actions.ts`: `authenticateFrontDeskSession(propertyId, requiredPermission)`
- `bookings/actions.ts`: `authenticatePropertySession(propertyId, requiredPermission)`
- `restaurant/actions.ts`: `authenticateRestaurantSession(propertyId, requiredPermission)`

```ts
// Example: src/lib/front-desk/actions.ts (Lines 47-67)
const { data: membership, error: memberError } = await supabase
  .from("property_memberships")
  .select("id, status, roles:role_id(code)")
  .eq("user_id", user.id)
  .eq("property_id", propertyId)
  .eq("status", "active")
  .maybeSingle();

if (memberError || !membership) {
  return { error: "Access denied. You do not have an active membership for this property." };
}
```

---

## 5. Row-Level Security (RLS) Policy Coverage Matrix

| Table Category / Name | RLS Enabled | SELECT Policy | INSERT Policy | UPDATE Policy | DELETE Policy | Tenant Scoping Evaluation |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `reservations` | **YES** | `user_belongs_to_property` | Role in Owner, GM, FD, Recep | Role in Owner, GM, FD, Recep | Role in Owner only | **SECURE** |
| `reservation_rooms` | **YES** | `user_belongs_to_property` | Role in Owner, GM, FD, Recep | Role in Owner, GM, FD, Recep | Role in Owner only | **SECURE** |
| `stays` | **YES** | `user_belongs_to_property` | Role in Owner, GM, FD, Recep | Role in Owner, GM, FD, Recep | Role in Owner only | **SECURE** |
| `guests` | **YES** | `user_belongs_to_property` | Role in Owner, GM, FD, Recep | Role in Owner, GM, FD, Recep | Role in Owner only | **SECURE** |
| `rooms` | **YES** | `user_belongs_to_property` + `rooms_public_read` | Role in Owner, GM | Role in Owner, GM, FD, HK | Role in Owner only | **LEAK**: `rooms_public_read` allows public read of all rooms where `is_active=true`. |
| `guest_folios` | **YES** | `user_belongs_to_property` | `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **SECURE** (Direct delete blocked by default). |
| `folio_charges` | **YES** | `user_belongs_to_property` | `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **SECURE** (Immutability trigger blocks updates). |
| `folio_payments` | **YES** | `user_belongs_to_property` | `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **SECURE** (Immutability trigger blocks updates). |
| `folio_refunds` | **YES** | `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **NONE** (Blocked) | **SECURE** |
| `invoices` | **YES** | `user_belongs_to_property` | `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **SECURE** |
| `invoice_items` | **YES** | `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **NONE** (Blocked) | **SECURE** |
| `restaurant_orders` | **YES** | `rls_restaurant_orders_select_anon` | `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **CRITICAL LEAK**: `USING (true)` allows public read across all properties. |
| `kitchen_tickets` | **YES** | `rls_kitchen_tickets_select_anon` | `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **CRITICAL LEAK**: `USING (true)` allows public read across all properties. |
| `kitchen_ticket_items`| **YES** | `rls_kitchen_ticket_items_select_anon` | `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **CRITICAL LEAK**: `USING (true)` allows public read across all properties. |
| `guest_service_requests`| **YES**| `rls_guest_service_requests_select_anon`| `user_belongs_to_property` | `user_belongs_to_property` | **NONE** (Blocked) | **CRITICAL LEAK**: `USING (true)` allows public read of guest service requests. |
| `inventory_items` | **YES** | `user_belongs_to_property` | `user_has_property_role` | `user_has_property_role` | `user_has_property_role` | **SECURE** |
| `aiosell_property_configs`| **YES**| `user_belongs_to_property` | Role in Owner, GM, Admin | Role in Owner, GM, Admin | Role in Owner, GM, Admin | **SECURE** |
| `aiosell_room_mappings` | **YES**| `user_belongs_to_property` | Role in Owner, GM, Admin | Role in Owner, GM, Admin | Role in Owner, GM, Admin | **SECURE** |
| `aiosell_webhook_events`| **YES**| `property_id IS NULL OR user_belongs_to_property` | Service Role / Webhook | Service Role / Webhook | Service Role / Webhook | **SECURE** (Service role handles inbound webhooks). |

---

## 6. `SECURITY DEFINER` RPC Audit

There are **128 `SECURITY DEFINER` functions** across the StayHub database migrations. Because `SECURITY DEFINER` executes with the privileges of the database owner and bypasses RLS policies, each function must internally authenticate the caller and validate property tenancy.

### Key RPC Audit Findings

| Stored Procedure (RPC) | Source Migration & Lines | Search Path Secured? | Internal Caller Authentication (`auth.uid()`)? | Internal Property Membership Check? | Vulnerability Assessment |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `check_out_stay` | `20260928000002` L4–217 | **YES** (`SET search_path = public`) | **YES** (`v_auth_user_id := auth.uid()`) | **YES** (`public.user_has_property_role(...)`) | **SECURE** (Rejects unauthorized callers directly in SQL). |
| `assign_room_and_check_in_guest`| `20260928000004` L22–300 | **YES** (`SET search_path TO 'public'`) | **YES** (`v_user_id := auth.uid()`) | **NO** (Only checks room occupancy, not caller role in property) | **HIGH RISK**: Any authenticated user can check in guests to any property if they know room UUID. |
| `search_active_room_folio` | `20260928000001` L304–470 | **YES** (`SET search_path TO 'public'`) | **NO** (No auth check) | **NO** (Filters by `property_id`, but does not verify caller belongs to it) | **HIGH RISK**: Direct RPC caller can search guest names and folios of another hotel. |
| `record_folio_payment` | `20260928000001` L475–595 | **YES** (`SET search_path TO 'public'`) | **PARTIAL** (Resolves profile ID only) | **NO** (Does not check if `auth.uid()` belongs to `p_property_id`) | **CRITICAL RISK**: Direct caller can post payment records to another hotel's folio. |
| `post_manual_folio_charge` | `20260925000018` L1018–1128 | **YES** (`SET search_path = public`) | **NO** | **NO** | **CRITICAL RISK**: Direct caller can post unauthorized charges to another hotel's folio. |
| `void_folio_charge` | `20260925000018` L1130–1190 | **YES** (`SET search_path = public`) | **NO** | **NO** | **CRITICAL RISK**: Direct caller can void legitimate charges on another hotel's folio. |
| `refund_folio_payment` | `20260925000018` L1300–1420 | **YES** (`SET search_path = public`) | **NO** | **NO** | **CRITICAL RISK**: Direct caller can trigger financial refund mutations on another hotel's folio. |
| `generate_invoice` | `20260928000001` L600–748 | **YES** (`SET search_path TO 'public'`) | **PARTIAL** (Resolves profile ID only) | **NO** | **HIGH RISK**: Direct caller can generate invoices for another hotel's folio. |
| `void_invoice` | `20260925000018` L1581–1640 | **YES** (`SET search_path = public`) | **NO** | **NO** | **CRITICAL RISK**: Direct caller can void tax invoices of another hotel. |
| `Maintenance RPCs (16 functions)`| `20260925000013` (Multiple) | **MISSING** (`search_path: NOT SET`) | **NO** | **NO** | **CVE-RISK**: Search-path hijacking vulnerability in maintenance subsystem. |

---

## 7. Multi-Tenant Attack Scenario Simulations

### Scenario 1: Hotel A Receptionist Attempts to Read Hotel B Reservations
- **Attack Vector:** Receptionist from Hotel A sends a request querying reservations for Hotel B (e.g., via `fetchReservationsAction(hotel_b_id)` or client Supabase query).
- **Layer 1 Protection (Server Action):** `authenticatePropertySession(hotel_b_id)` queries `property_memberships` for `user_id = receptionist.id` and `property_id = hotel_b_id`. Check returns null; action throws `"Access denied. You do not have an active membership for this property."`
- **Layer 2 Protection (PostgreSQL RLS):** If the attacker bypasses the Server Action and executes `supabase.from('reservations').select('*').eq('property_id', hotel_b_id)`, the RLS policy `reservations_select_policy` evaluates `public.user_belongs_to_property(auth.uid(), property_id)`. The function returns `false`. PostgREST returns `[]` (0 rows).
- **Result:** **PROVEN PROTECTED.**

---

### Scenario 2: Hotel A Manager Attempts to Modify Hotel B Room Rates
- **Attack Vector:** Manager from Hotel A attempts `UPDATE public.room_types SET base_rate = 3000 WHERE property_id = hotel_b_id`.
- **Layer 1 Protection (Server Action):** `authenticateRoomsSession` rejects the operation with `"Access denied: No active membership for this property."`
- **Layer 2 Protection (PostgreSQL RLS):** The UPDATE policy on `room_types` requires `public.user_has_property_role(auth.uid(), property_id, ARRAY['HOTEL_OWNER', 'GENERAL_MANAGER'])`. Because the caller only holds the General Manager role in Hotel A, the policy evaluates to `false`. Zero rows updated.
- **Result:** **PROVEN PROTECTED.**

---

### Scenario 3: Staff Member Changes `property_id` in a Sensitive Request
- **Attack Vector:** A rogue Front Desk staff member in Hotel A captures a check-in payload and replaces `propertyId` with Hotel B's UUID.
- **Layer 1 Protection (Server Action):** Server Action validates caller's membership against the supplied `propertyId`. Request is immediately terminated.
- **Layer 2 Protection (Database Triggers):** If the attacker attempts to link entities across properties (e.g. posting a charge for Hotel B into a folio belonging to Hotel A), trigger `trg_check_folio_charge_tenant` triggers:
  ```sql
  IF v_folio.property_id <> NEW.property_id THEN
      RAISE EXCEPTION 'Cross-tenant violation: folio % belongs to property %, not %';
  END IF;
  ```
- **Result:** **PROVEN PROTECTED against cross-property data linking.**

---

### Scenario 4: User Invokes an RPC Directly via Supabase Client (Bypassing UI)
- **Attack Vector:** An attacker discovers Supabase REST RPC endpoints and issues `POST /rest/v1/rpc/post_manual_folio_charge` with Hotel B's `folio_id` and `property_id`.
- **Protection Analysis:**
  - `post_manual_folio_charge` is `SECURITY DEFINER` and runs as database superuser.
  - The function does **not** call `auth.uid()` or verify `property_memberships`.
  - The function verifies that `folio_id` belongs to `property_id`, but does **not verify that the caller belongs to `property_id`**.
- **Result:** **VULNERABLE.** An authenticated user from Hotel A can successfully post charges to Hotel B's guest folio if they know the UUIDs.

---

### Scenario 5: Removed Staff Member Attempts to Reuse Old Session
- **Attack Vector:** A terminated employee retains an unexpired Supabase JWT cookie (valid up to 60 minutes) and attempts to perform PMS operations.
- **Layer 1 Protection (Server Actions):** Server Actions query `property_memberships` with `.in("status", ["active", "ACTIVE"])` on **every single request**. When the user's status is toggled to `'inactive'`, all Server Actions immediately reject requests.
- **Layer 2 Protection (PostgreSQL RLS):** RLS policies evaluate `public.user_belongs_to_property(auth.uid(), property_id)` on every query. The function joins `property_memberships` and requires `pm.status = 'active'`. Direct database queries immediately return 0 rows.
- **Leakage Exception:** Because `public.restaurant_orders` and `public.kitchen_tickets` have `USING (true)` for `anon, authenticated`, the terminated employee **can still view real-time restaurant orders and kitchen tickets** until the database RLS policies are patched.
- **Result:** **CORE PMS PROTECTED; KDS / DINING DATA LEAKING.**

---

### Scenario 6: User Attempts to Access Another Hotel's Guest Folio by UUID
- **Attack Vector:** An attacker crafts a direct SQL query: `SELECT * FROM public.guest_folios WHERE id = '<hotel_b_folio_uuid>'`.
- **Protection Analysis:** RLS policy `"Staff can view property folios"` evaluates `public.user_belongs_to_property(auth.uid(), property_id)`. Because the caller has no membership in Hotel B, PostgREST filters out the row.
- **Result:** **PROVEN PROTECTED.**

---

### Scenario 7: Owner Switches Between Properties Without Valid Membership
- **Attack Vector:** The owner of Hotel 1 and Hotel 2 manually alters the `stayhub_active_property_id` cookie to Hotel 3's UUID (a property they do not own).
- **Protection Analysis:**
  - In `AuthProvider` (`src/lib/auth/context.tsx`), the client fetches all properties where the user has active membership. It checks if the cookie matches any authorized property. Since Hotel 3 is not in their authorized list, the context falls back to Hotel 1.
  - Any Server Action invoked with Hotel 3's ID verifies `property_memberships` in the database and returns an access denied error.
- **Result:** **PROVEN PROTECTED.**

---

## 8. Security Findings & Risk Classification

### CRITICAL (P0)

1. **Unrestricted Public Read on KDS & Restaurant Orders:**
   - *Evidence:* `supabase/migrations/20260927000004_realtime_kds_order_sync_and_anon_rls.sql` (lines 18–38):
     ```sql
     CREATE POLICY rls_restaurant_orders_select_anon ON public.restaurant_orders
       FOR SELECT TO anon, authenticated USING (true);
     ```
   - *Impact:* Complete disclosure of guest names, room numbers, dietary notes, order totals, and dining history to anyone on the internet holding the public anon API key.
   - *Remediation:* Drop `rls_restaurant_orders_select_anon` and enforce tenant scoping:
     ```sql
     USING (public.user_belongs_to_property(auth.uid(), property_id))
     ```
     For contactless guest ordering, restrict guest read access via valid guest session tokens (`guest_sessions`).

2. **Unauthenticated `SECURITY DEFINER` Billing RPCs:**
   - *Evidence:* `public.post_manual_folio_charge`, `public.void_folio_charge`, `public.refund_folio_payment`, and `public.void_invoice` in `supabase/migrations/20260925000018_create_billing_and_folios.sql`.
   - *Impact:* Any authenticated user across any hotel can bypass the Next.js UI and invoke these RPCs directly via PostgREST to tamper with folios, post fake charges, or void tax invoices in competing properties.
   - *Remediation:* Add mandatory caller validation at the beginning of each billing RPC:
     ```sql
     IF NOT public.user_has_property_role(auth.uid(), p_property_id, ARRAY['SUPER_ADMIN', 'HOTEL_OWNER', 'GENERAL_MANAGER', 'FRONT_DESK']) THEN
         RAISE EXCEPTION 'Unauthorized: insufficient property billing permissions';
     END IF;
     ```

3. **Search Path Hijacking in Maintenance RPCs:**
   - *Evidence:* 16 `SECURITY DEFINER` functions in `supabase/migrations/20260925000013_create_maintenance_management.sql` omit `SET search_path = public`.
   - *Impact:* Known PostgreSQL privilege escalation vulnerability where malicious schemas can shadow standard functions executed under superuser privileges.
   - *Remediation:* Add `SET search_path = public` to all `SECURITY DEFINER` function definitions.

---

### HIGH (P1)

1. **Hardcoded Default Password on Staff Provisioning:**
   - *Evidence:* `src/lib/staff/actions.ts` (line 110): `password: "StayHub@2026"`.
   - *Impact:* All newly invited staff members share the identical default password. If a staff member does not change their password immediately, anyone who knows their email can access their account.
   - *Remediation:* Generate cryptographically secure one-time invitation tokens or trigger Supabase `inviteUserByEmail` rather than hardcoding passwords.

2. **Missing Role Check in `createStaffMemberAction`:**
   - *Evidence:* `src/lib/staff/actions.ts` (lines 46–55): `verifyAuth` only checks if the user has an active membership, without validating whether their role is Manager or Owner.
   - *Impact:* A receptionist or maintenance worker can call `createStaffMemberAction` to add arbitrary staff members and provision auth accounts.
   - *Remediation:* Enforce `if (!["SUPER_ADMIN", "HOTEL_OWNER", "GENERAL_MANAGER"].includes(auth.roleCode)) return { error: "Access denied" };`.

3. **Ignored Property Scope in `expenses/actions.ts`:**
   - *Evidence:* `src/lib/expenses/actions.ts` (lines 37–65): `authenticatePropertySession(_propertyId?: string)` checks `organization_members` instead of `property_memberships`.
   - *Impact:* Any organization member can view and modify hotel expenses across all properties in the chain, violating property isolation.
   - *Remediation:* Update `expenses/actions.ts` to validate `property_memberships` using the active `propertyId`.

4. **Global `is_platform_super_admin` Bypass:**
   - *Evidence:* `supabase/migrations/20260925000002_create_rls_helpers.sql` (lines 7–18):
     ```sql
     SELECT EXISTS (
       SELECT 1 FROM public.property_memberships pm
       JOIN public.roles r ON r.id = pm.role_id
       WHERE pm.user_id = check_user_id AND pm.status = 'active' AND r.code = 'SUPER_ADMIN'
     );
     ```
   - *Impact:* If an external contractor or local staff is mistakenly granted `SUPER_ADMIN` in *any single test property*, they automatically gain bypass privileges across *all properties* on the platform.
   - *Remediation:* Restrict `SUPER_ADMIN` checks to an explicit `platform_administrators` table or verify that the role is granted under a designated platform organization.

---

### MEDIUM (P2)

1. **Unvalidated Property Switching Action:**
   - *Evidence:* `src/lib/auth/actions.ts` (lines 176–184): `switchActivePropertyAction(propertyId)` writes the cookie without verifying that the caller belongs to `propertyId`.
   - *Impact:* While `context.tsx` and Server Actions independently validate the cookie, writing unvalidated state creates confusion in logging and telemetry.
   - *Remediation:* Query `property_memberships` before setting the cookie.

2. **Public Room Listing Exposure:**
   - *Evidence:* `supabase/migrations/20260927000003_fix_pos_fk_and_guest_dining_rls.sql` (line 47): `CREATE POLICY rooms_public_read ON public.rooms FOR SELECT TO public USING (is_active = true)`.
   - *Impact:* Discloses all physical room numbers, floors, and room type IDs across all hotels to anonymous users.
   - *Remediation:* Scope public room reading to public booking routes via property slug filtering.

---

## 9. Recommended Remediation Roadmap

```mermaid
flowchart LR
    P0["P0: Immediate (Hotfix)"] --> P1["P1: High Priority (Sprint 1)"]
    P1 --> P2["P2: Medium Priority (Sprint 2)"]

    subgraph SG_P0["Critical Fixes"]
        P0_1["Drop USING (true) on KDS & Restaurant Orders"]
        P0_2["Add auth.uid() & tenancy checks to Billing RPCs"]
        P0_3["Add SET search_path = public to all Maintenance RPCs"]
    end

    subgraph SG_P1["High Priority Fixes"]
        P1_1["Replace StayHub@2026 with Supabase Invite Emails"]
        P1_2["Add Manager role check to createStaffMemberAction"]
        P1_3["Scope expenses/actions.ts to property_memberships"]
        P1_4["Isolate SUPER_ADMIN to platform admin table"]
    end

    subgraph SG_P2["Hardening Fixes"]
        P2_1["Validate property membership in switchActivePropertyAction"]
        P2_2["Scope rooms_public_read to booking engine only"]
        P2_3["Alter financial ledger FKs to ON DELETE RESTRICT"]
    end

    P0 --- SG_P0
    P1 --- SG_P1
    P2 --- SG_P2
```

---

## 10. Unresolved Business-Owner Security Decisions

1. **Multi-Property Staff Floating:**
   - *Question:* Will any operational staff (e.g. Area General Manager, Regional Executive Chef, Cluster Financial Controller) legitimately work across multiple hotels in the chain, or must staff accounts strictly belong to exactly one hotel?
   - *Impact:* Dictates whether the staff management UI allows assigning secondary property memberships to non-owner staff.

2. **Contactless In-Room QR Ordering Security:**
   - *Question:* Should guests scanning in-room QR codes be granted temporary anonymous session tokens tied to their room, or must they authenticate via OTP/phone number before viewing menus and placing orders?
   - *Impact:* Determines the security model replacing the current `USING (true)` policy on restaurant orders and guest requests.

3. **Staff Password Policy & Self-Service Onboarding:**
   - *Question:* When hotel managers onboard new receptionists and housekeepers, should staff receive an email invitation link to set their own password, or should managers set an initial temporary password that forces a change on first login?
   - *Impact:* Guides the replacement of the hardcoded `"StayHub@2026"` auto-provisioning logic in `src/lib/staff/actions.ts`.

4. **Super Admin Platform Governance:**
   - *Question:* Who holds the `SUPER_ADMIN` role? Is it restricted to the software engineering agency/vendor, or does the hotel chain owner hold platform superuser rights?
   - *Impact:* Defines the hierarchy separating platform-level maintenance from property-level ownership.

---
*End of Audit Report 19. Deliverable saved to `project-audit/19-authentication-rbac-and-multitenant-security.md`.*
