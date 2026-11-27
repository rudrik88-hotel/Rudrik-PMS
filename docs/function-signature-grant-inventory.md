# STAYHUB PMS — FUNCTION SIGNATURE AND GRANT INVENTORY (CORRECTED)
## Authoritative Callable Routines & Least-Privilege Grant Matrix

> [!IMPORTANT]
> **Phase 2A Corrected Baseline**: Fully reconciled against authored SQL migrations 1–44 (R46-01 through R46-06). Preserves `get_folio_balance` JSONB contract, restores 5-parameter `refund_folio_payment` identity, enforces actor identity assertions, and documents all SECURITY DEFINER grants.

---

## 1. Catalog Arithmetic Reconciliation

$$\mathbf{129 \text{ Legacy Signatures}} - \mathbf{6 \text{ Retired Overloads}} = \mathbf{123 \text{ Core Legacy Functions}}$$
$$\mathbf{123 \text{ Core Legacy Functions}} + \mathbf{1 \text{ Public Booking RPC}} = \mathbf{124 \text{ Canonical Core Functions}}$$
$$\mathbf{124 \text{ Canonical Core Functions}} + \mathbf{14 \text{ Phase 2 Extension Functions}} = \mathbf{138 \text{ Deduplicated Target Functions}}$$

---

## 2. Phase 2 Extension Functions Inventory (Authored in Migration 44)

| # | Exact Callable Signature | Security Mode | search_path | Execution Grants | Implementation Status |
| :---: | :--- | :---: | :---: | :--- | :---: |
| 1 | `claim_and_process_payment_webhook(VARCHAR, INTEGER, INTEGER)` | DEFINER | `pg_catalog, public` | `service_role` | **FULLY IMPLEMENTED** |
| 2 | `ingest_payment_gateway_event(UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BYTEA, BYTEA, BYTEA, VARCHAR, BYTEA)` | DEFINER | `pg_catalog, public` | `service_role` | **FULLY IMPLEMENTED** (10 params, zero JSONB) |
| 3 | `complete_payment_webhook_event(UUID, UUID, JSONB)` | DEFINER | `pg_catalog, public` | `service_role` | **FULLY IMPLEMENTED** |
| 4 | `fail_payment_webhook_event(UUID, UUID, VARCHAR, TEXT, BOOLEAN)` | DEFINER | `pg_catalog, public` | `service_role` | **FULLY IMPLEMENTED** (Strict lease fencing on final UPDATE) |
| 5 | `renew_payment_webhook_lease(UUID, UUID, INTEGER)` | DEFINER | `pg_catalog, public` | `service_role` | **FULLY IMPLEMENTED** |
| 6 | `process_gateway_refund_webhook_event(UUID, UUID, VARCHAR, VARCHAR, NUMERIC, VARCHAR, VARCHAR, VARCHAR, TEXT)` | DEFINER | `pg_catalog, public` | `service_role` | **FULLY IMPLEMENTED** (Independent candidate resolution & sanitization) |
| 7 | `delete_draft_purchase_order(UUID, UUID)` | DEFINER | `pg_catalog, public` | `authenticated, service_role` | **FULLY IMPLEMENTED** (Tenant guard & draft status check) |
| 8 | `refund_folio_payment_v4(UUID, UUID, NUMERIC, TEXT, VARCHAR, UUID)` | DEFINER | `pg_catalog, public` | `authenticated, service_role` | **FULLY IMPLEMENTED** (Advisory lock, capacity reservation, actor auth) |
| 9 | `refund_folio_payment(UUID, UUID, NUMERIC, TEXT, UUID)` | DEFINER | `pg_catalog, public` | `authenticated, service_role` | **FULLY IMPLEMENTED** (Exact legacy 5-param wrapper) |
| 10 | `get_folio_balance(UUID, UUID)` | DEFINER | `pg_catalog, public` | `authenticated, service_role` | **FULLY IMPLEMENTED** (Preserves JSONB return contract) |
| 11 | `bootstrap_initial_platform_admin(TEXT, TEXT)` | DEFINER | `pg_catalog, public` | `authenticated, service_role` | **FULLY IMPLEMENTED** (Initial bootstrap cutover) |
| 12 | `system_set_platform_admin_status(UUID, BOOLEAN, UUID, TEXT)` | DEFINER | `pg_catalog, public` | `service_role` | **FULLY IMPLEMENTED** (Dual-attributed administrative elevation) |
| 13 | `system_purge_expired_sessions(INTEGER)` | DEFINER | `pg_catalog, public` | `service_role` | **FULLY IMPLEMENTED** |
| 14 | `sanitize_financial_audit_reason(TEXT, TEXT)` | IMMUTABLE | `pg_catalog, public` | `authenticated, service_role` | **FULLY IMPLEMENTED** |
| 15 | `process_night_audit(UUID, DATE)` | DEFINER | `pg_catalog, public` | `authenticated, service_role` | **STUB (Pending full pipeline)** |
| 16 | `handle_aiosell_webhook(UUID, JSONB, TEXT)` | DEFINER | `pg_catalog, public` | `service_role` | **STUB (Pending channel manager ingress)** |
| 17 | `purge_archived_webhook_events(INTEGER)` | DEFINER | `pg_catalog, public` | **DISABLED (REVOKED)** | **DISABLED (Awaiting cold storage archive export)** |

---

## 3. Strict Least-Privilege Grants & Anon Boundary
- Role `anon`: Permitted execution on exactly **1 function**: `public.get_public_booking_settings(VARCHAR)`.
- All other 137 functions have explicit `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon;`.
- Privileged webhook worker RPCs restricted exclusively to `service_role`.

---

## 4. Retired Overloads (Formally Dropped in Migration 44)
1. `check_out_stay(UUID, UUID)` (2 params)
2. `check_out_stay(UUID, UUID, BOOLEAN)` (3 params)
3. `create_guest_qr_code(UUID, VARCHAR, VARCHAR, VARCHAR, UUID, UUID, TIMESTAMPTZ, UUID)` (8 params)
4. `rotate_guest_qr_code(UUID, UUID, VARCHAR, UUID)` (4 params)
5. `create_guest_food_order(VARCHAR, UUID, JSONB, TEXT)` (4 params)
6. `assign_room_and_check_in_guest(..., 15 params)` (15 params)