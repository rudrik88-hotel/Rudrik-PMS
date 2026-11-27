# STAYHUB PMS — TABLE INVENTORY RECONCILIATION
## Reconciling 83 Domain Target, 85 Physical Base Tables, 82 Logical Entities, and 80 Legacy Tables (FIX-10)

> [!IMPORTANT]
> **GROUND TRUTH RECONCILIATION & DOMAIN BOUNDARY (FIX-10)**:
> This document resolves all historical and review questions regarding database table counts across the StayHub PMS repository.
> It defines and reconciles the four distinct numbers referenced across audit reports:
> 1. **82 Legacy Logical Entities**: The conceptual business entities specified in early PMS domain modeling.
> 2. **80 Legacy Physical Base Tables**: The actual physical tables created via `CREATE TABLE` across Migrations 01 through 43.
> 3. **83 Product-Domain Target Tables (POD-01 Option A)**: The approved target comprising 82 logical business entities plus the dedicated statutory `property_tax_settings` table (Table 83).
> 4. **85 Physical Base Tables**: The exact physical count of base tables created via `CREATE TABLE IF NOT EXISTS` in the PostgreSQL `public` schema across all 44 migrations (80 legacy + 5 Phase 2A tables).

---

## 1. Definitive Taxonomy & Category Mapping

| Category Identifier | Count | Definition & Architectural Scope | Source / Reference |
| :--- | :---: | :--- | :--- |
| **Legacy Logical Entities** | **82** | Conceptual hotel business entities defined in initial business domain specifications (Reports 39, 41). | Functional domain models (Reservations, Folios, Inventory, F&B, HR, Guests). |
| **Legacy Physical Base Tables** | **80** | Actual relational tables instantiated in PostgreSQL via `CREATE TABLE` in Migrations 01 through 43. | Two logical entities were modeled as embedded JSONB columns rather than physical tables: `folio_charge_taxes` is stored inline as `folio_charges.tax_amount`, and `rate_plans` is embedded in room configurations. |
| **POD-01 Target Tables** | **83** | The Product Owner approved domain scope (Option A), incorporating the 82 business entities plus 1 dedicated statutory tax configuration entity. | Product Owner Decision POD-01 Option A, establishing Table 83 (`property_tax_settings`). |
| **Phase 2A Domain Table** | **1** | Table 83: `property_tax_settings` authored in Migration 44 to fulfill POD-01 Option A. | Migration 44 (L416). |
| **Phase 2A Infrastructure Tables** | **4** | Operational, security, audit, and queue tables supporting platform admin bootstrap and encrypted webhook ingestion. | Migration 44: `platform_admin_bootstrap_state`, `platform_admin_audit_events`, `payment_gateway_events`, `payment_webhook_attempts`. |
| **TOTAL PHYSICAL BASE TABLES** | **85** | Exactly 85 tables created via `CREATE TABLE IF NOT EXISTS` in PostgreSQL `public` schema across all 44 migrations. | Complete mechanical catalog below (80 legacy + 5 Phase 2A). |

---

## 2. Reconciling Review Discrepancies (Why 86 Was Mistakenly Cited)

Earlier static review passes referenced 86 tables based on:
1. 80 legacy migration tables.
2. An assumption of 6 Phase 2A tables (presuming `folio_charge_taxes` was created as a separate table, or that `data_encryption_keys` existed as a standalone relational table).

**Ground Truth Verification:**
- `folio_charges` stores tax data directly on the charge row via column `tax_amount`; no separate `folio_charge_taxes` table exists.
- Data Encryption Keys (DEKs) are enveloped into `payment_gateway_events.payload_dek_wrapped` rather than stored in a separate table.
- PostgreSQL database views (such as `room_occupancy_overview`) are virtual relation views (`CREATE VIEW`), not physical base tables (`relkind = 'r'`).
- Consequently, exactly **5 base tables** were authored in Migration 44, bringing the exact physical base table total to **85**.

---

## 3. Complete Mechanical Catalog of All 85 Base Tables

