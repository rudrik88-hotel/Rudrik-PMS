# STAYHUB PMS — PHASE 2A CORRECTED INDEPENDENT REVIEW PACKAGE MANIFEST
## Verification Evidence Package & SHA-256 Checksum Manifest — 21 November 2026

> [!IMPORTANT]
> **VERIFIED STANDALONE EVIDENCE PACKAGE**:
> This package (`stayhub-phase2a-corrected-independent-review.zip`) contains the complete corrected Phase 2A deliverables resolving all 13 findings (`F-01` through `F-13`) from the independent static review of 21 November 2026.
> Zero environment variables, secrets, credentials, or private keys are included.
> Zero runtime execution occurred. Phase 2B remains strictly **BLOCKED / UNAUTHORIZED**.

---

## 1. Archive Master Checksum

| Archive File Name | Size (Bytes) | SHA-256 Checksum |
| :--- | :---: | :--- |
| `stayhub-phase2a-corrected-independent-review.zip` | **384752** | `9b5fe69dfbdcbedfebb670a31ae968a96178bb1ef765149205ecb213f094e911` |

---

## 2. Package Contents Summary

- **Original SQL Migrations (`supabase/migrations/`)**: 44 files (original 43 preserved unmodified).
- **Physical Derived Replay Migrations (`supabase/migrations_replay/`)**: 44 files (100% collision-free monotonic order).
- **Application Caller & Component Source (`src/`)**: 3 files (`actions.ts`, `types.ts`, `refund-modal.tsx`).
- **KMS Envelope Encryption Subsystem (`src/lib/security/kms/`)**: 4 files (`types.ts`, `mock-provider.ts`, `envelope.ts`, `index.ts`).
- **Test Suites & Test Database Guard (`test/`)**: 10 files (9 suites with 51 distinct `it` blocks + `helpers/db.ts`).
- **Documentation & Technical Inventories (`docs/`)**: 4 files (Migration Replay, Function & ACL, Table 85 Reconciliation, 51-Scenario Matrix).
- **Configuration & Package Manifests**: 3 files (`vitest.config.ts`, `package.json`, `package-lock.json`).
- **Engineering Completion Report**: 1 file (`project-audit/50-phase2a-corrective-engineering-pass.md`).
- **TOTAL ARCHIVED ENTRIES**: **112 files**.

---

## 3. Complete File Manifest & Individual SHA-256 Hashes

