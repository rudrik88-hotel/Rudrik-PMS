# STAYHUB PMS — MIGRATION & LOCAL REPLAY INVENTORY
## Comprehensive 44-Migration Replay & Monotonic Version Mapping (F-05, F-12)

> [!IMPORTANT]
> **ZERO-COLLISION MONOTONIC SEQUENCE & LOCAL-ONLY BOUNDARY**:
> In strict accordance with Product Owner Decision POD-05 (Option A - Conditional), the original 43 historical migrations under `supabase/migrations/` are preserved 100% byte-for-byte unchanged. For local developer environments and Greenfield deployments requiring strict alphanumeric monotonic replay without collisions, the physical replay directory `supabase/migrations_replay/` provides 44 collision-free physical SQL copies. All derived version prefixes are unique, monotonic, and dependency-verified. Every replay file is byte-identical to its corresponding source migration.

---

## 1. Monotonic Collision Resolution Strategy

In the historical legacy migrations, two timestamp prefix collisions existed:
1. `20260927000001`: Shared between `phase7_food_ordering_e2e_sync.sql` and `seamless_demo_guest_qr_access.sql`.
   - **Resolution**: `20260927000001_phase7_food_ordering_e2e_sync.sql` is preserved at prefix `20260927000001`. `seamless_demo_guest_qr_access.sql` is assigned the next available free sequence prefix on that day: `20260927000006`. It executes safely after `20260927000005_billing_recovery_and_rpc_repairs.sql` and before `20260928000001`.
2. `20260928000005`: Shared between `auto_post_pos_orders_to_room_folio.sql` and `create_hotel_expenses_and_business_bi.sql`.
   - **Resolution**: `20260928000005_auto_post_pos_orders_to_room_folio.sql` is preserved at prefix `20260928000005`. `create_hotel_expenses_and_business_bi.sql` is assigned the next available free sequence prefix on that day: `20260928000006`. It executes safely after auto-posting triggers and before `20261010000001`.

Result: **44 unique version prefixes, 0 collisions remaining (100% collision-free)**.

---

## 2. Complete 44-Migration Source-to-Replay Inventory & SHA-256 Hashes