| # | Table Name | Source Migration | Architecture Layer / Functional Domain | Category |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `aiosell_property_configs` | `20261001000001_create_aiosell_channel_manager.sql` (L8) | Channel Manager & OTA | Legacy Base Table (1/80) |
| 2 | `aiosell_room_mappings` | `20261001000001_create_aiosell_channel_manager.sql` (L32) | Channel Manager & OTA | Legacy Base Table (2/80) |
| 3 | `aiosell_webhook_events` | `20261001000001_create_aiosell_channel_manager.sql` (L51) | Channel Manager & OTA | Legacy Base Table (3/80) |
| 4 | `expense_audit_logs` | `20260928000005_create_hotel_expenses_and_business_bi.sql` (L35) | Legacy Domain Entity | Legacy Base Table (4/80) |
| 5 | `expense_categories` | `20260925000020_create_staff_and_expenses.sql` (L111) | Staff & Human Resources | Legacy Base Table (5/80) |
| 6 | `expenses` | `20260928000005_create_hotel_expenses_and_business_bi.sql` (L5) | Legacy Domain Entity | Legacy Base Table (6/80) |
| 7 | `floors` | `20260925000005_create_room_management.sql` (L7) | Rooms & Inventory | Legacy Base Table (7/80) |
| 8 | `folio_charges` | `20260925000018_create_billing_and_folios.sql` (L82) | Billing, Folios & Invoicing | Legacy Base Table (8/80) |
| 9 | `folio_events` | `20260925000018_create_billing_and_folios.sql` (L212) | Billing, Folios & Invoicing | Legacy Base Table (9/80) |
| 10 | `folio_payments` | `20260925000018_create_billing_and_folios.sql` (L118) | Billing, Folios & Invoicing | Legacy Base Table (10/80) |
| 11 | `folio_refunds` | `20260925000018_create_billing_and_folios.sql` (L142) | Billing, Folios & Invoicing | Legacy Base Table (11/80) |
| 12 | `goods_receipt_items` | `20260925000019_create_inventory_and_suppliers.sql` (L185) | Inventory & Purchasing | Legacy Base Table (12/80) |
| 13 | `goods_receipts` | `20260925000019_create_inventory_and_suppliers.sql` (L173) | Inventory & Purchasing | Legacy Base Table (13/80) |
| 14 | `guest_folios` | `20260925000018_create_billing_and_folios.sql` (L54) | Billing, Folios & Invoicing | Legacy Base Table (14/80) |
| 15 | `guest_notes` | `20260925000011_extend_guests_crm.sql` (L95) | Legacy Domain Entity | Legacy Base Table (15/80) |
| 16 | `guest_preferences` | `20260925000011_extend_guests_crm.sql` (L51) | Legacy Domain Entity | Legacy Base Table (16/80) |
| 17 | `guest_qr_codes` | `20260925000016_create_guest_qr_portal.sql` (L20) | Legacy Domain Entity | Legacy Base Table (17/80) |
| 18 | `guest_service_request_events` | `20260925000017_create_guest_ordering_and_services.sql` (L87) | Legacy Domain Entity | Legacy Base Table (18/80) |
| 19 | `guest_service_requests` | `20260925000017_create_guest_ordering_and_services.sql` (L13) | Legacy Domain Entity | Legacy Base Table (19/80) |
| 20 | `guest_sessions` | `20260925000016_create_guest_qr_portal.sql` (L46) | Legacy Domain Entity | Legacy Base Table (20/80) |
| 21 | `guests` | `20260925000007_create_reservations_schema.sql` (L11) | Legacy Domain Entity | Legacy Base Table (21/80) |
| 22 | `housekeeping_inspections` | `20260925000012_create_housekeeping_management.sql` (L40) | Housekeeping & Operations | Legacy Base Table (22/80) |
| 23 | `housekeeping_tasks` | `20260925000012_create_housekeeping_management.sql` (L7) | Housekeeping & Operations | Legacy Base Table (23/80) |
| 24 | `inventory_batches` | `20260925000019_create_inventory_and_suppliers.sql` (L89) | Inventory & Purchasing | Legacy Base Table (24/80) |
| 25 | `inventory_categories` | `20260925000019_create_inventory_and_suppliers.sql` (L4) | Inventory & Purchasing | Legacy Base Table (25/80) |
| 26 | `inventory_items` | `20260925000019_create_inventory_and_suppliers.sql` (L27) | Inventory & Purchasing | Legacy Base Table (26/80) |
| 27 | `inventory_locations` | `20260925000019_create_inventory_and_suppliers.sql` (L15) | Inventory & Purchasing | Legacy Base Table (27/80) |
| 28 | `inventory_stock` | `20260925000019_create_inventory_and_suppliers.sql` (L104) | Inventory & Purchasing | Legacy Base Table (28/80) |
| 29 | `inventory_stock_movements` | `20260925000019_create_inventory_and_suppliers.sql` (L120) | Inventory & Purchasing | Legacy Base Table (29/80) |
| 30 | `inventory_transfer_items` | `20260925000019_create_inventory_and_suppliers.sql` (L217) | Inventory & Purchasing | Legacy Base Table (30/80) |
| 31 | `inventory_transfers` | `20260925000019_create_inventory_and_suppliers.sql` (L200) | Inventory & Purchasing | Legacy Base Table (31/80) |
| 32 | `invoice_items` | `20260925000018_create_billing_and_folios.sql` (L194) | Billing, Folios & Invoicing | Legacy Base Table (32/80) |
| 33 | `invoices` | `20260925000018_create_billing_and_folios.sql` (L160) | Billing, Folios & Invoicing | Legacy Base Table (33/80) |
| 34 | `kitchen_stations` | `20260925000015_create_kitchen_display_system.sql` (L31) | F&B, POS & Kitchen Stations | Legacy Base Table (34/80) |
| 35 | `kitchen_ticket_events` | `20260925000015_create_kitchen_display_system.sql` (L101) | F&B, POS & Kitchen Stations | Legacy Base Table (35/80) |
| 36 | `kitchen_ticket_items` | `20260925000015_create_kitchen_display_system.sql` (L80) | F&B, POS & Kitchen Stations | Legacy Base Table (36/80) |
| 37 | `kitchen_tickets` | `20260925000015_create_kitchen_display_system.sql` (L61) | F&B, POS & Kitchen Stations | Legacy Base Table (37/80) |
| 38 | `maintenance_assets` | `20260925000013_create_maintenance_management.sql` (L7) | Housekeeping & Operations | Legacy Base Table (38/80) |
| 39 | `maintenance_schedules` | `20260925000013_create_maintenance_management.sql` (L81) | Housekeeping & Operations | Legacy Base Table (39/80) |
| 40 | `maintenance_work_order_events` | `20260925000013_create_maintenance_management.sql` (L62) | Housekeeping & Operations | Legacy Base Table (40/80) |
| 41 | `maintenance_work_orders` | `20260925000013_create_maintenance_management.sql` (L25) | Housekeeping & Operations | Legacy Base Table (41/80) |
| 42 | `menu_categories` | `20260925000014_create_restaurant_pos_management.sql` (L80) | F&B, POS & Kitchen Stations | Legacy Base Table (42/80) |
| 43 | `menu_item_inventory_items` | `20260925000019_create_inventory_and_suppliers.sql` (L228) | Inventory & Purchasing | Legacy Base Table (43/80) |
| 44 | `menu_item_kitchen_stations` | `20260925000015_create_kitchen_display_system.sql` (L47) | F&B, POS & Kitchen Stations | Legacy Base Table (44/80) |
| 45 | `menu_items` | `20260925000014_create_restaurant_pos_management.sql` (L95) | F&B, POS & Kitchen Stations | Legacy Base Table (45/80) |
| 46 | `notification_preferences` | `20260926000001_phase21_notifications_integrations_booking.sql` (L32) | Legacy Domain Entity | Legacy Base Table (46/80) |
| 47 | `notifications` | `20260926000001_phase21_notifications_integrations_booking.sql` (L6) | Legacy Domain Entity | Legacy Base Table (47/80) |
| 48 | `organizations` | `20260925000001_create_identity_and_tenancy.sql` (L10) | Identity & Multi-Tenancy | Legacy Base Table (48/80) |
| 49 | `payment_gateway_events` | `20261120000001_phase2a_architecture_closure.sql` (L903) | **Phase 2A Security & Ingestion Infrastructure** | Phase 2A Table (1/5) |
| 50 | `payment_webhook_attempts` | `20261120000001_phase2a_architecture_closure.sql` (L934) | **Phase 2A Security & Ingestion Infrastructure** | Phase 2A Table (2/5) |
| 51 | `permissions` | `20260929000001_create_granular_permission_schema.sql` (L8) | Legacy Domain Entity | Legacy Base Table (49/80) |
| 52 | `platform_admin_audit_events` | `20261120000001_phase2a_architecture_closure.sql` (L84) | **Phase 2A Security & Ingestion Infrastructure** | Phase 2A Table (3/5) |
| 53 | `platform_admin_bootstrap_state` | `20261120000001_phase2a_architecture_closure.sql` (L112) | **Phase 2A Security & Ingestion Infrastructure** | Phase 2A Table (4/5) |
| 54 | `profiles` | `20260925000001_create_identity_and_tenancy.sql` (L51) | Identity & Multi-Tenancy | Legacy Base Table (50/80) |
| 55 | `properties` | `20260925000001_create_identity_and_tenancy.sql` (L24) | Identity & Multi-Tenancy | Legacy Base Table (51/80) |
| 56 | `property_integrations` | `20260926000001_phase21_notifications_integrations_booking.sql` (L57) | Legacy Domain Entity | Legacy Base Table (52/80) |
| 57 | `property_memberships` | `20260925000001_create_identity_and_tenancy.sql` (L74) | Identity & Multi-Tenancy | Legacy Base Table (53/80) |
| 58 | `property_online_booking_settings` | `20260926000001_phase21_notifications_integrations_booking.sql` (L72) | Legacy Domain Entity | Legacy Base Table (54/80) |
| 59 | `property_role_permissions` | `20260929000001_create_granular_permission_schema.sql` (L36) | Legacy Domain Entity | Legacy Base Table (55/80) |
| 60 | `property_tax_settings` | `20261120000001_phase2a_architecture_closure.sql` (L416) | **POD-01 Table 83: Statutory Tax Configuration** | Phase 2A Table (5/5) / Table 83 |
| 61 | `purchase_order_items` | `20260925000019_create_inventory_and_suppliers.sql` (L157) | Inventory & Purchasing | Legacy Base Table (56/80) |
| 62 | `purchase_orders` | `20260925000019_create_inventory_and_suppliers.sql` (L135) | Inventory & Purchasing | Legacy Base Table (57/80) |
| 63 | `reservation_rooms` | `20260925000007_create_reservations_schema.sql` (L73) | Legacy Domain Entity | Legacy Base Table (58/80) |
| 64 | `reservations` | `20260925000007_create_reservations_schema.sql` (L36) | Legacy Domain Entity | Legacy Base Table (59/80) |
| 65 | `restaurant_areas` | `20260925000014_create_restaurant_pos_management.sql` (L48) | F&B, POS & Kitchen Stations | Legacy Base Table (60/80) |
| 66 | `restaurant_order_events` | `20260925000014_create_restaurant_pos_management.sql` (L164) | F&B, POS & Kitchen Stations | Legacy Base Table (61/80) |
| 67 | `restaurant_order_items` | `20260925000014_create_restaurant_pos_management.sql` (L145) | F&B, POS & Kitchen Stations | Legacy Base Table (62/80) |
| 68 | `restaurant_orders` | `20260925000014_create_restaurant_pos_management.sql` (L115) | F&B, POS & Kitchen Stations | Legacy Base Table (63/80) |
| 69 | `restaurant_tables` | `20260925000014_create_restaurant_pos_management.sql` (L63) | F&B, POS & Kitchen Stations | Legacy Base Table (64/80) |
| 70 | `restaurants` | `20260925000014_create_restaurant_pos_management.sql` (L31) | F&B, POS & Kitchen Stations | Legacy Base Table (65/80) |
| 71 | `role_default_permissions` | `20260929000001_create_granular_permission_schema.sql` (L24) | Legacy Domain Entity | Legacy Base Table (66/80) |
| 72 | `roles` | `20260925000001_create_identity_and_tenancy.sql` (L64) | Identity & Multi-Tenancy | Legacy Base Table (67/80) |
| 73 | `room_types` | `20260925000005_create_room_management.sql` (L30) | Rooms & Inventory | Legacy Base Table (68/80) |
| 74 | `rooms` | `20260925000005_create_room_management.sql` (L57) | Rooms & Inventory | Legacy Base Table (69/80) |
| 75 | `staff_attendance` | `20260925000020_create_staff_and_expenses.sql` (L49) | Staff & Human Resources | Legacy Base Table (70/80) |
| 76 | `staff_departments` | `20260925000020_create_staff_and_expenses.sql` (L5) | Staff & Human Resources | Legacy Base Table (71/80) |
| 77 | `staff_expense_receipts` | `20260925000020_create_staff_and_expenses.sql` (L146) | Staff & Human Resources | Legacy Base Table (72/80) |
| 78 | `staff_expenses` | `20260925000020_create_staff_and_expenses.sql` (L122) | Staff & Human Resources | Legacy Base Table (73/80) |
| 79 | `staff_leave_requests` | `20260925000020_create_staff_and_expenses.sql` (L94) | Staff & Human Resources | Legacy Base Table (74/80) |
| 80 | `staff_members` | `20260925000020_create_staff_and_expenses.sql` (L17) | Staff & Human Resources | Legacy Base Table (75/80) |
| 81 | `staff_shift_assignments` | `20260925000020_create_staff_and_expenses.sql` (L80) | Staff & Human Resources | Legacy Base Table (76/80) |
| 82 | `staff_shifts` | `20260925000020_create_staff_and_expenses.sql` (L66) | Staff & Human Resources | Legacy Base Table (77/80) |
| 83 | `stays` | `20260925000009_create_stays_schema.sql` (L9) | Legacy Domain Entity | Legacy Base Table (78/80) |
| 84 | `supplier_contacts` | `20260925000019_create_inventory_and_suppliers.sql` (L75) | Inventory & Purchasing | Legacy Base Table (79/80) |
| 85 | `suppliers` | `20260925000019_create_inventory_and_suppliers.sql` (L51) | Inventory & Purchasing | Legacy Base Table (80/80) |

---

## 4. Test Verification Assertion

In accordance with finding FIX-10, Test C-01 in `test/source-gate/compat.test.ts` enforces:
```typescript
// FIX-10: Exact 85 base tables (80 legacy + 5 Phase 2A tables including Table 83 property_tax_settings)
expect(parseInt(res.rows[0].count, 10)).toBe(85);
```