| # | Relative File Path in Archive | Size (Bytes) | SHA-256 Hash |
| :---: | :--- | :---: | :--- |
| 1 | `supabase/migrations/20260925000001_create_identity_and_tenancy.sql` | 6046 | `f50a32fdc25756889007c4dae6fc93b8111782a916ab037bdc2d4000e01ba072` |
| 2 | `supabase/migrations/20260925000002_create_rls_helpers.sql` | 3009 | `8182b9be271cc7e226c6edec96120767bc5d79ebd953bb3d5abc25783b227fd4` |
| 3 | `supabase/migrations/20260925000003_create_rls_policies.sql` | 6559 | `7eea61a482cc567e87e640b1fbdfdadb43d78876265c8fe0db4fd8b20f34bdb9` |
| 4 | `supabase/migrations/20260925000004_create_onboarding_rpc.sql` | 6013 | `3a86f1ed5fc4a25ced683487a0431dce609696a5be14fff491209e4038552c88` |
| 5 | `supabase/migrations/20260925000005_create_room_management.sql` | 5455 | `593e84e0f48ff07c2e9bb119574d33b4e7efadf3b2208e762b95db5ca3b66c51` |
| 6 | `supabase/migrations/20260925000006_create_room_rls.sql` | 4299 | `0bc3c3ab316a46ac95415867e2d7f36aeb73b65442f3e0114898596c6d142a99` |
| 7 | `supabase/migrations/20260925000007_create_reservations_schema.sql` | 10880 | `a73849728f779d3fb5039d52db731f346e3027a7ef0809ade02527b235074c9d` |
| 8 | `supabase/migrations/20260925000008_create_reservations_rls.sql` | 4582 | `1802279a4d8f37db54507957c86775b5c6bffa4d6cba37eeccab1e7cb2ed9408` |
| 9 | `supabase/migrations/20260925000009_create_stays_schema.sql` | 6470 | `62c012ec17bf9f1934aa3363337b69b65b75c4af065cb99fd92a08d58a93dc6b` |
| 10 | `supabase/migrations/20260925000010_create_stays_rls_and_rpc.sql` | 11663 | `35fd03bf436ef0fbb05ac06a9e22c128c5f2136cc85a80a4fea0aaac6e062b82` |
| 11 | `supabase/migrations/20260925000011_extend_guests_crm.sql` | 9410 | `ec809128f66cd927e6369e5d8f988f79994309993eee6f9832acbc5b1cdcf442` |
| 12 | `supabase/migrations/20260925000012_create_housekeeping_management.sql` | 28045 | `c6899226b30c55d0fff930083ccf2597d29c470d7097bdc903016b7cf097592d` |
| 13 | `supabase/migrations/20260925000013_create_maintenance_management.sql` | 44822 | `4e0a336e4a42f39b3318be764e0dbe70aa9b630ffb17954072b0bdb28807d307` |
| 14 | `supabase/migrations/20260925000014_create_restaurant_pos_management.sql` | 38788 | `7c966206c830577e50980c491ab073e461f56e55800e14764234bbb6b015066e` |
| 15 | `supabase/migrations/20260925000015_create_kitchen_display_system.sql` | 38376 | `c4c21dc05d6a7e23eee28cd3ff0e41fefa9e242eb9014df325591ec837a5ef2a` |
| 16 | `supabase/migrations/20260925000016_create_guest_qr_portal.sql` | 25009 | `dc944a81de8be28df0cc4f5c8cbeef4541f75b32a3dd40aea338ace367ba96b6` |
| 17 | `supabase/migrations/20260925000017_create_guest_ordering_and_services.sql` | 44611 | `91fd822fb3053f13fb894fb66da6b8b90946dff486027e3ce79be233d6c7d8c7` |
| 18 | `supabase/migrations/20260925000018_create_billing_and_folios.sql` | 61346 | `294e3636974cc96a1dbbc3f1c52d0bfdf20d4f39109f00d36fe831bd2419e123` |
| 19 | `supabase/migrations/20260925000019_create_inventory_and_suppliers.sql` | 15284 | `9afbc26044cf60aa44b05947ade500275315b2dc3c1e57a4b3b91725b3fd4444` |
| 20 | `supabase/migrations/20260925000020_create_staff_and_expenses.sql` | 7765 | `3531375d90c8a84dcbaf82acbb4b80a1b67125883ad92b0558512f912d6c5ac6` |
| 21 | `supabase/migrations/20260926000001_phase21_notifications_integrations_booking.sql` | 5007 | `3e4e857601d6b47ed38a14ba5fe70a8e22e4beea9018f74d149ea41ff40a2b4d` |
| 22 | `supabase/migrations/20260926000002_phase22_production_hardening_indexes.sql` | 2355 | `726e02f582a1c9f8c18f025442a27e76c394b780ca9e5aa43f2a22ccef1f7186` |
| 23 | `supabase/migrations/20260926000003_guest_qr_portal_token_resilience.sql` | 11336 | `f1861d319efc994a9832f320f5998f41f12a4868047a56b6cfc64efc98523866` |
| 24 | `supabase/migrations/20260926000018_qr_request_dispatch_and_realtime.sql` | 4009 | `71e6defb136422512e7e71fce0ff03abe2cbd26a6f9473606b2c0482a27e4afe` |
| 25 | `supabase/migrations/20260926000019_fix_guest_service_request_events_actor.sql` | 16127 | `1bc645f7f719983d9409d34fa09c55316b3119560d46cf6ad4e2906e61b03d12` |
| 26 | `supabase/migrations/20260927000001_phase7_food_ordering_e2e_sync.sql` | 11519 | `81ea2491b8ddd896b25b314d983f15d9fed34e0b2f04f290dd3e23155d8cdcdf` |
| 27 | `supabase/migrations/20260927000001_seamless_demo_guest_qr_access.sql` | 6496 | `3c2b0795757d018fa31cdbac4922812f9562b8d79d1881a1a9a63d8d274ccbbb` |
| 28 | `supabase/migrations/20260927000002_enable_realtime_all_tables.sql` | 1106 | `fd67f86f42810361e7c7d1ff624bb07ec3ae990d2f61591108343647eb9c0253` |
| 29 | `supabase/migrations/20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | 14946 | `56fcc767a18ebada1cad38ad53342568771afaf73c9f8c3ac2ce4daabad64e6b` |
| 30 | `supabase/migrations/20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | 3671 | `f1b6b352dc3a5e5bd38c1acc59a6b81be904d82eae0eacdcbd616739a5033b21` |
| 31 | `supabase/migrations/20260927000005_billing_recovery_and_rpc_repairs.sql` | 19230 | `d57e143aff67eaf4dadca357d0935985e789b725bcbb7ddd2564ddc06e502985` |
| 32 | `supabase/migrations/20260928000001_assign_room_and_pos_checkout_engine.sql` | 22728 | `ab54079a8a8116ca5078aaa63607a375decb82466a6227681746caede2693bfb` |
| 33 | `supabase/migrations/20260928000002_fix_checkout_profile_fk.sql` | 6876 | `462531c8b78111788d7ae1451bb8cf2ce3d3c6d8903ebaae6e36870b086b69c9` |
| 34 | `supabase/migrations/20260928000003_fix_assign_room_check_in_guest.sql` | 10747 | `0f76c7e7a73284df03fe1899d544fe2d0cc488b72bf3960e5cfc631d2728b729` |
| 35 | `supabase/migrations/20260928000004_fix_assign_room_checked_in_status.sql` | 10496 | `7edbfb17c7ca4e882057cfbaf835c87423299e2d10a2d2b6037a51cdc4f27317` |
| 36 | `supabase/migrations/20260928000005_auto_post_pos_orders_to_room_folio.sql` | 12232 | `851f8d6c7aaec2b2d3a02ef611c1d0e077ee621bbdff48af9378c80e144ea017` |
| 37 | `supabase/migrations/20260928000005_create_hotel_expenses_and_business_bi.sql` | 11883 | `107eb8d1602fb1c959613aa7ea73c362769528956adffb9971f2dabf6a6b7834` |
| 38 | `supabase/migrations/20260929000001_create_granular_permission_schema.sql` | 26933 | `fa658eeb2175af3e35df20891e8e9ba17da109211139421979079c7f4194eb07` |
| 39 | `supabase/migrations/20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | 3637 | `42e24b947779e4a78b99b2321f2b5ec030ea2b19b7dffadda92c52f203b03508` |
| 40 | `supabase/migrations/20260929000003_fix_staff_assignment_tenant_and_fk.sql` | 7840 | `4c2413b4ca3ab47ba4d3e1872a302da92bc5ac175a43435b0fbdd4a623235739` |
| 41 | `supabase/migrations/20260930000001_add_guest_service_request_followup_rpc.sql` | 6396 | `e3bb81b06a8a94b40c18ff62c3d157c5d65c26401ab5c0ae7a61a6d8935c5e5d` |
| 42 | `supabase/migrations/20261001000001_create_aiosell_channel_manager.sql` | 6173 | `d39c64b6a6b8ec47b4ea1196d6e5ccd1eb3ffcb0299dd8c78fc13733a204d72e` |
| 43 | `supabase/migrations/20261119000001_security_remediation.sql` | 23305 | `5a26d1497c3e19d9625c954f442c0ca6a4fcbfeb515a7f7402abfc13fa76149e` |
| 44 | `supabase/migrations/20261120000001_phase2a_architecture_closure.sql` | 60515 | `6f13ffed6e56f43365abec8a7e450fb38328726080a2873315939849005fc109` |
| 45 | `supabase/migrations_replay/20260925000001_create_identity_and_tenancy.sql` | 6046 | `f50a32fdc25756889007c4dae6fc93b8111782a916ab037bdc2d4000e01ba072` |
| 46 | `supabase/migrations_replay/20260925000002_create_rls_helpers.sql` | 3009 | `8182b9be271cc7e226c6edec96120767bc5d79ebd953bb3d5abc25783b227fd4` |
| 47 | `supabase/migrations_replay/20260925000003_create_rls_policies.sql` | 6559 | `7eea61a482cc567e87e640b1fbdfdadb43d78876265c8fe0db4fd8b20f34bdb9` |
| 48 | `supabase/migrations_replay/20260925000004_create_onboarding_rpc.sql` | 6013 | `3a86f1ed5fc4a25ced683487a0431dce609696a5be14fff491209e4038552c88` |
| 49 | `supabase/migrations_replay/20260925000005_create_room_management.sql` | 5455 | `593e84e0f48ff07c2e9bb119574d33b4e7efadf3b2208e762b95db5ca3b66c51` |
| 50 | `supabase/migrations_replay/20260925000006_create_room_rls.sql` | 4299 | `0bc3c3ab316a46ac95415867e2d7f36aeb73b65442f3e0114898596c6d142a99` |
| 51 | `supabase/migrations_replay/20260925000007_create_reservations_schema.sql` | 10880 | `a73849728f779d3fb5039d52db731f346e3027a7ef0809ade02527b235074c9d` |
| 52 | `supabase/migrations_replay/20260925000008_create_reservations_rls.sql` | 4582 | `1802279a4d8f37db54507957c86775b5c6bffa4d6cba37eeccab1e7cb2ed9408` |
| 53 | `supabase/migrations_replay/20260925000009_create_stays_schema.sql` | 6470 | `62c012ec17bf9f1934aa3363337b69b65b75c4af065cb99fd92a08d58a93dc6b` |
| 54 | `supabase/migrations_replay/20260925000010_create_stays_rls_and_rpc.sql` | 11663 | `35fd03bf436ef0fbb05ac06a9e22c128c5f2136cc85a80a4fea0aaac6e062b82` |
| 55 | `supabase/migrations_replay/20260925000011_extend_guests_crm.sql` | 9410 | `ec809128f66cd927e6369e5d8f988f79994309993eee6f9832acbc5b1cdcf442` |
| 56 | `supabase/migrations_replay/20260925000012_create_housekeeping_management.sql` | 28045 | `c6899226b30c55d0fff930083ccf2597d29c470d7097bdc903016b7cf097592d` |
| 57 | `supabase/migrations_replay/20260925000013_create_maintenance_management.sql` | 44822 | `4e0a336e4a42f39b3318be764e0dbe70aa9b630ffb17954072b0bdb28807d307` |
| 58 | `supabase/migrations_replay/20260925000014_create_restaurant_pos_management.sql` | 38788 | `7c966206c830577e50980c491ab073e461f56e55800e14764234bbb6b015066e` |
| 59 | `supabase/migrations_replay/20260925000015_create_kitchen_display_system.sql` | 38376 | `c4c21dc05d6a7e23eee28cd3ff0e41fefa9e242eb9014df325591ec837a5ef2a` |
| 60 | `supabase/migrations_replay/20260925000016_create_guest_qr_portal.sql` | 25009 | `dc944a81de8be28df0cc4f5c8cbeef4541f75b32a3dd40aea338ace367ba96b6` |
| 61 | `supabase/migrations_replay/20260925000017_create_guest_ordering_and_services.sql` | 44611 | `91fd822fb3053f13fb894fb66da6b8b90946dff486027e3ce79be233d6c7d8c7` |
| 62 | `supabase/migrations_replay/20260925000018_create_billing_and_folios.sql` | 61346 | `294e3636974cc96a1dbbc3f1c52d0bfdf20d4f39109f00d36fe831bd2419e123` |
| 63 | `supabase/migrations_replay/20260925000019_create_inventory_and_suppliers.sql` | 15284 | `9afbc26044cf60aa44b05947ade500275315b2dc3c1e57a4b3b91725b3fd4444` |
| 64 | `supabase/migrations_replay/20260925000020_create_staff_and_expenses.sql` | 7765 | `3531375d90c8a84dcbaf82acbb4b80a1b67125883ad92b0558512f912d6c5ac6` |
| 65 | `supabase/migrations_replay/20260926000001_phase21_notifications_integrations_booking.sql` | 5007 | `3e4e857601d6b47ed38a14ba5fe70a8e22e4beea9018f74d149ea41ff40a2b4d` |
| 66 | `supabase/migrations_replay/20260926000002_phase22_production_hardening_indexes.sql` | 2355 | `726e02f582a1c9f8c18f025442a27e76c394b780ca9e5aa43f2a22ccef1f7186` |
| 67 | `supabase/migrations_replay/20260926000003_guest_qr_portal_token_resilience.sql` | 11336 | `f1861d319efc994a9832f320f5998f41f12a4868047a56b6cfc64efc98523866` |
| 68 | `supabase/migrations_replay/20260926000018_qr_request_dispatch_and_realtime.sql` | 4009 | `71e6defb136422512e7e71fce0ff03abe2cbd26a6f9473606b2c0482a27e4afe` |
| 69 | `supabase/migrations_replay/20260926000019_fix_guest_service_request_events_actor.sql` | 16127 | `1bc645f7f719983d9409d34fa09c55316b3119560d46cf6ad4e2906e61b03d12` |
| 70 | `supabase/migrations_replay/20260927000001_phase7_food_ordering_e2e_sync.sql` | 11519 | `81ea2491b8ddd896b25b314d983f15d9fed34e0b2f04f290dd3e23155d8cdcdf` |
| 71 | `supabase/migrations_replay/20260927000002_enable_realtime_all_tables.sql` | 1106 | `fd67f86f42810361e7c7d1ff624bb07ec3ae990d2f61591108343647eb9c0253` |
| 72 | `supabase/migrations_replay/20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | 14946 | `56fcc767a18ebada1cad38ad53342568771afaf73c9f8c3ac2ce4daabad64e6b` |
| 73 | `supabase/migrations_replay/20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | 3671 | `f1b6b352dc3a5e5bd38c1acc59a6b81be904d82eae0eacdcbd616739a5033b21` |
| 74 | `supabase/migrations_replay/20260927000005_billing_recovery_and_rpc_repairs.sql` | 19230 | `d57e143aff67eaf4dadca357d0935985e789b725bcbb7ddd2564ddc06e502985` |
| 75 | `supabase/migrations_replay/20260927000006_seamless_demo_guest_qr_access.sql` | 6496 | `3c2b0795757d018fa31cdbac4922812f9562b8d79d1881a1a9a63d8d274ccbbb` |
| 76 | `supabase/migrations_replay/20260928000001_assign_room_and_pos_checkout_engine.sql` | 22728 | `ab54079a8a8116ca5078aaa63607a375decb82466a6227681746caede2693bfb` |
| 77 | `supabase/migrations_replay/20260928000002_fix_checkout_profile_fk.sql` | 6876 | `462531c8b78111788d7ae1451bb8cf2ce3d3c6d8903ebaae6e36870b086b69c9` |
| 78 | `supabase/migrations_replay/20260928000003_fix_assign_room_check_in_guest.sql` | 10747 | `0f76c7e7a73284df03fe1899d544fe2d0cc488b72bf3960e5cfc631d2728b729` |
| 79 | `supabase/migrations_replay/20260928000004_fix_assign_room_checked_in_status.sql` | 10496 | `7edbfb17c7ca4e882057cfbaf835c87423299e2d10a2d2b6037a51cdc4f27317` |
| 80 | `supabase/migrations_replay/20260928000005_auto_post_pos_orders_to_room_folio.sql` | 12232 | `851f8d6c7aaec2b2d3a02ef611c1d0e077ee621bbdff48af9378c80e144ea017` |
| 81 | `supabase/migrations_replay/20260928000006_create_hotel_expenses_and_business_bi.sql` | 11883 | `107eb8d1602fb1c959613aa7ea73c362769528956adffb9971f2dabf6a6b7834` |
| 82 | `supabase/migrations_replay/20260929000001_create_granular_permission_schema.sql` | 26933 | `fa658eeb2175af3e35df20891e8e9ba17da109211139421979079c7f4194eb07` |
| 83 | `supabase/migrations_replay/20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | 3637 | `42e24b947779e4a78b99b2321f2b5ec030ea2b19b7dffadda92c52f203b03508` |
| 84 | `supabase/migrations_replay/20260929000003_fix_staff_assignment_tenant_and_fk.sql` | 7840 | `4c2413b4ca3ab47ba4d3e1872a302da92bc5ac175a43435b0fbdd4a623235739` |
| 85 | `supabase/migrations_replay/20260930000001_add_guest_service_request_followup_rpc.sql` | 6396 | `e3bb81b06a8a94b40c18ff62c3d157c5d65c26401ab5c0ae7a61a6d8935c5e5d` |
| 86 | `supabase/migrations_replay/20261001000001_create_aiosell_channel_manager.sql` | 6173 | `d39c64b6a6b8ec47b4ea1196d6e5ccd1eb3ffcb0299dd8c78fc13733a204d72e` |
| 87 | `supabase/migrations_replay/20261119000001_security_remediation.sql` | 23305 | `5a26d1497c3e19d9625c954f442c0ca6a4fcbfeb515a7f7402abfc13fa76149e` |
| 88 | `supabase/migrations_replay/20261120000001_phase2a_architecture_closure.sql` | 60515 | `6f13ffed6e56f43365abec8a7e450fb38328726080a2873315939849005fc109` |
| 89 | `src/lib/billing/actions.ts` | 13926 | `2006e7b4def8054cf45e65f36a1a175d6164c7f09c0522dd1cd30131d51b8c60` |
| 90 | `src/components/billing/refund-modal.tsx` | 4572 | `82acb34728d5c9b795f3facd94aa2476db5ac07f1d11ec4f4cf0091c57985b6b` |
| 91 | `src/lib/security/kms/envelope.ts` | 2732 | `b08ac2143163d8eac6d22cecf9b25d8cacb668f2a3ffb906a9cee9951d445853` |
| 92 | `src/lib/security/kms/index.ts` | 86 | `88bbaa1eaeef9722d72fb3e9238871004d5be642ea5032c94f133fffd0b9adf9` |
| 93 | `src/lib/security/kms/mock-provider.ts` | 2799 | `aae55e8386300aeb65c578648a5d549f3a30016b9de3f272bf95db216d5c0238` |
| 94 | `src/lib/security/kms/types.ts` | 808 | `b4abdeab52c099f0505eb76ee56025d4bc6d13540ded6db4cff36b4d54bf8164` |
| 95 | `test/helpers/db.ts` | 5657 | `e14dee52f8e32b3427f9adf9fccec83936afc21859fdc9afad979edf69a04e9c` |
| 96 | `test/concurrency/booking.test.ts` | 2092 | `966a32c5ce2742e29cdfc90af7fb918c8eab1b73e811fee98b617fd6d24141df` |
| 97 | `test/concurrency/refund.test.ts` | 2055 | `01d915e7fbd30d87308b6fc194090c0d360a38c9ae62abba54a65ac43f2fd8e8` |
| 98 | `test/webhooks/fencing.test.ts` | 9729 | `f2df05a3d949302441a473b4dc45c372dbda35ade4fa4dc73050bdac21666b37` |
| 99 | `test/billing/settlement.test.ts` | 9700 | `85c81f29113bf15d6d2f9c3d3c2e52899154f501cfb8d0108bbfb19f76c28231` |
| 100 | `test/inventory/po-safety.test.ts` | 2573 | `648bf68e4effa9060fad0c881c54d217a92f50fba922bc464fbe1b3f11cbd8ff` |
| 101 | `test/tenancy/isolation.test.ts` | 1819 | `b13caf42493353144ee4deddbff78ff2c9f833b2fa0598080de92021a341c77c` |
| 102 | `test/security/admin-guard.test.ts` | 5812 | `c3a05ee12754524559fc9067318e1dd316f6d8e3123bb3abff6229f94b802827` |
| 103 | `test/public/booking-slug.test.ts` | 3366 | `0035ab77ace56d1937e6008a6d69362e23d1990df48f595b331f0ada7c27981b` |
| 104 | `test/source-gate/compat.test.ts` | 5713 | `f7dcd1fe61dd1fa396f029d112c1c3d8b6bcf7a9146fe4eeb0e3e39ab40263ca` |
| 105 | `docs/migration-and-local-replay-inventory.md` | 11148 | `f108501c67b6a7497310d41c15cce25ed9b119a3aab35f777c2e28a0f2dd2570` |
| 106 | `docs/function-signature-and-grant-inventory.md` | 6916 | `f1c38274d4aa08b2b28a55fa5a4882c2ce3688d76c7cfff33a89825e49d7f55f` |
| 107 | `docs/table-inventory-reconciliation.md` | 12365 | `7f97d71ac8fef545fe260976bedd5e80577a39e2fb01f7f54071b0e7474a1fc1` |
| 108 | `docs/updated-51-scenario-test-matrix.md` | 11654 | `d90a5d8a4846a71172160608b064399103219cb8146e6d32a4efa8003c0a8df0` |
| 109 | `vitest.config.ts` | 386 | `28a58d7aa9ac250569b7c409ce77bbb5480d6aafaf219d94ac5f3778610b6b97` |
| 110 | `package.json` | 1959 | `0def416530589a6bb80ec392b09d4e5e66c8b84ab68650a570a4f6d1ff056f9e` |
| 111 | `package-lock.json` | 289249 | `daa05281ca7f2607703c2161dcb1cbb02cb86c7c857ecae6845c59f76fbd5d02` |
| 112 | `project-audit/50-phase2a-corrective-engineering-pass.md` | 16487 | `ff0231b50222dc6ffe4b2fd94204cffed11374eb416b0c3ed570d8f5b5cae495` |

---

## 4. Execution Restrictions Confirmation

- Local loopback only in test helpers; production/hosted URLs strictly rejected.
- Test role restricted strictly to `stayhub_test_runner`; `postgres` and superusers prohibited.
- Zero database connections, zero SQL executions, zero dependency installs, zero test runs.
- Phase 2B remains completely **BLOCKED / UNAUTHORIZED**.
