# STAYHUB PMS — MIGRATION FILENAME AND VERSION INVENTORY (CORRECTED)
## Physical File Inventory of All 44 SQL Migrations & Collision Strategy

> [!IMPORTANT]
> **Phase 2A Corrected Baseline**: Generated directly from physical filesystem inspection of `supabase/migrations/`. In accordance with R46-29, the greenfield migration re-indexing decision is classified as **BLOCKED** pending a deployment history audit of shared/staging databases. All 44 historical filenames remain 100% untouched.

---

## Physical Migration Inventory Table (1 through 44)

| # | Physical Migration Filename on Disk | Version Prefix | Version Collision Note | Status |
| :---: | :--- | :---: | :--- | :---: |
| 1 | `20260925000001_create_identity_and_tenancy.sql` | `20260925000001` | Unique Version Prefix | Canonical Legacy Migration |
| 2 | `20260925000002_create_rls_helpers.sql` | `20260925000002` | Unique Version Prefix | Canonical Legacy Migration |
| 3 | `20260925000003_create_rls_policies.sql` | `20260925000003` | Unique Version Prefix | Canonical Legacy Migration |
| 4 | `20260925000004_create_onboarding_rpc.sql` | `20260925000004` | Unique Version Prefix | Canonical Legacy Migration |
| 5 | `20260925000005_create_room_management.sql` | `20260925000005` | Unique Version Prefix | Canonical Legacy Migration |
| 6 | `20260925000006_create_room_rls.sql` | `20260925000006` | Unique Version Prefix | Canonical Legacy Migration |
| 7 | `20260925000007_create_reservations_schema.sql` | `20260925000007` | Unique Version Prefix | Canonical Legacy Migration |
| 8 | `20260925000008_create_reservations_rls.sql` | `20260925000008` | Unique Version Prefix | Canonical Legacy Migration |
| 9 | `20260925000009_create_stays_schema.sql` | `20260925000009` | Unique Version Prefix | Canonical Legacy Migration |
| 10 | `20260925000010_create_stays_rls_and_rpc.sql` | `20260925000010` | Unique Version Prefix | Canonical Legacy Migration |
| 11 | `20260925000011_extend_guests_crm.sql` | `20260925000011` | Unique Version Prefix | Canonical Legacy Migration |
| 12 | `20260925000012_create_housekeeping_management.sql` | `20260925000012` | Unique Version Prefix | Canonical Legacy Migration |
| 13 | `20260925000013_create_maintenance_management.sql` | `20260925000013` | Unique Version Prefix | Canonical Legacy Migration |
| 14 | `20260925000014_create_restaurant_pos_management.sql` | `20260925000014` | Unique Version Prefix | Canonical Legacy Migration |
| 15 | `20260925000015_create_kitchen_display_system.sql` | `20260925000015` | Unique Version Prefix | Canonical Legacy Migration |
| 16 | `20260925000016_create_guest_qr_portal.sql` | `20260925000016` | Unique Version Prefix | Canonical Legacy Migration |
| 17 | `20260925000017_create_guest_ordering_and_services.sql` | `20260925000017` | Unique Version Prefix | Canonical Legacy Migration |
| 18 | `20260925000018_create_billing_and_folios.sql` | `20260925000018` | Unique Version Prefix | Canonical Legacy Migration |
| 19 | `20260925000019_create_inventory_and_suppliers.sql` | `20260925000019` | Unique Version Prefix | Canonical Legacy Migration |
| 20 | `20260925000020_create_staff_and_expenses.sql` | `20260925000020` | Unique Version Prefix | Canonical Legacy Migration |
| 21 | `20260926000001_phase21_notifications_integrations_booking.sql` | `20260926000001` | Unique Version Prefix | Canonical Legacy Migration |
| 22 | `20260926000002_phase22_production_hardening_indexes.sql` | `20260926000002` | Unique Version Prefix | Canonical Legacy Migration |
| 23 | `20260926000003_guest_qr_portal_token_resilience.sql` | `20260926000003` | Unique Version Prefix | Canonical Legacy Migration |
| 24 | `20260926000018_qr_request_dispatch_and_realtime.sql` | `20260926000018` | Unique Version Prefix | Canonical Legacy Migration |
| 25 | `20260926000019_fix_guest_service_request_events_actor.sql` | `20260926000019` | Unique Version Prefix | Canonical Legacy Migration |
| 26 | `20260927000001_phase7_food_ordering_e2e_sync.sql` | `20260927000001` | Collision Pair 1 (File A) | Canonical Legacy Migration |
| 27 | `20260927000001_seamless_demo_guest_qr_access.sql` | `20260927000001` | Collision Pair 1 (File B) | Canonical Legacy Migration |
| 28 | `20260927000002_enable_realtime_all_tables.sql` | `20260927000002` | Unique Version Prefix | Canonical Legacy Migration |
| 29 | `20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | `20260927000003` | Unique Version Prefix | Canonical Legacy Migration |
| 30 | `20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | `20260927000004` | Unique Version Prefix | Canonical Legacy Migration |
| 31 | `20260927000005_billing_recovery_and_rpc_repairs.sql` | `20260927000005` | Unique Version Prefix | Canonical Legacy Migration |
| 32 | `20260928000001_assign_room_and_pos_checkout_engine.sql` | `20260928000001` | Unique Version Prefix | Canonical Legacy Migration |
| 33 | `20260928000002_fix_checkout_profile_fk.sql` | `20260928000002` | Unique Version Prefix | Canonical Legacy Migration |
| 34 | `20260928000003_fix_assign_room_check_in_guest.sql` | `20260928000003` | Unique Version Prefix | Canonical Legacy Migration |
| 35 | `20260928000004_fix_assign_room_checked_in_status.sql` | `20260928000004` | Unique Version Prefix | Canonical Legacy Migration |
| 36 | `20260928000005_auto_post_pos_orders_to_room_folio.sql` | `20260928000005` | Collision Pair 2 (File A) | Canonical Legacy Migration |
| 37 | `20260928000005_create_hotel_expenses_and_business_bi.sql` | `20260928000005` | Collision Pair 2 (File B) | Canonical Legacy Migration |
| 38 | `20260929000001_create_granular_permission_schema.sql` | `20260929000001` | Unique Version Prefix | Canonical Legacy Migration |
| 39 | `20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | `20260929000002` | Unique Version Prefix | Canonical Legacy Migration |
| 40 | `20260929000003_fix_staff_assignment_tenant_and_fk.sql` | `20260929000003` | Unique Version Prefix | Canonical Legacy Migration |
| 41 | `20260930000001_add_guest_service_request_followup_rpc.sql` | `20260930000001` | Unique Version Prefix | Canonical Legacy Migration |
| 42 | `20261001000001_create_aiosell_channel_manager.sql` | `20261001000001` | Unique Version Prefix | Canonical Legacy Migration |
| 43 | `20261119000001_security_remediation.sql` | `20261119000001` | Unique Version Prefix | Canonical Legacy Migration |
| 44 | `20261120000001_phase2a_architecture_closure.sql` | `20261120000001` | Unique Version Prefix | Authored Phase 2A Master Migration |

---

## Re-Indexing Strategy & Blocker Status
```
================================================================================
MIGRATION RE-INDEXING DECISION STATUS: BLOCKED
================================================================================
Reason: Migration re-indexing cannot proceed until a deployment audit confirms
whether duplicate version prefixes (20260927000001, 20260928000005) have ever
been tracked in supabase_migrations.schema_migrations in staging or production.
Safety Rule: All 43 legacy files remain completely unmodified.
Migration 44 applies as a forward-only additive closure script.
================================================================================
```