| Seq | Original Migration (`supabase/migrations/`) | Derived Replay Migration (`supabase/migrations_replay/`) | Classification | SHA-256 Hash |
| :---: | :--- | :--- | :---: | :--- |
| 1 | `20260925000001_create_identity_and_tenancy.sql` | `20260925000001_create_identity_and_tenancy.sql` | PRESERVED (HISTORICAL BASELINE) | `f50a32fdc25756889007c4dae6fc93b8111782a916ab037bdc2d4000e01ba072` |
| 2 | `20260925000002_create_rls_helpers.sql` | `20260925000002_create_rls_helpers.sql` | PRESERVED (HISTORICAL BASELINE) | `8182b9be271cc7e226c6edec96120767bc5d79ebd953bb3d5abc25783b227fd4` |
| 3 | `20260925000003_create_rls_policies.sql` | `20260925000003_create_rls_policies.sql` | PRESERVED (HISTORICAL BASELINE) | `7eea61a482cc567e87e640b1fbdfdadb43d78876265c8fe0db4fd8b20f34bdb9` |
| 4 | `20260925000004_create_onboarding_rpc.sql` | `20260925000004_create_onboarding_rpc.sql` | PRESERVED (HISTORICAL BASELINE) | `3a86f1ed5fc4a25ced683487a0431dce609696a5be14fff491209e4038552c88` |
| 5 | `20260925000005_create_room_management.sql` | `20260925000005_create_room_management.sql` | PRESERVED (HISTORICAL BASELINE) | `593e84e0f48ff07c2e9bb119574d33b4e7efadf3b2208e762b95db5ca3b66c51` |
| 6 | `20260925000006_create_room_rls.sql` | `20260925000006_create_room_rls.sql` | PRESERVED (HISTORICAL BASELINE) | `0bc3c3ab316a46ac95415867e2d7f36aeb73b65442f3e0114898596c6d142a99` |
| 7 | `20260925000007_create_reservations_schema.sql` | `20260925000007_create_reservations_schema.sql` | PRESERVED (HISTORICAL BASELINE) | `a73849728f779d3fb5039d52db731f346e3027a7ef0809ade02527b235074c9d` |
| 8 | `20260925000008_create_reservations_rls.sql` | `20260925000008_create_reservations_rls.sql` | PRESERVED (HISTORICAL BASELINE) | `1802279a4d8f37db54507957c86775b5c6bffa4d6cba37eeccab1e7cb2ed9408` |
| 9 | `20260925000009_create_stays_schema.sql` | `20260925000009_create_stays_schema.sql` | PRESERVED (HISTORICAL BASELINE) | `62c012ec17bf9f1934aa3363337b69b65b75c4af065cb99fd92a08d58a93dc6b` |
| 10 | `20260925000010_create_stays_rls_and_rpc.sql` | `20260925000010_create_stays_rls_and_rpc.sql` | PRESERVED (HISTORICAL BASELINE) | `35fd03bf436ef0fbb05ac06a9e22c128c5f2136cc85a80a4fea0aaac6e062b82` |
| 11 | `20260925000011_extend_guests_crm.sql` | `20260925000011_extend_guests_crm.sql` | PRESERVED (HISTORICAL BASELINE) | `ec809128f66cd927e6369e5d8f988f79994309993eee6f9832acbc5b1cdcf442` |
| 12 | `20260925000012_create_housekeeping_management.sql` | `20260925000012_create_housekeeping_management.sql` | PRESERVED (HISTORICAL BASELINE) | `c6899226b30c55d0fff930083ccf2597d29c470d7097bdc903016b7cf097592d` |
| 13 | `20260925000013_create_maintenance_management.sql` | `20260925000013_create_maintenance_management.sql` | PRESERVED (HISTORICAL BASELINE) | `4e0a336e4a42f39b3318be764e0dbe70aa9b630ffb17954072b0bdb28807d307` |
| 14 | `20260925000014_create_restaurant_pos_management.sql` | `20260925000014_create_restaurant_pos_management.sql` | PRESERVED (HISTORICAL BASELINE) | `7c966206c830577e50980c491ab073e461f56e55800e14764234bbb6b015066e` |
| 15 | `20260925000015_create_kitchen_display_system.sql` | `20260925000015_create_kitchen_display_system.sql` | PRESERVED (HISTORICAL BASELINE) | `c4c21dc05d6a7e23eee28cd3ff0e41fefa9e242eb9014df325591ec837a5ef2a` |
| 16 | `20260925000016_create_guest_qr_portal.sql` | `20260925000016_create_guest_qr_portal.sql` | PRESERVED (HISTORICAL BASELINE) | `dc944a81de8be28df0cc4f5c8cbeef4541f75b32a3dd40aea338ace367ba96b6` |
| 17 | `20260925000017_create_guest_ordering_and_services.sql` | `20260925000017_create_guest_ordering_and_services.sql` | PRESERVED (HISTORICAL BASELINE) | `91fd822fb3053f13fb894fb66da6b8b90946dff486027e3ce79be233d6c7d8c7` |
| 18 | `20260925000018_create_billing_and_folios.sql` | `20260925000018_create_billing_and_folios.sql` | PRESERVED (HISTORICAL BASELINE) | `294e3636974cc96a1dbbc3f1c52d0bfdf20d4f39109f00d36fe831bd2419e123` |
| 19 | `20260925000019_create_inventory_and_suppliers.sql` | `20260925000019_create_inventory_and_suppliers.sql` | PRESERVED (HISTORICAL BASELINE) | `9afbc26044cf60aa44b05947ade500275315b2dc3c1e57a4b3b91725b3fd4444` |
| 20 | `20260925000020_create_staff_and_expenses.sql` | `20260925000020_create_staff_and_expenses.sql` | PRESERVED (HISTORICAL BASELINE) | `3531375d90c8a84dcbaf82acbb4b80a1b67125883ad92b0558512f912d6c5ac6` |
| 21 | `20260926000001_phase21_notifications_integrations_booking.sql` | `20260926000001_phase21_notifications_integrations_booking.sql` | PRESERVED (HISTORICAL BASELINE) | `3e4e857601d6b47ed38a14ba5fe70a8e22e4beea9018f74d149ea41ff40a2b4d` |
| 22 | `20260926000002_phase22_production_hardening_indexes.sql` | `20260926000002_phase22_production_hardening_indexes.sql` | PRESERVED (HISTORICAL BASELINE) | `726e02f582a1c9f8c18f025442a27e76c394b780ca9e5aa43f2a22ccef1f7186` |
| 23 | `20260926000003_guest_qr_portal_token_resilience.sql` | `20260926000003_guest_qr_portal_token_resilience.sql` | PRESERVED (HISTORICAL BASELINE) | `f1861d319efc994a9832f320f5998f41f12a4868047a56b6cfc64efc98523866` |
| 24 | `20260926000018_qr_request_dispatch_and_realtime.sql` | `20260926000018_qr_request_dispatch_and_realtime.sql` | PRESERVED (HISTORICAL BASELINE) | `71e6defb136422512e7e71fce0ff03abe2cbd26a6f9473606b2c0482a27e4afe` |
| 25 | `20260926000019_fix_guest_service_request_events_actor.sql` | `20260926000019_fix_guest_service_request_events_actor.sql` | PRESERVED (HISTORICAL BASELINE) | `1bc645f7f719983d9409d34fa09c55316b3119560d46cf6ad4e2906e61b03d12` |
| 26 | `20260927000001_phase7_food_ordering_e2e_sync.sql` | `20260927000001_phase7_food_ordering_e2e_sync.sql` | PRESERVED (HISTORICAL BASELINE) | `81ea2491b8ddd896b25b314d983f15d9fed34e0b2f04f290dd3e23155d8cdcdf` |
| 27 | `20260927000001_seamless_demo_guest_qr_access.sql` | `20260927000006_seamless_demo_guest_qr_access.sql` | **RENAMED (DERIVED REPLAY FILE)** | `3c2b0795757d018fa31cdbac4922812f9562b8d79d1881a1a9a63d8d274ccbbb` |
| 28 | `20260927000002_enable_realtime_all_tables.sql` | `20260927000002_enable_realtime_all_tables.sql` | PRESERVED (HISTORICAL BASELINE) | `fd67f86f42810361e7c7d1ff624bb07ec3ae990d2f61591108343647eb9c0253` |
| 29 | `20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | `20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | PRESERVED (HISTORICAL BASELINE) | `56fcc767a18ebada1cad38ad53342568771afaf73c9f8c3ac2ce4daabad64e6b` |
| 30 | `20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | `20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | PRESERVED (HISTORICAL BASELINE) | `f1b6b352dc3a5e5bd38c1acc59a6b81be904d82eae0eacdcbd616739a5033b21` |
| 31 | `20260927000005_billing_recovery_and_rpc_repairs.sql` | `20260927000005_billing_recovery_and_rpc_repairs.sql` | PRESERVED (HISTORICAL BASELINE) | `d57e143aff67eaf4dadca357d0935985e789b725bcbb7ddd2564ddc06e502985` |
| 32 | `20260928000001_assign_room_and_pos_checkout_engine.sql` | `20260928000001_assign_room_and_pos_checkout_engine.sql` | PRESERVED (HISTORICAL BASELINE) | `ab54079a8a8116ca5078aaa63607a375decb82466a6227681746caede2693bfb` |
| 33 | `20260928000002_fix_checkout_profile_fk.sql` | `20260928000002_fix_checkout_profile_fk.sql` | PRESERVED (HISTORICAL BASELINE) | `462531c8b78111788d7ae1451bb8cf2ce3d3c6d8903ebaae6e36870b086b69c9` |
| 34 | `20260928000003_fix_assign_room_check_in_guest.sql` | `20260928000003_fix_assign_room_check_in_guest.sql` | PRESERVED (HISTORICAL BASELINE) | `0f76c7e7a73284df03fe1899d544fe2d0cc488b72bf3960e5cfc631d2728b729` |
| 35 | `20260928000004_fix_assign_room_checked_in_status.sql` | `20260928000004_fix_assign_room_checked_in_status.sql` | PRESERVED (HISTORICAL BASELINE) | `7edbfb17c7ca4e882057cfbaf835c87423299e2d10a2d2b6037a51cdc4f27317` |
| 36 | `20260928000005_auto_post_pos_orders_to_room_folio.sql` | `20260928000005_auto_post_pos_orders_to_room_folio.sql` | PRESERVED (HISTORICAL BASELINE) | `851f8d6c7aaec2b2d3a02ef611c1d0e077ee621bbdff48af9378c80e144ea017` |
| 37 | `20260928000005_create_hotel_expenses_and_business_bi.sql` | `20260928000006_create_hotel_expenses_and_business_bi.sql` | **RENAMED (DERIVED REPLAY FILE)** | `107eb8d1602fb1c959613aa7ea73c362769528956adffb9971f2dabf6a6b7834` |
| 38 | `20260929000001_create_granular_permission_schema.sql` | `20260929000001_create_granular_permission_schema.sql` | PRESERVED (HISTORICAL BASELINE) | `fa658eeb2175af3e35df20891e8e9ba17da109211139421979079c7f4194eb07` |
| 39 | `20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | `20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | PRESERVED (HISTORICAL BASELINE) | `42e24b947779e4a78b99b2321f2b5ec030ea2b19b7dffadda92c52f203b03508` |
| 40 | `20260929000003_fix_staff_assignment_tenant_and_fk.sql` | `20260929000003_fix_staff_assignment_tenant_and_fk.sql` | PRESERVED (HISTORICAL BASELINE) | `4c2413b4ca3ab47ba4d3e1872a302da92bc5ac175a43435b0fbdd4a623235739` |
| 41 | `20260930000001_add_guest_service_request_followup_rpc.sql` | `20260930000001_add_guest_service_request_followup_rpc.sql` | PRESERVED (HISTORICAL BASELINE) | `e3bb81b06a8a94b40c18ff62c3d157c5d65c26401ab5c0ae7a61a6d8935c5e5d` |
| 42 | `20261001000001_create_aiosell_channel_manager.sql` | `20261001000001_create_aiosell_channel_manager.sql` | PRESERVED (HISTORICAL BASELINE) | `d39c64b6a6b8ec47b4ea1196d6e5ccd1eb3ffcb0299dd8c78fc13733a204d72e` |
| 43 | `20261119000001_security_remediation.sql` | `20261119000001_security_remediation.sql` | PRESERVED (HISTORICAL BASELINE) | `5a26d1497c3e19d9625c954f442c0ca6a4fcbfeb515a7f7402abfc13fa76149e` |
| 44 | `20261120000001_phase2a_architecture_closure.sql` | `20261120000001_phase2a_architecture_closure.sql` | PRESERVED (HISTORICAL BASELINE) | `255ffc9b808dcd61999369d9f181b6f1d069d2f629f2f0b3c5882b136cdee294` |

---

## 3. Physical Directory Verification (F-12)

- Physical original directory: `supabase/migrations/` (44 SQL files, original 43 preserved unmodified).
- Physical replay directory: `supabase/migrations_replay/` (44 SQL files, collision-free monotonic order).
- Exact file count in replay directory: **44 files**.
- Version prefix uniqueness check: **44 unique prefixes / 0 duplicates**.
- Content integrity: Every derived file is a byte-identical copy of its corresponding original migration file (`origHash === derivedHash`).
