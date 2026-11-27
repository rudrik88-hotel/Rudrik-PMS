# STAYHUB PMS — SOURCE EVIDENCE MANIFEST
## Phase 1.3.8 Compatibility Audit Evidence Bundle

> [!IMPORTANT]
> **READ-ONLY EVIDENCE BUNDLE**: This manifest catalogs the exact, unmodified source files collected from the StayHub repository for independent verification of Report 39. Exactly **ZERO** application files were modified, **ZERO** SQL migrations created or executed, **ZERO** remote Supabase connections established, and all environment secrets, connection strings, credentials, and build caches have been strictly excluded.

---

### 1. Repository & Collection Metadata

| Attribute | Repository Value | Verification Notes |
| :--- | :--- | :--- |
| **Repository Format** | Standalone Distribution / Extracted Archive | Not a git repository (standalone source tree). |
| **Git Commit Hash** | `N/A (unversioned source archive)` | Root and inner directories lack `.git` directory. |
| **Current Branch** | `N/A (unversioned source archive)` | Standalone project distribution. |
| **Working Tree Status** | `CLEAN (READ-ONLY INSPECTION)` | Zero application files modified. |
| **Actual Migration Count** | **43 SQL Migration Files** | Verified in `supabase/migrations/` (`20260925000001` to `20261119000001`). |
| **Total Included Files** | **571 Source Files** | Preserved in original directory structure inside zip archive. |
| **Total Excluded Files** | **46 Items** | Omitted in strict compliance with Security Exclusions. |
| **Archive File Name** | `stayhub-source-evidence.zip` | Size: **1.95 MB** (2042379 bytes). |
| **Archive SHA-256** | `d2d4834c6a644888f4ee2ade817859804693aa8157b3ae8d47fa7a150da46048` | Validated and verifiable. |
| **Collection Timestamp** | 2026-11-19T23:16:50.368Z | Local system time. |

---

### 2. Category Summary Statistics

| Category | File Count | Description |
| :--- | :---: | :--- |
| **Database Migrations** | **43** | All 43 canonical SQL migration files defining tables, triggers, and RPCs. |
| **Application Source (`src/`)** | **418** | Next.js App router, Server Actions, API routes, components, and library logic. |
| **System Documentation (`docs/`)** | **74** | Product, UI, and module architectural documentation (excluding credentialed audit). |
| **Static Public Assets (`public/`)** | **14** | Static icons, SVGs, and images. |
| **Project Configuration & Dependencies** | **12** | `package.json`, `package-lock.json`, `tsconfig.json`, linter & build configs. |
| **Test & Verification Scripts (`scripts/`)** | **10** | Clean, credentials-free unit test and verification scripts. |
| **TOTAL INCLUDED** | **571** | **100% of non-secret project source code.** |

---

### 3. Missing Source Directories & Unavailable Components

The following components referenced by Report 39 were audited and found **absent from the physical repository** (confirming their greenfield status):
1. **Payment Gateway Webhook Route Handlers**: No route handlers for Stripe or Razorpay webhooks exist in `src/app/api/` (only AioSell channel manager exists at `src/app/api/integrations/aiosell/webhook/route.ts`).
2. **KMS Client SDKs**: Neither `@aws-sdk/client-kms` nor `@google-cloud/kms` is listed in `package.json`. KMS envelope encryption remains a Phase 2 greenfield specification.
3. **Supabase Generated TypeScript Types**: No `database.types.ts` file exists in `src/types/` (only manual domain types exist in `src/types/index.ts`).
4. **Background Worker Service**: No background daemon or cron process exists in `src/` to execute lease polling or dead-letter processing.
5. **Global Platform Audit Table**: No `audit_logs` table exists in Migrations 1–43.

---

### 4. Security Exclusions & Excluded Files

In accordance with the strict security requirements, the following files and directories were **strictly excluded** from the evidence archive:

| Relative Path | Exclusion Category | Reason for Exclusion |
| :--- | :--- | :--- |
| `.env.local` | **Security Exclusion #1** | Environment file containing live credentials/secrets |
| `.next/` | **Security Exclusion #6** | Next.js build output and compiler cache directory |
| `Aiosell_Integration_Testing_Report.md` | **Security Exclusion #5** | Contains customer/property owner email address and operational credentials |
| `docs/staff-management/staff-system-audit.md` | **Security Exclusion #4** | Contains default initial staff password / operational credential |
| `inspect_db.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL database connection string and password |
| `node_modules/` | **Security Exclusion #6** | Third-party dependency tree (vendor dependencies) |
| `scripts/apply_aiosell_migration.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/check_migrations.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/create_admin_user.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/ensure_koushik_owner.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/execute_single_migration.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/fix_koushik_login.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/get_jwt_secret.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/migrate.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/provision_staff_logins.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/seed_demo_data.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/setup_admin_login.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/setup_aiosell_mappings.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_aiosell_integration.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_billing.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_bookings.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_dashboard.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_fixes.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_front_desk.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_guest_ordering.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_guest_portal.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_guest_services.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_guests.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_housekeeping.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_kds.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_maintenance.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_phase4_workspaces.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_phase5_analytics.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_phase6_profile.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_production_hardening.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_qr_dispatch_alerting.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_restaurant_pos.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_rls.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_room_occupancy_integrity.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_rooms.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_staff_auth_flow.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_user_session.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `scripts/test_webhook_e2e.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL connection string, user passwords, or basic auth credentials |
| `STAYHUB_PMS_TECHNICAL_ARCHITECTURE_AND_CODEBASE_GUIDE.md` | **Security Exclusion #3** | Contains real Supabase connection string, database password, and JWT service role key examples |
| `test_db.js` | **Security Exclusion #3** | Contains hardcoded PostgreSQL database connection string and password |
| `tsconfig.tsbuildinfo` | **Security Exclusion #6** | Build cache and compilation artifact |

---

### 5. Complete Inventory of Included Files & SHA-256 Checksums

| Relative Path | Category | Size (Bytes) | SHA-256 Checksum |
| :--- | :--- | :---: | :--- |
| `.gitignore` | Project Configuration & Dependencies | 507 | `d6585ab09bf899e97c41f3a19e664ad5af775dcced960f962fd9be5ea7cb016a` |
| `AGENTS.md` | Project Configuration & Dependencies | 678 | `63f2c50380ed6303237cce215ce27af1d620d094c215e28d1b1538a3c070e3bb` |
| `CLAUDE.md` | Project Configuration & Dependencies | 11 | `336cc4fbf19beaada7ccf9986414fa91851a8d7a07dfb3ccbe800a69eed0ab49` |
| `docs/01-product/business-rules.md` | System Documentation | 958 | `396fcb981c5ffdb5555d768d5c56e3d970886d113a2716c4d4eaefc8c617cb9a` |
| `docs/01-product/master-prd.md` | System Documentation | 875 | `b3137c23cdf7f7bfc76c6b7d84c8002ef087f8df5d5a706977688f4630755097` |
| `docs/01-product/product-overview.md` | System Documentation | 855 | `31aacdba67bbccd8cd69f06ffd998ad35e74ae35364e64eb962bef93e74a16dc` |
| `docs/01-product/user-roles.md` | System Documentation | 870 | `809dd4144111bb8fa6f9649d1ba8d8a3480a5af838424de32b953a01de8c9156` |
| `docs/02-architecture/ai-architecture.md` | System Documentation | 502 | `e564dda36145df4516391be6d702fa80225adb50a382e7b0affe6eded479b9c5` |
| `docs/02-architecture/ai-business-buddy.md` | System Documentation | 5358 | `6a9cc9513439cc1a60d1e46396314d0e9da2bff5d4111c926381616df43cb162` |
| `docs/02-architecture/api-architecture.md` | System Documentation | 679 | `39f87fe49eb361422c0276a75cef57f423dba3f6e7ec624c0abf621c6d2a5c45` |
| `docs/02-architecture/architecture.md` | System Documentation | 545 | `6c496f82da7e289bb9615f7243b3ac3387580b3a40ba06634c048c013a5a4dc1` |
| `docs/02-architecture/audit-logging.md` | System Documentation | 602 | `5dd6dfb0f31b7d01f70feecf148c357b6f10339ed7e6d913f8cfb7be755b0975` |
| `docs/02-architecture/billing-architecture.md` | System Documentation | 8332 | `f6cbbb9695f348a51b15fc4a9a7038e55d3bb574063e0ee914dd21402d60017f` |
| `docs/02-architecture/booking-security.md` | System Documentation | 1414 | `ff246df36d31af59baaf2d782b8f5a01f78fd6f247ab43c62a9796475920b051` |
| `docs/02-architecture/dashboard-architecture.md` | System Documentation | 4341 | `2585e9aa214b629587de57c2ad64945b9c95d0313df8d945136a994a3cdef961` |
| `docs/02-architecture/database-architecture.md` | System Documentation | 577 | `6470fff85c337e76772f203fbb5dd6e18b2460eb7b5bc2ddfc0cf571fed44c1a` |
| `docs/02-architecture/guest-crm-architecture.md` | System Documentation | 6809 | `44f5292ee179c4ad82dae4e8d3b07207db805fd42d87db7f189176d10f6116f4` |
| `docs/02-architecture/guest-ordering-architecture.md` | System Documentation | 4818 | `ebc789084d15965909484f4df623876092c46844977811a5a330d1a31f2162d4` |
| `docs/02-architecture/guest-portal-architecture.md` | System Documentation | 6294 | `a3aa03e33294227e95347d5999d5a3711c9ca8112e4e7f1082902f0fa5eaccd4` |
| `docs/02-architecture/guest-request-dispatch.md` | System Documentation | 6685 | `a490ee1a2ccbc05b530b34ecfadf93b4e8a7a293c9f6ce4f36b7c383983c0df0` |
| `docs/02-architecture/guest-services-architecture.md` | System Documentation | 4956 | `26e2f0adfe5a06ce29dd0052bccb34675463cea351f81c90392b6d6982328737` |
| `docs/02-architecture/housekeeping-architecture.md` | System Documentation | 3664 | `3149a92b3199746105f0f6059a790ac4610fe066d73cdd63e7f93830b165b8a7` |
| `docs/02-architecture/integrations-architecture.md` | System Documentation | 1373 | `2e45e78aac21f8bc84d68719eb6cf17f76f17cf44591f8a2750c82eb9d2daa5f` |
| `docs/02-architecture/inventory-architecture.md` | System Documentation | 97 | `098f7716520ba212c5e3e1145107537f3412908243d95667aab2e99ca767113f` |
| `docs/02-architecture/kds-architecture.md` | System Documentation | 10252 | `272f5a525a4af5ac377e9acf2f7d24563e2b8e8ebab42c332a03f2434ea588e1` |
| `docs/02-architecture/maintenance-architecture.md` | System Documentation | 6624 | `c9c11458745a146cb9f5a9dd92172fbf193857578c59547fd57b65e029eb5253` |
| `docs/02-architecture/multi-tenancy.md` | System Documentation | 1799 | `f954bde64a4789006a5ab895eaa7f370a67bb957953eff9c6de25bdae6db91e7` |
| `docs/02-architecture/notifications-architecture.md` | System Documentation | 2189 | `5694368e929badc2f0a6f3d326ba1938bf8254902bfed89f01c69ac19cfd2cd7` |
| `docs/02-architecture/online-booking-architecture.md` | System Documentation | 2035 | `36a7bccefd10f509c2d70ac4f33fdc6894d042d5943da1263757c864dce3b75e` |
| `docs/02-architecture/qr-architecture.md` | System Documentation | 409 | `0b0d5647a85bf8e74ee2cf769154847574a0eece8d0231272b8fbd35e9fd4daa` |
| `docs/02-architecture/rbac.md` | System Documentation | 2362 | `793db1aae2ecd3f2ff382bc5bb510441b5c5edadcdcb7935e87e6c6b82d87543` |
| `docs/02-architecture/reporting-architecture.md` | System Documentation | 2931 | `9098c0e6fde7f25f92eac3f6d794513cc8abd4fe198339700b83e6000e410034` |
| `docs/02-architecture/reporting-metrics.md` | System Documentation | 5990 | `6dd6f32ba2a12110f548134ff46c6628086354874c84e8819a8f5d2b1f0dd10b` |
| `docs/02-architecture/reservation-architecture.md` | System Documentation | 4682 | `26ae7360fd2aab3f5d1f0439ea28038021145cc73791c15623f9071a099d554f` |
| `docs/02-architecture/restaurant-pos-architecture.md` | System Documentation | 7738 | `b3b07c1e51920f233762049a8437346135b2e22e9c487dfdfe60855101709da3` |
| `docs/02-architecture/room-architecture.md` | System Documentation | 4233 | `039b7b2e955c76b07f8d59121e3a44b403396746c37b6afae47bdc7a9cafcfa6` |
| `docs/02-architecture/security-architecture.md` | System Documentation | 6304 | `8f1281ed9458f6a0700cb40011c866329e428c341dcc3a54ddb5b2e0e3d522fa` |
| `docs/02-architecture/security.md` | System Documentation | 427 | `29b7242782d601a8085073d99a7b73424e0ed1d6d5912400746d51ba64b5029e` |
| `docs/02-architecture/staff-attendance-expenses-architecture.md` | System Documentation | 119 | `6b6c1fae3a63b64ecdbdd46727245be07e1ea23fbe9147d0f7daf05457d25466` |
| `docs/02-architecture/stay-architecture.md` | System Documentation | 6809 | `5f90d55b69230be2112e4e0a747504305bae754056a38a5200d6bd6b464d2b8e` |
| `docs/02-architecture/supabase.md` | System Documentation | 678 | `4770c14fc21b4686e5edb099e8374d0830fd72eff93af678b81a84dc9daa2dd0` |
| `docs/02-architecture/system-design.md` | System Documentation | 502 | `825dfad8fc0896d64602e23c8d349eb113a00b92225b766fc6acb0d77133aa64` |
| `docs/03-database/database-principles.md` | System Documentation | 685 | `e4597d3004a994a4e22a7f930e45a17b544bcd4122e07bde499f87d9598c1b46` |
| `docs/03-database/entities.md` | System Documentation | 63990 | `0dbd19a0671b7d4ae849b79d95315b99785d632cea755fe9f900b941deb0bd09` |
| `docs/03-database/relationships.md` | System Documentation | 343 | `cc357b9999e076bfb78999d1b1abd7c7ce4930fc08c05f434a18ba8e92a6ecd0` |
| `docs/04-ui/components.md` | System Documentation | 4126 | `6126d24d2545ade99fd06ebb7876889e76564f2870a8e5de824372c320e04ca0` |
| `docs/04-ui/design-reference-analysis.md` | System Documentation | 743 | `930a882dd5241611bc36c1fca66d366c8a7f5681a9c7cbcdeac493ba45a80b69` |
| `docs/04-ui/design-system.md` | System Documentation | 2763 | `e67fac18063f7a75fe855e3787876ff2c6a4e7606cfe18c31771ffbd5057235f` |
| `docs/04-ui/layout-rules.md` | System Documentation | 3300 | `7d11d4b578729c43daed413af792c660e812a58d2dfa663982003b57e560dc70` |
| `docs/04-ui/pages.md` | System Documentation | 33766 | `863582c736d20dfafe66bf36cdfc0fb8a3e6493842b18c12fa8a758faf6ca66e` |
| `docs/05-development/ai-agent-instructions.md` | System Documentation | 349 | `cff2f567b5adc4a7146018210b01d03233cea8d1a3dab62157eac70a8396141e` |
| `docs/05-development/coding-rules.md` | System Documentation | 552 | `b3b19a89f286fa5674305b37617a98854a04c50fe3da1726d95e2a124878c93e` |
| `docs/05-development/development-roadmap.md` | System Documentation | 1513 | `f0edc81654168a239c22d802861bf55c1d7b49f69b293de2fa4cc2a55f07ae81` |
| `docs/05-development/existing-project-audit.md` | System Documentation | 601 | `475c792ded3f4ca7c019dd80586651b2f728dc66e69aa341dc5d0720a01fce2b` |
| `docs/05-development/production-checklist.md` | System Documentation | 3254 | `2bc7da5f0c91ed6b3835fb726f20fde09543be9ad274d3cd2f57ffdd8b99124a` |
| `docs/05-development/production-readiness-report.md` | System Documentation | 3778 | `8bad306016084d87899aecc06d729d100e2a82674cacf285142c45d34fcedc40` |
| `docs/billing/billing-recovery-audit.md` | System Documentation | 13804 | `035d3bb902a9cfef69790e3d9d2fe034b49a406ac370e4f0738f3f9916b8c492` |
| `docs/customer-app/phase-0-current-analysis.md` | System Documentation | 49074 | `a7f27def26fa1694c899fc4fda8f719f16f909b7e3bd43c2883cb6535500064d` |
| `docs/customer-app/phase-1-performance-report.md` | System Documentation | 11756 | `7ae6593d1b7cf3ecab15026aa8f64ea6892377240e5c5287a05d0448c6418d8f` |
| `docs/customer-app/phase-2-guest-shell-home-report.md` | System Documentation | 8694 | `abf3dd83b33eb3b5e8a58849037bcacf49314294faacbfc1e85e49105111d8ad` |
| `docs/customer-app/phase-3-dining-menu-report.md` | System Documentation | 7250 | `bb29cc4eed9feaefec2a2ee10589fda55fec9d2ef7bd28d91993d9f7f7c0fd1d` |
| `docs/customer-app/phase-4-food-detail-cart-checkout-report.md` | System Documentation | 7961 | `e6a33dab52264156a89f65da350b794104dbbbffb29747c0a6e20a660484beed` |
| `docs/customer-app/phase-5-orders-tracking-report.md` | System Documentation | 2695 | `10ff7cd7af3865c21937302920a8455b9653204893fc9dafed6c99c6730c125a` |
| `docs/customer-app/phase-6-services-concierge-report.md` | System Documentation | 1980 | `615be19a3a65ba0be2209c10fd7223d3488ab2abbe017d55043b09906387af1f` |
| `docs/customer-app/phase-7-my-stay-hotel-folio-report.md` | System Documentation | 1842 | `7fe6f0b65a7da9b92c22801fb6c2239ef89c22f829b59c34328c22176a45d9f3` |
| `docs/customer-app/phase-8-final-customer-polish-report.md` | System Documentation | 2769 | `0aea6e57a582a09d05f37434c69c00703b04e3bbf331e4e45e131f10ca301205` |
| `docs/expense-reports/implementation-plan.md` | System Documentation | 10045 | `ead975cec0f194bae0f46b2a376d97292462ae8e0cea481979ff487d2a9b2852` |
| `docs/expense-reports/implementation-report.md` | System Documentation | 11058 | `1edaca8a2a4058e3c2530fde8bc00decf6a94aa76238a643093985babf86336d` |
| `docs/staff-management/phase-1-permission-foundation-report.md` | System Documentation | 18028 | `f876b74e8bd5d09dd673ab378a31c686a6509136f9714321756cae197e2150da` |
| `docs/staff-management/phase-2-navigation-route-guards-report.md` | System Documentation | 14610 | `560f5a58908773297d3eda0ad580977ce47aa5a29007085054c1c5493472d0ea` |
| `docs/staff-management/phase-3-staff-permission-ui-report.md` | System Documentation | 10295 | `60f7c32897337af0da5e0057156de47a2196d12fbbcd612905b9d76d01ccdfeb` |
| `docs/staff-management/phase-4-staff-workspaces-report.md` | System Documentation | 11147 | `69a67889d75d2f293296c3c1d33dfd431875a4bc1362230998f974a326c4f412` |
| `docs/staff-management/phase-5-staff-performance-analytics-report.md` | System Documentation | 13901 | `09f451ea38a3cbef6dfb0715ba76ea1bf463ac9912e99e8f65adad51e6afd8f7` |
| `docs/staff-management/phase-6-staff-profile-self-service-report.md` | System Documentation | 12202 | `1ca380ef21d990c8b0c3ee52ecd7a23690b238a61d8cda585aa67f62b68074b6` |
| `docs/ui-redesign/phase-5-restaurant-menu-audit.md` | System Documentation | 9051 | `4201edbb92af0980a26a8a99eafed8a1899aa7485092db08156983550dd5dcd1` |
| `docs/ui-redesign/phase-6-guest-experience-audit.md` | System Documentation | 9602 | `92ba18883824a6459014b6b661d87d477e620dbd82625a590067629e9aca8951` |
| `docs/ui-redesign/phase-7-food-ordering-e2e-audit.md` | System Documentation | 8633 | `1e5c4a29ee032e38887858e0b2a30842e13956c27b090916ec408892b60891e0` |
| `eslint.config.mjs` | Project Configuration & Dependencies | 573 | `16657252f8530a8ad2d1bea02c9e166230f0d9b50bf65ebc6b2c141d001abeb5` |
| `generate_docs.js` | Project Configuration & Dependencies | 18536 | `5b21be99b949ee991dd7cb66a45489c94d9b1319f2abd58005c63913bab71350` |
| `next-env.d.ts` | Project Configuration & Dependencies | 303 | `b8b3a344484b959af5e4e3fc1a1609dac3cb9ece0cdeb6c145be29bc4c491000` |
| `next.config.ts` | Project Configuration & Dependencies | 1787 | `5925cfcc2832eca47e5b44f86007ac106b5cc190a81e52afd7f1c4959851d579` |
| `package-lock.json` | Project Configuration & Dependencies | 289249 | `daa05281ca7f2607703c2161dcb1cbb02cb86c7c857ecae6845c59f76fbd5d02` |
| `package.json` | Project Configuration & Dependencies | 1350 | `3b227911c027d57b34e897b00f2a08eaa35d08677acf6113cb84781dbd02274e` |
| `postcss.config.mjs` | Project Configuration & Dependencies | 94 | `dfac7ac2d86d326a0e5adb024e7943c181393ed17a5fcb8f0315b24c7da6ddde` |
| `public/file.svg` | Static Public Asset | 391 | `2b67812c325c199a02536cdbeea0c593a72f707d323b72ee3e08dbab06753bd4` |
| `public/globe.svg` | Static Public Asset | 1035 | `b614b9bf183925957661ac851498fe1d8029fd43a62fbfed86f9e2624a57e7cf` |
| `public/images/logo-brand-dark.png` | Static Public Asset | 37510 | `ecdae7d0109997305fa147b7cdd7c86b6bd4683637e01369e804dd0c01f4c995` |
| `public/images/logo-brand.png` | Static Public Asset | 87167 | `cc824247f45a9d7f8385e3fe0b3c12519db8a3ad8fe67d39ebc5e45e9b81578e` |
| `public/images/logo-compact.png` | Static Public Asset | 50953 | `b60d08d9319fe1b4c1bd002c24b193964925262b8e84925eeac84323f66a8295` |
| `public/images/logo-dark.png` | Static Public Asset | 36306 | `c587c2572acf123ea6eb7c3ba58049e2051250fc88b30b2c2b0c78167f04f8d0` |
| `public/images/logo-header.png` | Static Public Asset | 7205 | `1f2cc8de27f34be82682e1f2895d46634f91fcac0324a9a7fefc6d3f5025f4e8` |
| `public/images/logo-icon-dark.png` | Static Public Asset | 4456 | `550c30853deb5579527162b3e276e3963f7b0b64a521e6bf263392af292763a2` |
| `public/images/logo-transparent.png` | Static Public Asset | 89900 | `9e6c1720c82e10a5db9a43a6d2aa1cea4714016b15939b9cf4120446138dc0e9` |
| `public/images/logo-white.png` | Static Public Asset | 60834 | `1c52e64c806d911fdc68bafbdb859686e72921ff1283c16edbe2c1997837e23e` |
| `public/images/logo.png` | Static Public Asset | 209582 | `123b5e8fe9cdefe61b0488fbf9914aa34ee22331adfbcea69f2294037c0ea835` |
| `public/next.svg` | Static Public Asset | 1375 | `55995dfad6ecb4945a1e856ddca03c5e16aa5bf13fd21b4df6a74ae79357bcfc` |
| `public/vercel.svg` | Static Public Asset | 128 | `f081337b2fee635b455b63275406a3e7f39d6a014e25ad90dab5a67e62a12ac4` |
| `public/window.svg` | Static Public Asset | 385 | `644768c4aaeb4767bce293344eeb0c125fb804a94d801440424072202d85e3a1` |
| `README.md` | Project Configuration & Dependencies | 1450 | `60b55ff7df79af72590f9524208e46642bc32bdc175cdad41349681c0e2f958f` |
| `scripts/apply_phase7_migration.js` | Test & Verification Scripts | 1222 | `7b1469dab5e61d3c0292af986afa6d06ba786058aff1109977d9ece9aaac3d3b` |
| `scripts/run_all_tests.js` | Test & Verification Scripts | 3837 | `25ed55b0e2af8356b00e5957c46ea841f3aa947975633bf12e7e871e87e5cd77` |
| `scripts/scaffold_phase17.js` | Test & Verification Scripts | 10906 | `37b767a6129f7c4968ace6b6521cfed0197ef13fc980b685045885c85f1cf682` |
| `scripts/scaffold_phase18.js` | Test & Verification Scripts | 11947 | `a5cc2dba4960917a2849d452aa2f22a7a2939b4bf5c4bbf188c84d6f8ac6c03a` |
| `scripts/test_ai_business_buddy.js` | Test & Verification Scripts | 22124 | `973593c221c35f4ba552bdd13de7ba68302a22efec68771a2dbeb03f81918065` |
| `scripts/test_inventory.js` | Test & Verification Scripts | 3476 | `685ca517b1992352006c21b91fc1e82078cfcec5d63d153bd4a4ce737d6d830e` |
| `scripts/test_notifications_booking.js` | Test & Verification Scripts | 24183 | `bc68b89c1931802c37dddf4b18d23d23d8fea8675024360ed9f92b09fd0820ca` |
| `scripts/test_phase7_food_ordering_e2e.js` | Test & Verification Scripts | 23763 | `c59fa6358a3f0c77f7fa16f0f1467b4e09f190fa0a5b3126bfdddb45cb490115` |
| `scripts/test_reports.js` | Test & Verification Scripts | 12917 | `8dcbf6cc758798fbf6511de963870a99b6fac62aede24212e7ce7dc5b8b9cf23` |
| `scripts/test_staff.js` | Test & Verification Scripts | 1986 | `8c8bd603d0875537165838b64dd641edb24a6246a36703be6b15c1c054092035` |
| `src/app/(app)/billing/folios/[folioId]/page.tsx` | Application Source | 1066 | `bf31d8267f602303c2cbd0e3c7db3dad97163ed3780edec08c8a428990255b06` |
| `src/app/(app)/billing/folios/page.tsx` | Application Source | 15604 | `f5f4979944dedc4653219d2f70b17a2e4aa24bd9cf721b25fa0e60f8a116008b` |
| `src/app/(app)/billing/invoices/[invoiceId]/page.tsx` | Application Source | 716 | `929183db6f350614e9d8bbae3244b862c32202ae63cf55bf5dc0d28f2f1c337e` |
| `src/app/(app)/billing/invoices/page.tsx` | Application Source | 12448 | `d498e5ce96ed8ed87ded279e0306f118745d7dcb37e86b76df8c5394e48f5545` |
| `src/app/(app)/billing/page.tsx` | Application Source | 7733 | `bac4a6b99cca0e7e851611d9fd812692e69784211e9f58a1c3878ebe2b0daef5` |
| `src/app/(app)/billing/payments/page.tsx` | Application Source | 12083 | `90feb0291f603034767fb5db7f2b7aea5315c1fcf89449e41ac0b59eea46a51d` |
| `src/app/(app)/bookings/[bookingId]/edit/page.tsx` | Application Source | 9883 | `3edbba2bb677ecbfb1a0490fc138cc91c08c31b79191d22b2643e87ed3b9b983` |
| `src/app/(app)/bookings/[bookingId]/page.tsx` | Application Source | 22772 | `40ff0a99014e81afd283aea87bd3bbcdd665f92e25464feb2509b4bc83d6a577` |
| `src/app/(app)/bookings/calendar/page.tsx` | Application Source | 4386 | `816d9fa6105b829c762902471f1bb05d88a453f9ed9f43ccf0631494a219224f` |
| `src/app/(app)/bookings/new/page.tsx` | Application Source | 24084 | `3edf4cc41b7245ba9266aec59c31f540e5bce5feae05070e763c367d159d47fe` |
| `src/app/(app)/bookings/page.tsx` | Application Source | 12852 | `a2d83de99c2210669a3ebaf363ecd81c243e72ed2e0e36b91f30292ae6b0ed6c` |
| `src/app/(app)/dashboard/page.tsx` | Application Source | 10035 | `f8b20a42d7734d6e74d0d60d2ff5ca617ede3f332ed52c4ae5ed3b3e57a2669d` |
| `src/app/(app)/expenses/page.tsx` | Application Source | 1000 | `e79345ccd3fe95f4ba0e316375bd4bb1d8421609053d995a94f7f8477679c274` |
| `src/app/(app)/front-desk/page.tsx` | Application Source | 26675 | `40083476b4c284b26fdcb183656007150df041fd1be6aee20baa2190b8ed39e4` |
| `src/app/(app)/front-desk/stays/[stayId]/page.tsx` | Application Source | 18329 | `be615719f345f42cf462efd140b7579f3783c1cf0685212dc03a1c4b2fab6638` |
| `src/app/(app)/guest-requests/[requestId]/page.tsx` | Application Source | 7078 | `2424da68f10069da24fd596290a2922235017775dcbb84a976581af3ab3916db` |
| `src/app/(app)/guest-requests/page.tsx` | Application Source | 7753 | `ed8a2dad38eb2f24e529b1f3c466a55027a1445c5e853e7924478c5e538dab66` |
| `src/app/(app)/guests/[guestId]/edit/page.tsx` | Application Source | 3633 | `bc57449e40baf5847acd16b6e771c97312b74dce3d7e32b5c3470890e147a4fe` |
| `src/app/(app)/guests/[guestId]/page.tsx` | Application Source | 25850 | `190ead5684392760b1edde28bc6dd0edc4dfcacca16291bb6cade665ea0e3bc8` |
| `src/app/(app)/guests/new/page.tsx` | Application Source | 1572 | `c56a6794db8bc56cb593ee742d7d4f4d8baa534c8d378f91733bbcd151e0bf81` |
| `src/app/(app)/guests/page.tsx` | Application Source | 10430 | `8c491a1f1e86946f5300ce863b7313523459b3cf1089bc390880546b653a66a5` |
| `src/app/(app)/housekeeping/inspections/page.tsx` | Application Source | 11532 | `ccdc0d1a5786fd5e2b14628296ac3d596901767fa138d413dc2500d198c392ff` |
| `src/app/(app)/housekeeping/page.tsx` | Application Source | 17269 | `f6c3ece937bb37e6f3b81e0711f6113e543402fa691462aa5f9eba1ae794f309` |
| `src/app/(app)/kitchen/page.tsx` | Application Source | 48417 | `22d8ac226faa93e61cd3b2e8fb1ba6751bd011dc819d6780d2a61edf232ca4c0` |
| `src/app/(app)/layout.tsx` | Application Source | 222 | `c41577e1386d3dced48b4aabe74165c090535d5cc831195ef9354b0df07aab6b` |
| `src/app/(app)/maintenance/[workOrderId]/page.tsx` | Application Source | 6819 | `9115e14158b5e63f79f37f14e6414b8612bd27a1c80862deaf8348a1671de4b4` |
| `src/app/(app)/maintenance/[workOrderId]/work-order-detail-client.tsx` | Application Source | 16051 | `c8c363ae4fda480c0fc10a663911cfacee19615e5421fedd6fb2d25b90cbf0ba` |
| `src/app/(app)/maintenance/new/new-work-order-form.tsx` | Application Source | 10179 | `8912ec372b21074fdd831e5d5648cd299c149d302fb5ef74aa3fe8754c8cecb8` |
| `src/app/(app)/maintenance/new/page.tsx` | Application Source | 4923 | `caf47444b2deb389e8415bdeef5515ccf533ac9bae19a3aaaf4789915437892f` |
| `src/app/(app)/maintenance/page.tsx` | Application Source | 16525 | `d3318f0302209271b85b52190516d781b8b830d0fa4dd1bb25261a4181e5a757` |
| `src/app/(app)/menu-configuration/page.tsx` | Application Source | 9380 | `38207ae8f9f4a5e09153abdc110b95ff475cb2da00c6bd7f30cce3124a68c46f` |
| `src/app/(app)/pos-configuration/page.tsx` | Application Source | 50381 | `91eaab54ac6e065f545f5e5987f6190ca9a627b2975ea6920df6ddef0e586e65` |
| `src/app/(app)/pos/page.tsx` | Application Source | 5785 | `6bcfa1d72b6471341b1285eb17f187612c81eda37f3408fa31dd18bd241690c7` |
| `src/app/(app)/qr-services/dining/page.tsx` | Application Source | 2089 | `30ceec327df5669c41e4fdd1d69ab27e109a5b34b7e63c2b85dd0a49e9fac227` |
| `src/app/(app)/qr-services/page.tsx` | Application Source | 5779 | `ebe213e509e996aa3f9235c11c8a8da5b25984d1c61d128846fbbec75cfb333b` |
| `src/app/(app)/qr-services/requests/page.tsx` | Application Source | 133 | `3d7e1df590ef0a714a71c2e6cb66b57c13869b822e58b55fa8fae3eb73a1daaf` |
| `src/app/(app)/qr-services/rooms/page.tsx` | Application Source | 20781 | `e7de3407baf14f3cc89ff48f9353d3c2c8e63fd157607548eac5f156cdbb91cf` |
| `src/app/(app)/qr-services/tables/page.tsx` | Application Source | 115 | `e11352567bb95634923fe075524e7e6c43d01c51869b727ad11feb05e2b54d7e` |
| `src/app/(app)/reports/business/page.tsx` | Application Source | 7221 | `061024382e85c511d72d1e7c4a94b40fca4be246caf560deedcea8e54355d96b` |
| `src/app/(app)/reports/expenses/page.tsx` | Application Source | 7415 | `b435fa66b95fea8948084783f629e215e51141a25e1b91a6299d6db500be1909` |
| `src/app/(app)/reports/financials/page.tsx` | Application Source | 8532 | `4151f230ed2fda97187367c494c16844b22540ba88a3766f18731cb6c3ff150d` |
| `src/app/(app)/reports/front-desk/page.tsx` | Application Source | 7703 | `29a4add2a896c7cb81ea81edbbf2296ec5bf541a87eeb700c8d0cb7f0d415437` |
| `src/app/(app)/reports/guest-services/page.tsx` | Application Source | 5650 | `17574a315b5108144f6222a1119ab383607aad50754d2582c9adab698d471e94` |
| `src/app/(app)/reports/guests/page.tsx` | Application Source | 8898 | `79211b1eee02ba5177ff70da1e32a13470c8d2b7ddb9cab7e6e75219a78a12ba` |
| `src/app/(app)/reports/housekeeping/page.tsx` | Application Source | 5828 | `69d7c14ec55b1b22483b9cf0fdd941d48d3b94be53df3473bb1d59be28828c36` |
| `src/app/(app)/reports/inventory/consumption/page.tsx` | Application Source | 7403 | `b051e66ee5b5041fbd362fafee41bf559a6a8ec7b612775a48593eb6bc74c931` |
| `src/app/(app)/reports/inventory/page.tsx` | Application Source | 7424 | `9f4839cc673cf897a49576ad3a199b20c0f1a65c8bea1d8792138c7a046aa684` |
| `src/app/(app)/reports/kitchen/page.tsx` | Application Source | 5678 | `25206c6d5e416bb82870465a9fdd389405e6057c742dff6fccb6f1d33326e4b3` |
| `src/app/(app)/reports/maintenance/page.tsx` | Application Source | 5701 | `665e0a006eb227802044196623be70dc3f978a42c25c5a13e75c22b4be9caad7` |
| `src/app/(app)/reports/occupancy/page.tsx` | Application Source | 8782 | `79ba80214262597ddddd72da3900de2b8b9863f8c635b60bb87b46d3fc6ea2ea` |
| `src/app/(app)/reports/page.tsx` | Application Source | 12562 | `630e7d399bd5ac8371aae6ac038178e9b4768c21040dee3b49442b93aea9e69f` |
| `src/app/(app)/reports/reservations/page.tsx` | Application Source | 7832 | `87d064e9b34c9c0a8a1b13ca25a60c4e970aa0a9db3ddbeee92b44d2a157c1bd` |
| `src/app/(app)/reports/restaurant/page.tsx` | Application Source | 7433 | `3e2a204ebed85f4f3fab939173e7b7d703fdfa8fa9954230361f2473303c488e` |
| `src/app/(app)/reports/revenue/page.tsx` | Application Source | 7962 | `45e6727b5b85e525a3b2036679b87332ede51e0a63b4f6c2c289e26ae2182ded` |
| `src/app/(app)/reports/rooms/page.tsx` | Application Source | 10883 | `ccb9df2bf596fc7b053500a1948e5942b1c31bebeea48d146590d9232c12fb5f` |
| `src/app/(app)/reports/staff/page.tsx` | Application Source | 34109 | `1da66ff71110fa68e136c41ab4e10049f6359d589dae4e1da64fca78a3dc045d` |
| `src/app/(app)/reports/suppliers/page.tsx` | Application Source | 7404 | `86cae81a78f0cca2396c7d252dafef3eba5794706bd2e6b46bcdd9fe91671b7c` |
| `src/app/(app)/restaurant/kds/history/page.tsx` | Application Source | 11257 | `96484676b9d39d4f42b53494c9997b3e805de8407f9cf071260ea8355baaa7c1` |
| `src/app/(app)/restaurant/kds/page.tsx` | Application Source | 8151 | `033f3599aaaac30afd324f8d7e3942c28733c2e9bd0bb58a1fee605fd7a496b1` |
| `src/app/(app)/restaurant/kitchen/stations/page.tsx` | Application Source | 5639 | `133ff2356592206fcbd3bbbc5c874d5b8841d73c17efe95321d7703bc7db43ea` |
| `src/app/(app)/restaurant/orders/[orderId]/page.tsx` | Application Source | 23181 | `ceac11bb3810cdda8c70a356b280cd4b76257d6f492607c7f1fa1739b0a4bf25` |
| `src/app/(app)/restaurant/orders/page.tsx` | Application Source | 18647 | `f631f3216966f5ffbaeba7be6dac2973191a317f916d56c8e5ba15e77f540802` |
| `src/app/(app)/restaurant/tables/page.tsx` | Application Source | 10433 | `4ff7a1a031101f8d54bb113b314e76d2642b975a49e8abfd9095b29a322dd51b` |
| `src/app/(app)/rooms/[roomId]/edit/page.tsx` | Application Source | 12769 | `72e133f30679c80327122684842f7c6e4e04f26dfb929f4c874be1ac59e49265` |
| `src/app/(app)/rooms/[roomId]/page.tsx` | Application Source | 22177 | `2014fec6e625233221a484d4eca928a3370185c3a32d0f6fcbb2092e16f84819` |
| `src/app/(app)/rooms/calendar/page.tsx` | Application Source | 12152 | `3606d5f61b1f95bb3029d8188ed196d9aa885ad40cd77e6cc3736a16b8cde716` |
| `src/app/(app)/rooms/floor-view/page.tsx` | Application Source | 8420 | `e293898db4095e7e6fc235965a71be7bbd691d5a7c7c84e60dec48cc517c036b` |
| `src/app/(app)/rooms/floors/page.tsx` | Application Source | 11292 | `e085a1c3dc5726638e245815fd3515b15933cba21ebd84abc3407c119554c960` |
| `src/app/(app)/rooms/new/page.tsx` | Application Source | 12118 | `6970a084643f3350ec294fca1fce8d044a82ff227058fcd8c2109db56646bde5` |
| `src/app/(app)/rooms/page.tsx` | Application Source | 16503 | `e4bacd1186f7f1242f867badadfbb34350283980f3108771afbdf84dc6eba793` |
| `src/app/(app)/rooms/types/page.tsx` | Application Source | 15934 | `327c061296e7f92e5fd4b19c96a47fe958d30a7646e2c4ed292ed444d6eb8083` |
| `src/app/(app)/settings/page.tsx` | Application Source | 6174 | `eb9409bfea44f8d36b4b4d120a1fb0699e77323ed07505659e7e9187e26f19ed` |
| `src/app/(app)/staff/my-work/page.tsx` | Application Source | 272 | `69d388d5147e32b241bdd85789417b8c43ee409871f5a7808d420ad163bf0062` |
| `src/app/(app)/staff/page.tsx` | Application Source | 6876 | `4d1b5543f45729b7bb2d006590c2326b2e24e7431b9f8cbdebbf2d5c473b6945` |
| `src/app/(app)/staff/profile/page.tsx` | Application Source | 381 | `520a1e22987441d08a08d383ca298c83dba04119f86f4ecb953f39d0101dc244` |
| `src/app/(auth)/forgot-password/page.tsx` | Application Source | 6120 | `bfc4014af2a2fe036db7d68251d6e84e2ae72e0ff3734e05ab5ecd285ba22935` |
| `src/app/(auth)/layout.tsx` | Application Source | 9924 | `357aebd04d1f2e63edcfc7861a9dde572586b8eeffd2cbf1e39768e7ed7fc071` |
| `src/app/(auth)/login/page.tsx` | Application Source | 9146 | `26a4ad038632ff0da639b3f3f64cd8e0268b929299492f77553f9394d174f6de` |
| `src/app/(auth)/onboarding/page.tsx` | Application Source | 24580 | `957b099c08d6a2e01e7a8c7f3339cd29b9d6a0dbca5b7ec75ef2ab0ad60ffeb6` |
| `src/app/(auth)/reset-password/page.tsx` | Application Source | 6424 | `e4670a1d598086eea915da79986e14f5dd54696ee1d1badb5364b4172b06a603` |
| `src/app/(auth)/signup/page.tsx` | Application Source | 9690 | `3283d976761cd550cf95226493fd5af05641631526cd977c42a3a75e04ff54c9` |
| `src/app/api/integrations/aiosell/webhook/route.ts` | Application Source | 2908 | `356d33aa69ca01081fd219703a8d1ae2e4a9ac2f1da9d3f29b97c8bc3ecd56c1` |
| `src/app/book/[propertySlug]/checkout/page.tsx` | Application Source | 16381 | `0010965f37440668d8d94c85ed48a78d5f298ca0d4ee3894f73e71d5e64a2ad6` |
| `src/app/book/[propertySlug]/confirmation/[confirmationNumber]/page.tsx` | Application Source | 13549 | `557016bb216962f5df116c2601c67d0048436a3cc1347b2df814dcabac568d50` |
| `src/app/book/[propertySlug]/page.tsx` | Application Source | 16290 | `1a6d8706df5b220e185dcc9586acbc7247189f718dd5a8c18f9064924653a56b` |
| `src/app/design-system/page.tsx` | Application Source | 33476 | `3f3f53a0fdb280b098aaae463fe5e048d2d2bd1f83e92d2b6f8e485267439930` |
| `src/app/favicon.ico` | Application Source | 25931 | `2b8ad2d33455a8f736fc3a8ebf8f0bdea8848ad4c0db48a2833bd0f9cd775932` |
| `src/app/globals.css` | Application Source | 22053 | `a1356605da9d16f6f397a7a743e6b956b3be49d2f1b9a7de6b4f44ad69513f74` |
| `src/app/guest/cart/page.tsx` | Application Source | 440 | `70bc64565fa6e7f558d259e2f43d2371977b83ba39e924482203e4600a0303d3` |
| `src/app/guest/dining/[restaurantId]/page.tsx` | Application Source | 1078 | `7de8a9c821ce3a577646a4154fdce09326dd6ea05331c6e701538244c36f6903` |
| `src/app/guest/dining/page.tsx` | Application Source | 875 | `a41f37d04fb43f77677ccec106af797794ab4e10a07ef7e3ca16f3f37b7a3476` |
| `src/app/guest/folio/page.tsx` | Application Source | 760 | `9555123f53e5ef86bb229ab5686ebb08164953e1a5f6bc734fe97a50ba2a246e` |
| `src/app/guest/home/page.tsx` | Application Source | 34066 | `47e80d38d349d9642d30721c7f570f364be06c64d8c63e7c7a867700e8438acb` |
| `src/app/guest/hotel/page.tsx` | Application Source | 12309 | `3feb5cf0b4e730e9b16191557a1c9bb2ee956573426c53270bb005dd37cfa1cb` |
| `src/app/guest/layout.tsx` | Application Source | 642 | `5b38cd631e01755a1de0f21ff6393ed7be104e4a15cede02c6e27916a83a35f3` |
| `src/app/guest/orders/[orderId]/page.tsx` | Application Source | 2559 | `1b003147b12af0df626a42213d179bfb4087b028187afa2e55682570c7bcb89f` |
| `src/app/guest/orders/page.tsx` | Application Source | 15848 | `3b6ff72447daec24270bdd04f0266cfe92b0a3ce8cd5442e70a1512c9c7fdaa1` |
| `src/app/guest/page.tsx` | Application Source | 117 | `95ddff46b26f519331f7c869d424e2cc8c2c8c94d17c6575b396d6f9c95c6fd7` |
| `src/app/guest/qr/[token]/page.tsx` | Application Source | 3679 | `a33b1426d937273e7814e93eb4135e0b5e90925da37eb36dfe8b4918ed09b506` |
| `src/app/guest/requests/[requestId]/page.tsx` | Application Source | 2348 | `8427653f98bafef0769641348e206abc24c6622b199f02a56a4bb95ba86d8c7d` |
| `src/app/guest/requests/page.tsx` | Application Source | 20128 | `f780258dd1b1f6af5e676571597fcf9e0a72ae2d7a04ea359cc66c4fe630a28f` |
| `src/app/guest/services/page.tsx` | Application Source | 1008 | `bd376117b652e0ed5f82aed25e8b6ff52402605dcc97f37988bf15f38756927c` |
| `src/app/guest/stay/page.tsx` | Application Source | 22424 | `0c7a3a301cf3caeeb66ebc8af8ed97c3e055d604c3befc7ea21c9f198db75f76` |
| `src/app/layout.tsx` | Application Source | 1733 | `23a4ea65369a5527e92ada591071521cc85e3f6d492183da5bce4752400c4d48` |
| `src/app/page.tsx` | Application Source | 110 | `d2eddf319e6b36ae6420f3440d7789521683684859a436345c711fbbe4204a8b` |
| `src/app/robots.ts` | Application Source | 744 | `01ff3024c18f7102eb3c4fca1160effc892ec76cca8e550617c2c7985574ea6f` |
| `src/app/sitemap.ts` | Application Source | 326 | `06e102267deb991e95e18b5ea38812ee008402958342f4fdaf194818f0dacd75` |
| `src/components/auth/access-restricted.tsx` | Application Source | 3513 | `8fb8a011de9f6ddc4477383f83f3b8545829a70d7139de877dc04dd74eb71f18` |
| `src/components/auth/route-permission-guard.tsx` | Application Source | 1364 | `89c98a0d0b8d98a7d101e6d23d7f288e04e6b7f9f538943f37ac909d4a22990e` |
| `src/components/billing/billing-dashboard-view.tsx` | Application Source | 9456 | `8e97e2f43ba90643ebff5fd11179e29f5bce4c66022e758688ffcf68618df576` |
| `src/components/billing/folio-detail-view.tsx` | Application Source | 20127 | `95b44066ad5749ba3f53fd14b822a0cdff635884a8d6baa349e9cf19c23349a3` |
| `src/components/billing/generate-invoice-modal.tsx` | Application Source | 4408 | `3983ad8c92755a993faa2390325aea8cef5448c822e3c4df43422f84fb06947b` |
| `src/components/billing/invoice-detail-view.tsx` | Application Source | 8974 | `d8bf0206545053267a324dc3540925d4a0c0595b99f66b26d724c105353245cf` |
| `src/components/billing/post-charge-modal.tsx` | Application Source | 8742 | `7b5bf0e43d6aceabbf22acd64085c18253720569e3ff77352615383fe5363463` |
| `src/components/billing/record-payment-modal.tsx` | Application Source | 8568 | `137df55bcb8b5c13b84f4ac4fb2db13fbc45df1db9cd1061c24a7e6e5ac99fdc` |
| `src/components/billing/refund-modal.tsx` | Application Source | 4214 | `3ebf734277dda112e1924fed3a369811ada29f0fff91bb9c45f32b53bfa28cf2` |
| `src/components/billing/unified-bills-view.tsx` | Application Source | 47402 | `f02666fdd5797a1f8455bed0c0659120c5b303b1e8a15f4979e1d7e844685a5d` |
| `src/components/bookings/assign-room-modal.tsx` | Application Source | 4946 | `128fbb557663effe381159ce40ab705f96254c4e82921c8a9ea3dd96f8158842` |
| `src/components/bookings/booking-calendar-view.tsx` | Application Source | 13865 | `d47dcb1642ba23918465beeca97a0dd2c4c2955549bad1f74c17503be4d2a0d7` |
| `src/components/bookings/booking-filters.tsx` | Application Source | 4529 | `94485358c5c670d6f027a6e5fecc227a75b1a02919c02f0fdef89e98ad6e2bcf` |
| `src/components/bookings/booking-kpi-grid.tsx` | Application Source | 2311 | `63f0e6e08d34ff94650c0c8eed54c4fa3f8f20b9c60a0c8590bf8d115f7252ae` |
| `src/components/bookings/booking-monthly-calendar.tsx` | Application Source | 65662 | `01ff39a88adbe068e4e3e6f770a97c97f6b7dd604a67a0f19cb74b7957bb6840` |
| `src/components/bookings/booking-status-badge.tsx` | Application Source | 3640 | `e7d085dc767b6277f3f10af0e950e8b6501d46c8bc6890ec4c7a9a4fc3eade1a` |
| `src/components/bookings/booking-table.tsx` | Application Source | 14217 | `98c3459598c7e4a4e70535f7e1957e46406814d520f390d56c74f1fec8300aca` |
| `src/components/bookings/cancel-booking-modal.tsx` | Application Source | 3194 | `202d8d85b4ca27782585d4ba88006ac43afed4cea336f352c7b2c75d458e1524` |
| `src/components/bookings/index.ts` | Application Source | 526 | `3b4139bd58165874609b2221635aa8c9d2dd09bf62a4ba96c7fefcb33028e276` |
| `src/components/bookings/status-change-modal.tsx` | Application Source | 3547 | `8294fe048eb60e5c8606eef3194311ce864db8dc307abc750b09c0d8457e9cf2` |
| `src/components/dashboard/dashboard-guest-requests.tsx` | Application Source | 21922 | `8ec64cbfd0be440d4a929e25546a4150f5fde0b545ddc01a76dd2be726e12111` |
| `src/components/dashboard/dashboard-header.tsx` | Application Source | 6093 | `f87a38bad73e4f757c1837ce870b1a681aa9b0383ed4b4064f4bc0cf1642ea76` |
| `src/components/dashboard/dashboard-kpi-grid.tsx` | Application Source | 7634 | `f7c12ba05e239ea2388b3602153b499ee0d533e588a3ff4d08d597259276e701` |
| `src/components/dashboard/dashboard-quick-actions.tsx` | Application Source | 4890 | `2b110ccd233f31e0daefae9fbb94bfd3c07997e6153db347d2df60b8005809df` |
| `src/components/dashboard/index.ts` | Application Source | 368 | `d8525293cb416397b46b435bcfcc3ec69dae0fd061a7cfcc2773aa0918e99744` |
| `src/components/dashboard/operational-attention.tsx` | Application Source | 5865 | `40265d3fde7b86c1e302e3e3e7622039d6d8e5790e3099cebb433c7b9919aa8b` |
| `src/components/dashboard/recent-activity.tsx` | Application Source | 3932 | `f106ea2a782467e8fa91f8415ae42dd31dda988c777aec774628ca961c96d5d2` |
| `src/components/dashboard/revenue-occupancy-overview.tsx` | Application Source | 12471 | `8c3fe176960d77dca4623f850e7c2323b45dd3d97e4b447688bfab0c8bd9a44b` |
| `src/components/dashboard/room-status-overview.tsx` | Application Source | 7340 | `9beb1cd401157e6ec81a24c7235d33a39a0d3058360a94c33fb66e565b8815f2` |
| `src/components/dashboard/today-arrivals-departures.tsx` | Application Source | 11411 | `4b9d0c74a5fb83e94ef6f99dd12c08825cfe57e3b91cc811ec92a8d954fd2cb4` |
| `src/components/expenses/add-edit-expense-modal.tsx` | Application Source | 22209 | `6efbd633a5951e1ddbb41d99b0c480266f03993d1075f52bf0083fd74df43698` |
| `src/components/expenses/expense-analytics-charts.tsx` | Application Source | 7333 | `aa93e9cbb5d26d932f39d4355f74c631757120d21786d784ac4c407428503577` |
| `src/components/expenses/expense-detail-modal.tsx` | Application Source | 11035 | `fb1666b9210549de682a8411c76dc0b6c3783d102c4fe6ecff64f6daf1bdedf5` |
| `src/components/expenses/expense-filters.tsx` | Application Source | 9477 | `d4c4644e1ef479418170a2326c1c16dca0558a76cd1f17efdbb8e81a58b0a62f` |
| `src/components/expenses/expense-kpi-summary.tsx` | Application Source | 8068 | `60ad314003034e79c35e97baeb4fe960648e1fa19a1ce8a21b52b4feee4ff163` |
| `src/components/expenses/expense-ledger-table.tsx` | Application Source | 16728 | `8ea448d55a32cc7aab7b8cb532de91969f4e556a9087f42c58a42d51e1fd9f34` |
| `src/components/expenses/expense-manager-view.tsx` | Application Source | 14956 | `4a0973c1b17988bef0347c950c2bb1bdd7a3c76f54dbab2480b55d3b706d50f8` |
| `src/components/expenses/void-expense-modal.tsx` | Application Source | 4789 | `5a85f86600e31be623990c74cb90973bd0ad00a584b788bcde7e81cc36961cce` |
| `src/components/front-desk/arrivals-table.tsx` | Application Source | 8398 | `d7bd9cb7c29af718f490579839a0def5aa9cc0dc3f77ea4b23ad84bb0234e8a1` |
| `src/components/front-desk/check-in-modal.tsx` | Application Source | 11295 | `eff8b946638fbbcb2225f838d63e3dc19087249cd98bac4d3fde6041747e5ce2` |
| `src/components/front-desk/check-out-modal.tsx` | Application Source | 8585 | `91931e6d42d21af979e0f7ad54f708102be565f4df3c4d85c9fa82670508e9cf` |
| `src/components/front-desk/departures-table.tsx` | Application Source | 5611 | `5c69e532b9966c5fc61fc279730c8d42d728cb770f5ff2cc37a3724937e20d34` |
| `src/components/front-desk/direct-room-assignment-modal.tsx` | Application Source | 24654 | `24b2bfe0123a9f22ecde8e13d33f3247b7f128e12004acfc688db31257aa39b6` |
| `src/components/front-desk/front-desk-kpi-grid.tsx` | Application Source | 2321 | `f579dcbb0942c8a71426ac6c063140d8bcd590ff77701a43b6025ff2e83564d3` |
| `src/components/front-desk/in-house-table.tsx` | Application Source | 6871 | `09d675149b08a61bb60102412f31a995bb9fe4fac8a26c3adff173c8a1f97ce5` |
| `src/components/front-desk/index.ts` | Application Source | 560 | `f63b216ee9813d76ddf0cc0be4ecb28cd2af98d906b37373e730e01a50044329` |
| `src/components/front-desk/no-show-modal.tsx` | Application Source | 3793 | `a22465376e7a95cf4f3d4f4289df73a06bc9f1f95654a6357d3ac16bc6488c69` |
| `src/components/front-desk/reassign-stay-room-modal.tsx` | Application Source | 5754 | `4a885c71d631ec1324e9b6ff25343e9805733217130b9f31de622707491c167b` |
| `src/components/front-desk/stay-status-badge.tsx` | Application Source | 2608 | `2a2defbb611d0e89184bb1d49048443ae1e999b38cc989777f1ab8f418d1bfe6` |
| `src/components/guest-requests/assign-request-modal.tsx` | Application Source | 8101 | `67a4ad94ae0c342c41cd98ee7aec0a3793f2a998d2639b051ad39b9cb1a4f665` |
| `src/components/guest-requests/guest-request-detail-view.tsx` | Application Source | 24831 | `4fd0f91444ade2d49e61ab20cc98554b9dddb137dcb90797676b5d7e79baae2a` |
| `src/components/guest-requests/guest-requests-board.tsx` | Application Source | 46989 | `3ac8741671c122c525ee20d6d9f660489946621443ad25f68f84e147446eb893` |
| `src/components/guest-requests/status-action-modal.tsx` | Application Source | 5180 | `da640214db4e9127c26de80af7b99bb6fd76181437e826f381237e228b3adb68` |
| `src/components/guest/cart-context.tsx` | Application Source | 4893 | `7712b2771c0f83fabd9e00b7bd7c5c6317344a63eda4f731a4dc7722aacea115` |
| `src/components/guest/cart-view.tsx` | Application Source | 27397 | `920de97b3e089cff3aa16f0989c185cc3ec9deb14812ac289ead5c7040a69593` |
| `src/components/guest/dining-directory-view.tsx` | Application Source | 14866 | `e5fbd9857f8c8f30e80e26cd35268594ca44fe6940f1335d9b8d2b1d5644b250` |
| `src/components/guest/dining-menu-view.tsx` | Application Source | 22187 | `478e5da28b649caccb3205dcff259ac263eb090ae8f8778d15ea4ca7c5c0c3cd` |
| `src/components/guest/food-detail-sheet.tsx` | Application Source | 8187 | `b3b790e3e1ea3a6230a40f26b28688718284df164a680111df85ade11e30cb74` |
| `src/components/guest/guest-folio-view.tsx` | Application Source | 19232 | `8b16007a20c658ad07f77fc934ca41d33280a8803c9e5bfd7dfe71bc18fec892` |
| `src/components/guest/guest-live-refresher.tsx` | Application Source | 2194 | `e8701e09b5236286d3e7d50edb1badcdd530a5e7d5fa1daf0bcc89e978b5f786` |
| `src/components/guest/guest-order-detail-view.tsx` | Application Source | 18610 | `c1508acbecc7d0a0a373af96c538416b8868b2484b3992ec9c3c51f852c85c63` |
| `src/components/guest/guest-request-detail-view.tsx` | Application Source | 38089 | `d7cc00ad28fb666f1af1b82277edbb1b75fc816caaa1b91b6736dd04db676f9a` |
| `src/components/guest/guest-shell.tsx` | Application Source | 9200 | `b7b762e1f06e70f6539a2d297eab942bb02b65e9de35027ad93dae02c61bb697` |
| `src/components/guest/services-view.tsx` | Application Source | 67180 | `132b69c9d8aeda80c97aa599d025fb4acc1d5c1118f2a35cc1725711628aee6a` |
| `src/components/guest/stay-verification-card.tsx` | Application Source | 15827 | `e10e22ce11f70b1dbb1ab513388a8ae5bc6dc627c52e9836fc55e83b0cff7399` |
| `src/components/guest/wifi-copy-button.tsx` | Application Source | 1375 | `b4227335514c53e80eb0d21ecda7e49020597d95d65eb1e707fc7055a2db46a7` |
| `src/components/guests/duplicate-warning-modal.tsx` | Application Source | 4756 | `38867866dea62f156315f305c251a414c57b88bfad39a8d4a4a4f7dc93808527` |
| `src/components/guests/guest-form.tsx` | Application Source | 23653 | `6cc7a21f8720e2608f1b357f1ab07a687dbfabaa77e16ad303a6ed74f52168c3` |
| `src/components/guests/guest-kpi-grid.tsx` | Application Source | 1751 | `9bf4a4389a032050613e1da8a7e555d602a7d281ef71cb71129496a4dcf30359` |
| `src/components/guests/guest-lookup.tsx` | Application Source | 7376 | `53244d3d6aaf1840f7552cdc06e1d81551216b9ce96b0ff4353416a4f52f18fb` |
| `src/components/guests/guest-notes-card.tsx` | Application Source | 5889 | `9871c64558c37863938199f7354fbf7b8b6df8126edbdc28901c2fe1df96befb` |
| `src/components/guests/guest-preferences-card.tsx` | Application Source | 7827 | `aa40291d1596ab23623f7aac39eb108bfccf00a47b5e67c08b99d515db7659a6` |
| `src/components/guests/guest-status-badge.tsx` | Application Source | 1971 | `771f56010875df082e8fdace99e7b35d40f03b2dd2e4f709743f06cc13372da5` |
| `src/components/guests/guest-table.tsx` | Application Source | 10828 | `cf32f494b7c951f95978f6f76b5814f1df4d3b4f428b07c30e112eeef75ea5dc` |
| `src/components/guests/index.ts` | Application Source | 474 | `a8b5ed65fab22e44770f4aac3a30c8888582efa6b72391803f7e7d5bc201fbc3` |
| `src/components/hotel/hotel-cards.tsx` | Application Source | 14156 | `44619c29f3ab26356fa7ed63335590977147744345a6fd703e3ccd653d86cfbc` |
| `src/components/housekeeping/assign-task-modal.tsx` | Application Source | 4938 | `6e62eb1e94558b91cf478542651b98b93aa7c46dc595a7bfc78c5b4294edb062` |
| `src/components/housekeeping/housekeeping-board.tsx` | Application Source | 23507 | `45852918b1ed6c04f5d7dcdbfdc1394c57dcbe90f04ca3966ebd12e9e0bec772` |
| `src/components/housekeeping/housekeeping-kpi-grid.tsx` | Application Source | 5043 | `eb602c68f76adf9a0b6a4d8cf57635b503ef77f6b8328cc7be25b22a30488394` |
| `src/components/housekeeping/index.ts` | Application Source | 265 | `2f41f2df59f4ffd55d4b97dfe2c27672463ab3bf7c789e5239491304d29307fb` |
| `src/components/housekeeping/inspection-modal.tsx` | Application Source | 5720 | `5f9b99f1ef4e1229f91badfb27105e2dac5c530eba1bdbbdf2d6f01f976f7f75` |
| `src/components/housekeeping/new-task-modal.tsx` | Application Source | 6287 | `b72f95a2c06a526cd9dcc1fcc80cd1019f750ec96ac795691fd51ffc26a833e2` |
| `src/components/housekeeping/room-housekeeping-card.tsx` | Application Source | 12030 | `25dcf64193ddd56e2fbcfff4926af530a5b408abec7b8ffa02b612f7fa9df14e` |
| `src/components/housekeeping/task-status-badge.tsx` | Application Source | 3140 | `a1a50d4710b871eb6072ba718e75f75ff8de52fd4d53b1588b9878186dbc6f26` |
| `src/components/integrations/aiosell-manager-view.tsx` | Application Source | 20842 | `cc75f66d1a86ceb4a4ddf9842bcedc7207c614eeb4a418a83f9cc5ddf17aba4c` |
| `src/components/kds/index.ts` | Application Source | 339 | `2be485d84d4c9fefdd02504f57159aa7e518705e05fe0904858edad0bc5253f9` |
| `src/components/kds/kds-kpi-grid.tsx` | Application Source | 4287 | `5c99fd1c015b09456509a5642ab7391f0a3826feb509a1efb67a0ad9f28cda49` |
| `src/components/kds/kds-terminal.tsx` | Application Source | 15779 | `2f8eb6c7798ec3ee61a065304b6b8e56b4b40c41e3dc43be183eacbf57082be9` |
| `src/components/kds/kds-ticket-card.tsx` | Application Source | 13186 | `8e860177e80c48d4d25dfb16b65a7469e42f962a710c9ae5f008169b094a1409` |
| `src/components/kds/remake-modal.tsx` | Application Source | 3165 | `6c833d0a3ef143a965731163d275a7c1b6b338d30df24619d5ff9d9db01ad7a2` |
| `src/components/kds/station-manager.tsx` | Application Source | 9794 | `26f82325158a34c3ca8572959fd1eac277f7e67d5c5ac095aa7cb7c3986af819` |
| `src/components/layout/app-shell.tsx` | Application Source | 2989 | `ac8355d41668ca9055f20bb4fd7a062014d0f1afbb78fe8291f98c4678d7f034` |
| `src/components/layout/global-search.tsx` | Application Source | 13311 | `05311d0ad7a6fdfe27e42b0a75216189f3a2cfee41d6bd009a80ddaabc445924` |
| `src/components/layout/mobile-nav.tsx` | Application Source | 6506 | `2555f9e4b5e1886f7319ca4da111a5166d8639e496134ac6753c50183d212f37` |
| `src/components/layout/notifications-dropdown.tsx` | Application Source | 20066 | `65ef27be5a3ea29accfdcaf78a72d088c5d1b3cf3507587b369d4ca5ecd34a4b` |
| `src/components/layout/profile-menu.tsx` | Application Source | 6513 | `c1876da67db2169826fb807b9f99325ad4c26b15c67e5d5f7acef1d15b84e09d` |
| `src/components/layout/property-selector.tsx` | Application Source | 14871 | `094e85238587d25149e2c364ebf526a7fd450b087547f6c4809a970ebe6ecdd8` |
| `src/components/layout/sidebar.tsx` | Application Source | 8131 | `8eb18db0f4cac0aa3aed4aba6b1778d2bc37570ef2326d976c3d273eecade6ce` |
| `src/components/layout/topbar.tsx` | Application Source | 3270 | `b2c52d6f9650d063dcfc4e7fe39a091a4cd35647b3312dc86fe768b09d2fa798` |
| `src/components/maintenance/assign-work-order-modal.tsx` | Application Source | 5473 | `d144f584f92887011645931a7c7066a7dc4b205d4334c0b4a2e6a6afb2b5dee9` |
| `src/components/maintenance/index.ts` | Application Source | 552 | `6118c453ea7a96a9f00e53b5e7bf81f97eb3fc0b20f99ce23f4cc086a3ed6122` |
| `src/components/maintenance/maintenance-board.tsx` | Application Source | 29327 | `5f650b9487da27bab5e9defb84d5d6febc0e9c2b4c207ecd3e2c1df11bdb34cb` |
| `src/components/maintenance/maintenance-kpi-grid.tsx` | Application Source | 5408 | `dc96d172eae0a45a9c42e334d8e59cd1ad2a385b01698be4f9adec70d65e91b2` |
| `src/components/maintenance/new-work-order-modal.tsx` | Application Source | 10017 | `34bfd3c0c32e57f15818cbe732dbb7abcac6edd911ca3be4fffc734c88610738` |
| `src/components/maintenance/resolve-work-order-modal.tsx` | Application Source | 4069 | `83e6c774687f8880f2398ee3c574d211d05b5af79077d73b43c1eec91baa84c9` |
| `src/components/maintenance/room-maintenance-card.tsx` | Application Source | 8656 | `ba403ae7c1e6592c9747ae33b5ec8aa2b8b4dc295cbb4b14673002e5a14a6cba` |
| `src/components/maintenance/room-status-override-modal.tsx` | Application Source | 4509 | `7281dc38600ad6e0d6dab287117c227f4a01fce36ec81664aa2a28f63962956f` |
| `src/components/maintenance/status-transition-modal.tsx` | Application Source | 8093 | `a55d09743d7c1cc77d2f074a1a88b391621ddce9943682fd667cac71f6fe0511` |
| `src/components/maintenance/work-order-badge.tsx` | Application Source | 2604 | `19c891a70bc443f4d995699869cda65c7a0a65e4f1be846705bde8a3a8d941cc` |
| `src/components/operational-alerts/alert-sound-controller.tsx` | Application Source | 3411 | `95e8920a115146d12e5510b92993073651465901b43c58f5000e33feaafcdf96` |
| `src/components/operational-alerts/index.ts` | Application Source | 133 | `8f7546cebd06c03a1fa175084cdcc4d6d5ad6a797b00e6967d9692191a903c74` |
| `src/components/operational-alerts/operational-alert-overlay.tsx` | Application Source | 15905 | `fc15d7b2b4dc390a9c0ba2f310cb9de925b6c3256b7663473164f37aba957b1d` |
| `src/components/operational-alerts/operational-alert-provider.tsx` | Application Source | 14876 | `d77ced42100ef23a5e5ba804017467ac3701cb2acfc03ba52456b3432bd37afb` |
| `src/components/qr/create-qr-modal.tsx` | Application Source | 8231 | `aa03a009c8208f30fd0f403788d2a157356bee103784fce920a4cbf5380f6702` |
| `src/components/qr/index.ts` | Application Source | 167 | `31da25e0f0aeba40f726f1e9a23868f98bd57635996a09a0c8ede8d53bb115d7` |
| `src/components/qr/print-qr-modal.tsx` | Application Source | 5862 | `23c6dda2fe97623f1415b2a4cfdec2f29568c308a5d0ad103482691ee29f1f8b` |
| `src/components/qr/qr-code-list.tsx` | Application Source | 15675 | `41cb90eed590afb53324b118ac54488b06b9ea9118514410ec32806d69348db7` |
| `src/components/qr/qr-dining-publisher.tsx` | Application Source | 16325 | `abb116ffb20c4d4e5d7c74afb215f160f20092c4879b3c181a8aa5a401852229` |
| `src/components/qr/qr-kpi-grid.tsx` | Application Source | 4147 | `3ff5ad47579ead8d030c26c04d583ebcb03df76f0f2a626990e0429f41004339` |
| `src/components/qr/qr-manager-view.tsx` | Application Source | 2050 | `dc1b79a4f0c9b90576b95346d33bc69fc7c0fec4e392903dda0fa9fbee17c7a1` |
| `src/components/reports/business/business-attention-card.tsx` | Application Source | 4934 | `8f2d6b1381afd0d386298b77cd4e5fdc399829268070b0310af337e8e673e26a` |
| `src/components/reports/business/business-trends-section.tsx` | Application Source | 5238 | `dd1a812592a7a71a1e7ee8323612f3b181b037d2a94ec88333c1c90b10ecdbdc` |
| `src/components/reports/business/financial-operating-section.tsx` | Application Source | 9249 | `a85563e508d3fa91145b952ddcf847f4f6e1da56047dbd45098932e9e0736b90` |
| `src/components/reports/business/interactive-trends-chart.tsx` | Application Source | 12183 | `bdfea719198efec34ab1732886efbc002d03781307fe05c9940981f3cf27b446` |
| `src/components/reports/business/operations-intelligence-section.tsx` | Application Source | 9214 | `eba3c768c9f73e29383f5aa83dbc178ca2fee1545f5e347b7ede8cff59afdc0d` |
| `src/components/reports/business/outstanding-money-section.tsx` | Application Source | 4127 | `171cc679b81f196d8c36d6bf8a6c9d137610cbf3d5e0b1bd2102be69e00afe91` |
| `src/components/reports/business/owner-executive-kpis.tsx` | Application Source | 10313 | `b5aeaceccf1af0dfb9a320915ba48b122f9665ca102d113c3c5cdd132f3fef22` |
| `src/components/reports/business/restaurant-fb-performance.tsx` | Application Source | 8104 | `7a7a1b5bebfc26e2ed7018d6fc6d68a21e11c7a8342f82b9b7cac6bd1f99987e` |
| `src/components/reports/business/revenue-expense-flow.tsx` | Application Source | 7225 | `e7abc0de0c6e55b752a0303218cff517ec993badbe2a2bbf82dc81f7157feeea` |
| `src/components/reports/business/room-booking-performance.tsx` | Application Source | 7726 | `69cede6130c8d9cddab7dddfa52f170f52a6a8d1bcc160e672f1e856ec0b5d09` |
| `src/components/reports/kpi-card.tsx` | Application Source | 3280 | `a6cd7e7e5008ecb719235a077b3fbd6fd1cc9630df7cb330c4f814adcb90d1bc` |
| `src/components/reports/report-header.tsx` | Application Source | 8734 | `c74e83562f58961ae97306c8638ca502b3047c6013b86e4206d123009ebe11ba` |
| `src/components/reports/report-nav.tsx` | Application Source | 2879 | `f1db5a02ee199f8494a36d8536fe5861af8d886a1fef4fb2cd30e11b48033ddd` |
| `src/components/reports/staff-individual-drawer.tsx` | Application Source | 18808 | `abd950fa1207a6ed3dc4dfe64789590b246be0a43158788728604eebbcefa71a` |
| `src/components/restaurant/index.ts` | Application Source | 349 | `77518246146124181586c269e5e0efd82a0a5d986bc58e1819288e67b3a7c2fc` |
| `src/components/restaurant/menu-editor.tsx` | Application Source | 47183 | `b43f811a63224eb8cf45f78c112084303b002e6945f75fca9ce9cbe28d29703f` |
| `src/components/restaurant/order-status-badge.tsx` | Application Source | 3901 | `8041925daa66048bdbfcdb39a20fefeceb08585f51e604286ad700919f31768b` |
| `src/components/restaurant/pos-terminal.tsx` | Application Source | 76465 | `6a8d683494dbf834f8afa499fca5f16fda6f2d2890331d3273b95cc1ff3a10c9` |
| `src/components/restaurant/restaurant-kpi-grid.tsx` | Application Source | 2199 | `f3191161d3251a3dce1b195f311cedeeec049427ce5ec8f3d3cbbe63fbed2494` |
| `src/components/restaurant/table-map.tsx` | Application Source | 18335 | `f57eadc119c2ea4973c60b19b565cd61e6be014e3e5bde6ccedc5052f238fda9` |
| `src/components/rooms/index.ts` | Application Source | 246 | `c840f9aad0ab76e6a904436341fd26388db5ac5656d9c617f73a25e0326ca426` |
| `src/components/rooms/room-card-grid.tsx` | Application Source | 19576 | `9aa7798c56b1b9ccad3747c3bfe9e9158193c5eabfd1c70ca6b43c75d26e4d84` |
| `src/components/rooms/room-filters.tsx` | Application Source | 6160 | `c71511afb45bee5cfcfc13caed6bedb8c13cba6c1ba71d33ccbeaf31a2d2dfba` |
| `src/components/rooms/room-kpi-grid.tsx` | Application Source | 9100 | `f9676e1fea0a7b800af21d983423b482a1e3045f33ba08a283c006864bc734a3` |
| `src/components/rooms/room-live-details-modal.tsx` | Application Source | 42749 | `96ed34c3bb4f565aecc67b6666915f44411349b5dd159874372e87c1d61d59e2` |
| `src/components/rooms/room-status-badge.tsx` | Application Source | 4924 | `4fc3c20fb64fd40823dcf1f4dbb80e7eea673595b376423bc0a145bd42e0e038` |
| `src/components/rooms/room-status-modal.tsx` | Application Source | 5336 | `247c0ce93390b6d3f52d29327ef6f572ccbcbb303bc1816d0f54cd8c9a3b32f8` |
| `src/components/rooms/room-table.tsx` | Application Source | 9522 | `91861d93dfb13609c927f4d5c4ce686182aff66140b4714de85288429f628dc1` |
| `src/components/shared/content-container.tsx` | Application Source | 1065 | `834f6dee01870f75b7bbf5a334511ecc9847e58148359ccc3e8877e3a59f0b91` |
| `src/components/shared/page-header.tsx` | Application Source | 4143 | `39dc10a7ac08eed8c7834a21e962abb7d92138df67f99607ba925b0fe2d643e2` |
| `src/components/shared/placeholder-page.tsx` | Application Source | 1809 | `1fc9919ae97f214fc6f7fb9292ade0f9644bce387b924eccaaaf88fae2c8ef68` |
| `src/components/staff/add-staff-modal.tsx` | Application Source | 7278 | `304d088aac80d731aab77c6193f33fefe63f3513e292400e35d18bc4efb9b741` |
| `src/components/staff/edit-staff-modal.tsx` | Application Source | 7844 | `e5da5f99f1229bb91440c5d7d75f26b1c4959230c4fb877d7b6faee197a7bce8` |
| `src/components/staff/manage-access-modal.tsx` | Application Source | 7895 | `a2c4e2a8908584f4e225a3f74e2c9f4367c5eff8a4fba64e2e03c10bb3225fa7` |
| `src/components/staff/my-work-workspace.tsx` | Application Source | 44099 | `ff40e84476ccfd2706805f5d2b04fcbe6981d7d5ab29410a5dc27e9da683a957` |
| `src/components/staff/role-permission-matrix.tsx` | Application Source | 35045 | `ac8436cdaccfc03856abbbd9b63b6036352dfb2f836a795c39c47a4879ed9cbe` |
| `src/components/staff/staff-credentials-view.tsx` | Application Source | 10382 | `5e2c8f6a41f51ba82db3dba09385dc8d582de0fba48d7f16ced1f59e544e724c` |
| `src/components/staff/staff-directory-view.tsx` | Application Source | 39866 | `2728b5a3ab778dde76f7db607ead8538f0af350f9aaf031ac7be296a428508fc` |
| `src/components/staff/staff-profile-view.tsx` | Application Source | 40299 | `2250bf59b92509a8b30979b4491e2d84e47cddd34783d6247e6c3e3d8a1d1569` |
| `src/components/ui/app-logo.tsx` | Application Source | 1846 | `97877e9b2cc06da0ae91453a15803e033b20bd4b49570afc1f26fd35195e4093` |
| `src/components/ui/avatar.tsx` | Application Source | 3874 | `04ddb8f735ea651cd49bd997f76c482fed5671da84d5b78c83a31494a73ba8c6` |
| `src/components/ui/badge.tsx` | Application Source | 5348 | `4e762d9fb3a18e024affc9c14fdb69cc1275e43a33ed698c60122dd419dc3c4a` |
| `src/components/ui/button.tsx` | Application Source | 4238 | `eec00cee51d61b5ff7700fde6677ebbdeb4109067b2008764ebc5046b12eaece` |
| `src/components/ui/card.tsx` | Application Source | 2270 | `659c88430253afbdd69549d0aabbbc14a982a07f83e22453e596c835b7b3261a` |
| `src/components/ui/data-table.tsx` | Application Source | 9742 | `a3711b14dd537203591abcc6639bebb13560bf4c34d8833aa45b109e4eefeb6b` |
| `src/components/ui/dialog.tsx` | Application Source | 2662 | `9fa0b39b2c7a3d0d3ca96f42acdc1f89e4b68da2430b7e9211ef59499308c679` |
| `src/components/ui/input.tsx` | Application Source | 4988 | `6a7c42b9447b84fc968ba5d85201fa5984fb35d5c85b1a6421df084661c19007` |
| `src/components/ui/label.tsx` | Application Source | 33 | `7f40c13691a8919843a18e2203196865274eede0fd161c6741303a8d23dc3c0d` |
| `src/components/ui/modal.tsx` | Application Source | 7013 | `a24d7e127fca7010ad9bbb59e868f8246c2f54b6de2bbc54882928383c03d295` |
| `src/components/ui/states.tsx` | Application Source | 3727 | `2bb75a57a45d71e9d0a114cd73ac0a77a44e2cf14c47290c6d58fdb007188b48` |
| `src/components/ui/switch.tsx` | Application Source | 1689 | `318dc7915daf6fa7e17b986d39094fed66b855d870763d80f1c0e125cc333df5` |
| `src/components/ui/tabs.tsx` | Application Source | 6816 | `935e485f112cd8680b9f178ad5d667b23672f840a7dbc64aaa982b6345431022` |
| `src/components/ui/textarea.tsx` | Application Source | 36 | `80a8408175227313bb197db9f9600f5861ac3896f487193f1af2c1cfde03bd4a` |
| `src/components/ui/toast.tsx` | Application Source | 5631 | `cb5730577a0576e9717317701bcc02f3f4931475f9b7614a6cad80ffaa9091c4` |
| `src/config/navigation.ts` | Application Source | 6268 | `37c491a5a81f7da73ad3f9815c16fe673c94c60feee238422588e24cd02bf0ee` |
| `src/lib/ai/actions.ts` | Application Source | 4947 | `3864e15f6032fd19fdd2f2dce5c1c9a645f14ee579678198e2978d0a244effdc` |
| `src/lib/ai/audit.ts` | Application Source | 1567 | `e6dc0d1c597fe9e59b77b53c684b737952172a59769c8d70a442b89a1b08ee27` |
| `src/lib/ai/client.ts` | Application Source | 13405 | `1f499f165ade9e67dadf4ac826cb9f4269bcdacc9565cbfb8702edcb449b2cb2` |
| `src/lib/ai/config.ts` | Application Source | 1466 | `fcb4770311cf42858024614ba4be564d2c6ee17b1aeda9c7d889de79381d3d24` |
| `src/lib/ai/formatters.ts` | Application Source | 3381 | `4743d3e1053541c9452933781a389834ef7aabf14e7579afe50367a1f1465a8a` |
| `src/lib/ai/index.ts` | Application Source | 535 | `dee2cbb964086aef24e253ed74e090a7f25a441555574949d0db0a64faaba7a3` |
| `src/lib/ai/permissions.ts` | Application Source | 2690 | `788fd3a9c5c9c14ff720771a21ae489d85bddd378d852fa533fdd7dff10f942b` |
| `src/lib/ai/prompts.ts` | Application Source | 5589 | `bbf597dd14ef10078aaad3268d5f1d7671a4a73fe1e660b1a77cc800f3f04720` |
| `src/lib/ai/safety.ts` | Application Source | 3474 | `313596217611d0c2335daed7eaf2b4a62f104172ada9ef77767a1b26491a2cdb` |
| `src/lib/ai/tool-executor.ts` | Application Source | 3044 | `d6d3d3b4ddeafea74e2150d15ed497701a9919bf060bc6104e95d3819d1cb9eb` |
| `src/lib/ai/tool-registry.ts` | Application Source | 1368 | `c0ec1bac0033887a39ab733aad768d4a31715cd3ddefc99bb4566d2adc2580bb` |
| `src/lib/ai/tools.ts` | Application Source | 25293 | `ca41e210ee09766469cc3aacf9e4db29ff8ea84f074b77696bc7f194ae635b81` |
| `src/lib/ai/types.ts` | Application Source | 2413 | `21c0418f0dd195fb0bedc139f5511440bf781a5740a553c7c225c608f2153aa5` |
| `src/lib/alerts/operational-alert-manager.ts` | Application Source | 11958 | `2d41db9093912dee356787c4a26abfb624a83c5bae6559b2a509b292b9282744` |
| `src/lib/alerts/routing.ts` | Application Source | 3024 | `38e7101efe7b477ad945172e05f440cea33941465610b9d948ca2e2d13b3c2ce` |
| `src/lib/auth/actions.ts` | Application Source | 4544 | `76829add8bd09accd521f161c2d9db28f2f8156e2f0fc2f6dae4785dcb5f0fea` |
| `src/lib/auth/context.tsx` | Application Source | 10818 | `99c873e6cb8d99ec71061a922c3483de2dc86c3e0895c08c61214efe7299d19d` |
| `src/lib/auth/permissions.ts` | Application Source | 6525 | `4b353f375da4dab9456f41f525aee2edf8dc121a24451dc33e3475af6a7f23f5` |
| `src/lib/auth/roles.ts` | Application Source | 3928 | `d61c8318e21f4a2d8642c7fb1accc6f3fc6153aacf07f52597ccbc2273a5002d` |
| `src/lib/billing/actions.ts` | Application Source | 13291 | `b9af4a513faa9001d14d76e78cfb4f2401ac61702a515332f85da9b6cf89cead` |
| `src/lib/billing/permissions.ts` | Application Source | 2541 | `0edc6c0be3d16271960e803d9121f1b92d8b33b452dc9bd94b26d4611a05bf6f` |
| `src/lib/billing/queries.ts` | Application Source | 27969 | `c0bd1e7e3e53f380c3bc9ee631d79a109c5b6521892da5a48c275116182886ba` |
| `src/lib/billing/tax.ts` | Application Source | 2594 | `bd309701da4acba32c511ae31f2f26d855b33c276183318a6bba3b076653969c` |
| `src/lib/billing/types.ts` | Application Source | 7584 | `11f765d6b7df7ba757aa3a1bf8bba33db7cc2cae3c67fba862cc6f74aa645201` |
| `src/lib/booking/actions.ts` | Application Source | 17935 | `e261d7d6fb24fc39fe43635381368e034cdd0188a420b2f23a9c0112b0b1cc17` |
| `src/lib/booking/availability.ts` | Application Source | 4415 | `d591e7c783ff876e8bf4b31f07ac1b82e40152c22f0e69a5673fa928f03a1d42` |
| `src/lib/booking/index.ts` | Application Source | 339 | `bb9d8718c1abeaf44bf3343ee3e9dd12204b4673ebb7301e96bf4d053f16d13f` |
| `src/lib/booking/pricing.ts` | Application Source | 1911 | `e96711e3459d40776f11ed718560be608d9f366d4d508709a3ddc2b8bbfae26d` |
| `src/lib/booking/types.ts` | Application Source | 2646 | `9b7d0c11ef631de3b10bfb048d18ca30594f21e8c662c69b5fc2005d81d10005` |
| `src/lib/booking/validation.ts` | Application Source | 5154 | `618be73ce761b016f020db07ea63c8d44f00383fcaa3d0d63749ee68557a4560` |
| `src/lib/bookings/actions.ts` | Application Source | 19849 | `9c5f4fa79e52368d4ca3e2f75e0fb6672dca9df223bb48f7289e3fb6d011279d` |
| `src/lib/bookings/index.ts` | Application Source | 297 | `7bc4ec949f9e8dceda18aab46c451b1deb4e532fe32add9fcb887424bb190662` |
| `src/lib/bookings/permissions.ts` | Application Source | 2306 | `a6e7c143c49c0e6bd28d6da09f603063ab477c8566dbcadbb13ad67d2f6e0ad4` |
| `src/lib/bookings/queries.ts` | Application Source | 20430 | `1062902e57afa848401997d1f0e1a79eadf6d11951b651ac25fc3170150d9a9e` |
| `src/lib/bookings/types.ts` | Application Source | 3955 | `9dc9cf54c28914102581c9af5cc4b462645f600ae10e05c1b5af46b0b7754dad` |
| `src/lib/dashboard/formatters.ts` | Application Source | 4595 | `a09c028279f84f76b05897662186968e67cd11c28d9bca5cc207ebc6bd15b4e3` |
| `src/lib/dashboard/index.ts` | Application Source | 109 | `6710b79e7207e965863d8ba9d4ab4fdbc240f8349dd6d565360c865ec5c5f2a4` |
| `src/lib/dashboard/metrics.ts` | Application Source | 4086 | `81aa7b2cff679e27d3de35e4721c24d57858f435ae378d7b5d66bacdeb072b03` |
| `src/lib/dashboard/queries.ts` | Application Source | 13030 | `19cf6e5b3ce496d8a42016de5da48fa74a9f6db3d548eadd098e6a4e24504cbf` |
| `src/lib/dashboard/types.ts` | Application Source | 2362 | `b56857edc0cb93bd25984882b8f988de27f020961face9aa47f51eeff4316b76` |
| `src/lib/errors/index.ts` | Application Source | 4011 | `3ef9b17f3e21094d277070b68b0635e1e57ba5992a413471e85cee41938cf2d7` |
| `src/lib/expenses/actions.ts` | Application Source | 16315 | `35873f22d3be9091fe0061efddde2fc4b2dca6a6c3d352b1ca7a406e58a39a38` |
| `src/lib/expenses/queries.ts` | Application Source | 22522 | `b72e31d1eef15c8af7718ad2ad3e1cff85c1f565fa3b6970d569bea7d206342d` |
| `src/lib/expenses/types.ts` | Application Source | 4650 | `39125435f1b7b706f9e63e8f8a38b27ced18353e379e96161679b81375d13833` |
| `src/lib/front-desk/actions.ts` | Application Source | 16385 | `72625b704e02199eee958d3d356f04260f7f9434d88383dd91f240e39d9f1242` |
| `src/lib/front-desk/index.ts` | Application Source | 285 | `085548ac5c0cf226d6f5b1c44bfef72487198c54ab68680c60e4fbd4ed7a3668` |
| `src/lib/front-desk/permissions.ts` | Application Source | 1817 | `dfc024578a6d8f05a97619e4fa67ede022f0358c025da6e92e5f7b925d57dfa7` |
| `src/lib/front-desk/queries.ts` | Application Source | 14749 | `56763d58f3ad2c3db661a630ab8dd610fb4b817701a3cc19cf951d517d749698` |
| `src/lib/front-desk/types.ts` | Application Source | 3838 | `0bdc5cb4366627c90e55fe3440b3b78da0a174a3a83954f8890b41862baa74af` |
| `src/lib/guest-ordering/actions.ts` | Application Source | 4988 | `62f2ee327b78ed06ab73ee49bdaf3d1719cbc422569f1edf6c5093744d95d396` |
| `src/lib/guest-ordering/permissions.ts` | Application Source | 1140 | `6492aeca6e64097d15752d5d88cfc7f4b514e6ac9cb4e3f9b4a7403467552f55` |
| `src/lib/guest-ordering/queries.ts` | Application Source | 4241 | `431dacfe8703b453310f1d5de3a17bb6ac9cae4f3a69d2df6b6032cea52975e7` |
| `src/lib/guest-ordering/types.ts` | Application Source | 1975 | `7845a3990bab2ef99fffe4f8f2670d75c9ca65cf7ec0c3122abb5e819463badd` |
| `src/lib/guest-portal/actions.ts` | Application Source | 9190 | `2a098e89d54f0a80d5746958b5838bca434ea320e17c79a20bec18271b699e75` |
| `src/lib/guest-portal/index.ts` | Application Source | 110 | `9146e83ba7ff29f3322c1badaf72a209094d95041ca0cff3ff78a0a6da3a30af` |
| `src/lib/guest-portal/permissions.ts` | Application Source | 1678 | `71a0a363516a776f316fefa3a9366d9fd57f26895642f7245c65c80e92eba153` |
| `src/lib/guest-portal/queries.ts` | Application Source | 2997 | `d2c118a54cb906f951582dad17f7df7540254363698212c2a564daceac315e74` |
| `src/lib/guest-portal/types.ts` | Application Source | 3073 | `de7cb12d9c158677ae8857061751771cc98ab20b66e6aed134467eda188d717c` |
| `src/lib/guest-services/actions.ts` | Application Source | 20349 | `cd79c4a24e35b0cb5b501791a783ab894f8808e43b79903a7c2922c34e554019` |
| `src/lib/guest-services/permissions.ts` | Application Source | 2219 | `0e2a8f8f1221d95abd0a7dd780bddb8febbbd3b17ea33bc5176c73f563e1a424` |
| `src/lib/guest-services/queries.ts` | Application Source | 9667 | `4faff62ca08e3485e2388b929848025e1190dab3c45309f8f09965440f26ccfe` |
| `src/lib/guest-services/types.ts` | Application Source | 3056 | `ba748bb4cdc5d1b93507ae26f60083aab4a6ceb37331f9a329cfaac597b2519e` |
| `src/lib/guests/actions.ts` | Application Source | 13344 | `3c330e7990f69b943f49c702ea635a237d54f6a7ec4dae378d206e7d1761e805` |
| `src/lib/guests/index.ts` | Application Source | 291 | `f2a349fb44dfeab202de0f80642e7e70d1e6c64c43e063633258ad409f3ccf99` |
| `src/lib/guests/permissions.ts` | Application Source | 2178 | `6f0d14e89516e72fe3952dfb66a1e26aedc9d350eea5964f5d89b714d814d4bd` |
| `src/lib/guests/queries.ts` | Application Source | 15912 | `c96a4cbb58a6aa580242920aa5278bf8af81701a51063c553d21268c4a039110` |
| `src/lib/guests/types.ts` | Application Source | 4738 | `7d16f921fa09eba99064934eafb3900e26bdb52a5885f32a5e59e97345c82f69` |
| `src/lib/housekeeping/actions.ts` | Application Source | 17351 | `3d0e95268fa788996f4df2961ac75d46dd709eed8c2715ac9c014f443077b50e` |
| `src/lib/housekeeping/index.ts` | Application Source | 110 | `9146e83ba7ff29f3322c1badaf72a209094d95041ca0cff3ff78a0a6da3a30af` |
| `src/lib/housekeeping/permissions.ts` | Application Source | 2062 | `95a6f3a039e8053044f028e558acb1085559b63802bb52bf3ba508e2701c138e` |
| `src/lib/housekeeping/queries.ts` | Application Source | 10485 | `3f782619f7306672a356ba0ac8c2c11a2597d4a14360582929bfb67e89dd02f4` |
| `src/lib/housekeeping/types.ts` | Application Source | 4212 | `013fce741944289ed91262ebcee5dc2f0dc250f4f2e9eb2958c302bf020d46d7` |
| `src/lib/integrations/actions.ts` | Application Source | 5065 | `ef2476976dafd32f1b94ffb31f7d873f49e1875dfa763fc5ee03e98d1b0dab2f` |
| `src/lib/integrations/aiosell/actions.ts` | Application Source | 9970 | `c711e85f9bca44d26d6f483730961ac1a543f9691858acc415c6d21740f091c8` |
| `src/lib/integrations/aiosell/client.ts` | Application Source | 3263 | `944bfd7f4f7860e27e7e062d77c8a910c0343b923cde231beec7be2dc6bf0880` |
| `src/lib/integrations/aiosell/types.ts` | Application Source | 2353 | `2667bae404c697744b79bed826a0136b607549a9af0df269887e7841190f7219` |
| `src/lib/integrations/aiosell/webhook-handler.ts` | Application Source | 13502 | `54a5ef44114a626048db71059cade4971f4d669ec8719ae2ccccdb322da4d2b7` |
| `src/lib/integrations/index.ts` | Application Source | 307 | `7f3cd8af6048156a6e9f89de29798ad491a3576de55e07557225cae55cec8604` |
| `src/lib/integrations/permissions.ts` | Application Source | 942 | `5977994cf533be889dbe2e6fc91e9dd41249d1d606087df1fc54957aeabb8fad` |
| `src/lib/integrations/registry.ts` | Application Source | 4771 | `fe691d66ba47ea8fb24b495dd9f64157489f7d7ab54b753a0a276c79a7a55581` |
| `src/lib/integrations/types.ts` | Application Source | 1243 | `6f9e0036d7291602d7051cb5234f1b699dc532d78c1945d138c28e775a58fd03` |
| `src/lib/kds/actions.ts` | Application Source | 10136 | `c94f89cc35e8f9e8df05c09c306b24810786b9731fb21995bd115cf525000a8c` |
| `src/lib/kds/index.ts` | Application Source | 298 | `479217459ae012eebdbf2e00922ddf65780e8449814886f30bf013c6b70506c8` |
| `src/lib/kds/permissions.ts` | Application Source | 1611 | `daaaebb4514eefa5bfdb14d970f81ccc644f84ca902ce6ecabbc30f19d023b50` |
| `src/lib/kds/queries.ts` | Application Source | 26041 | `d25a7bf158cf39eaafbe7eea42b816a6edf4a23e90ab70c30365a77d157825a2` |
| `src/lib/kds/types.ts` | Application Source | 3327 | `61997fbd15f62fe29a5cd74cb60866c5f1d7bf16b102801cd147963d8a3573e5` |
| `src/lib/maintenance/actions.ts` | Application Source | 22796 | `b3a2957dea1db7a93d012040af6b99dfd18cab2a7cc4a54e4ecf10657ba082fa` |
| `src/lib/maintenance/index.ts` | Application Source | 288 | `1e3e0c7150c210be7a1193c24219be82bafdb1cdb1ff70988ce37d752e33549a` |
| `src/lib/maintenance/permissions.ts` | Application Source | 2561 | `1432139ddc89a61a89789e8dec9c9e26dfa56688d9a89c0e6d8b3f92368a85ff` |
| `src/lib/maintenance/queries.ts` | Application Source | 13508 | `6ea30fbb3e46cb3fffb3c0dcafa773d27b78d2b240cc73bb6299f0f345ffe9b0` |
| `src/lib/maintenance/types.ts` | Application Source | 4507 | `ee2b6546cfbcdd724002f6bc20d13c2ac27d1e831f13bb7b640bf4a6a3b7f783` |
| `src/lib/notifications/actions.ts` | Application Source | 15921 | `7717633b2a0ebb52bb98ca2b8470151b6b22b8ef47e3652ecf9d14af9614eabc` |
| `src/lib/notifications/config.ts` | Application Source | 1378 | `cb501a1ca3f99fc890676a37dffffd3cec9c7fd8d0380d147e31538f4c57ea26` |
| `src/lib/notifications/dispatcher.ts` | Application Source | 6621 | `0dc53dd8eb1094443d1f1b8cc99726c47905c1f7c22ef6a98805c9df75947e89` |
| `src/lib/notifications/formatters.ts` | Application Source | 1606 | `0c7407ee543defef7981cecee8e8124a8859030bc7620f2b26fa361ac898b97c` |
| `src/lib/notifications/index.ts` | Application Source | 455 | `6ab461c8373829857d4b832f29bddefed36e7941f62da54f1356db8f2e50bc22` |
| `src/lib/notifications/permissions.ts` | Application Source | 1686 | `d692f53047555ebaab62280a1dd0c699c060f37a038fb5c29b0b726e831ff28d` |
| `src/lib/notifications/preferences.ts` | Application Source | 2089 | `ecd53ccd51e34fba33816092ea0f6889383788a07be7cbfffaac81b60de7965c` |
| `src/lib/notifications/providers.ts` | Application Source | 5229 | `dbb766a7e45eaf4a76630c329beee682f7393af92f068861ed6be4982302ebe8` |
| `src/lib/notifications/templates.ts` | Application Source | 7081 | `51840bfed065535759fb9a89faf39b0d8d411d764d92cc9537d73db812a1d400` |
| `src/lib/notifications/types.ts` | Application Source | 2689 | `686809463aab71ecbf542ee8450e7314a4703f1303c4955bd60ca889ec3c49f1` |
| `src/lib/observability/index.ts` | Application Source | 26 | `04a2d18c11897d47e4db1ca2ca9f36b08855af9639f6c07b455e322586aa3874` |
| `src/lib/observability/logger.ts` | Application Source | 4205 | `6f0632dc8dcb91a3a62933f81a8dabb75c4496cd22074fad1dad8de3fa0c02e6` |
| `src/lib/reports/actions.ts` | Application Source | 10202 | `b95500c0377ff1ffbfb232e5c83e6a81a7e542b15bd3f3f485bb85935a0fe36c` |
| `src/lib/reports/business-actions.ts` | Application Source | 4870 | `034d95a528f2fafbad63cdc75b93376385b045ddd56d4e13b449c16a7c1ef040` |
| `src/lib/reports/business-queries.ts` | Application Source | 27418 | `859d4a8f748e15070f59b66e4d2badbeec704d47b24f84e191ab4ea987b3e0e0` |
| `src/lib/reports/business-types.ts` | Application Source | 4467 | `d3063c9facddbb067212984455669da7ca7f6252fca193d8f9d338a85bb7178e` |
| `src/lib/reports/formatters.ts` | Application Source | 2905 | `7f9b64462d2aa63ec73a0bf7a4a6d20ae4fa4ede211742f03a530de02a79bf2a` |
| `src/lib/reports/index.ts` | Application Source | 347 | `44aa2736e0a999659d8ef7c0efffd0eb678a32fbfce1faf3c81a2761e9d9fd78` |
| `src/lib/reports/metrics.ts` | Application Source | 8630 | `ec055caf18be65a31131fc2020bf4add4ce54ba0306c90e8073bbcc88791e0d0` |
| `src/lib/reports/permissions.ts` | Application Source | 6344 | `f69623e577ce39e39bcdfa2fe7bdd9dc23907403de99937472b44a18d17db26f` |
| `src/lib/reports/queries.ts` | Application Source | 82021 | `2b74a70dfb871ae0004c71f146cb6811913b5bec9f5cb90fc7abd5bd7e219cb4` |
| `src/lib/reports/types.ts` | Application Source | 20857 | `9f24c6d06bd20cd715ab127dbbe7d41043aa8d062a37bdc617ad275a8e0cf6dc` |
| `src/lib/restaurant/actions.ts` | Application Source | 27213 | `f995e47f3980377d7d2707b77dc760f7c5f41a1759b83490cf4f528b887b2147` |
| `src/lib/restaurant/index.ts` | Application Source | 286 | `6597c01d1c1f914cf04b149f6991fb99b65193111db50ae0b707c3d48bcb5157` |
| `src/lib/restaurant/permissions.ts` | Application Source | 2923 | `583af336e8522e9b13245157f23b745c1b177a58f6dfd3a84b8a1c7ec150ae4b` |
| `src/lib/restaurant/queries.ts` | Application Source | 16571 | `b6988ccc8378e75996dcda513c6b20c3efaa4cfac4bd23b25dc3ad1b6836ccea` |
| `src/lib/restaurant/types.ts` | Application Source | 6528 | `5374bf9be04ecc53818cceaf22fda7d0b53653e0fc33e0b56a71f66e23d38a16` |
| `src/lib/rooms/actions.ts` | Application Source | 23428 | `ddff87d9c27720350444ea9dc1d632db2cd5801c8e2b05f327439b4aa0ca9973` |
| `src/lib/rooms/index.ts` | Application Source | 110 | `9146e83ba7ff29f3322c1badaf72a209094d95041ca0cff3ff78a0a6da3a30af` |
| `src/lib/rooms/permissions.ts` | Application Source | 2278 | `09d5bc9dcf12a35244fd717e690dac0994900bf71b2bc3447e658a91f46f9980` |
| `src/lib/rooms/queries.ts` | Application Source | 19194 | `f8d2d604cc36e639587756c56c51f10d05db0cd389bfe5a45f26f00477213595` |
| `src/lib/rooms/types.ts` | Application Source | 3361 | `80dc8ae532cde949f75b0e3997f77c340de6d02e7482226626044ca96143b48e` |
| `src/lib/security/index.ts` | Application Source | 32 | `3845bdcbf6ff32edcb1d5ceffedb28912a3cdea05a60b3de31ab993e6fcb95d8` |
| `src/lib/security/rate-limiter.ts` | Application Source | 3202 | `d24dc96baebbddda3c21dd505fe9237cd3450330c154e71e7e4559c02a880ede` |
| `src/lib/staff/actions.ts` | Application Source | 41192 | `294f9c50564b07b5afc316e1affa8e1c48077dab97bbc063ee3f7222d93d404d` |
| `src/lib/staff/permissions-data.ts` | Application Source | 10924 | `49788088e550e7eb8f5ede9092bca8a473aa6382e296a55e574b10ddf60f66bd` |
| `src/lib/staff/queries.ts` | Application Source | 5479 | `1cf0a05c23168489bee9ed65832e39633aff5038ac4005cbea8ccfb9900670f7` |
| `src/lib/staff/types.ts` | Application Source | 4441 | `c3e58ef88c4d1f45aa7f4e06396b592d1274b1caef2fd28d643c627ac96c084b` |
| `src/lib/supabase/admin.ts` | Application Source | 455 | `e772b6553c5e41b1cff313d79e0c4d5db8927f5cbc74b27f2b6cbaa948452a6c` |
| `src/lib/supabase/client.ts` | Application Source | 595 | `1197fb127829f5988ac598873eb280441cf29f772acaa8f684f10e13a058b148` |
| `src/lib/supabase/middleware.ts` | Application Source | 2218 | `967707b07871922f901cc490f9189a5044393f9e33d4610e4c2a31a054dd226b` |
| `src/lib/supabase/server.ts` | Application Source | 882 | `dbf00e1726161132d8be800dbb26444268da807012f733174970fbc508d1994c` |
| `src/lib/utils.ts` | Application Source | 169 | `d1f1e0d62cb8d8d1e04c26e14de842d8a151f75812d81b046c65b5d1fe8e4b27` |
| `src/proxy.ts` | Application Source | 701 | `a616ea5b2dc1afa40e13740a8e1581ff01bacf34ce7dfe6a0bd7fc15826cdbe1` |
| `src/types/index.ts` | Application Source | 3397 | `43530000fab6c375d8a92c8e7b2842fae14187201b78ab43e61eb9e8fda4c232` |
| `supabase/migrations/20260925000001_create_identity_and_tenancy.sql` | Database Migration | 6046 | `f50a32fdc25756889007c4dae6fc93b8111782a916ab037bdc2d4000e01ba072` |
| `supabase/migrations/20260925000002_create_rls_helpers.sql` | Database Migration | 3009 | `8182b9be271cc7e226c6edec96120767bc5d79ebd953bb3d5abc25783b227fd4` |
| `supabase/migrations/20260925000003_create_rls_policies.sql` | Database Migration | 6559 | `7eea61a482cc567e87e640b1fbdfdadb43d78876265c8fe0db4fd8b20f34bdb9` |
| `supabase/migrations/20260925000004_create_onboarding_rpc.sql` | Database Migration | 6013 | `3a86f1ed5fc4a25ced683487a0431dce609696a5be14fff491209e4038552c88` |
| `supabase/migrations/20260925000005_create_room_management.sql` | Database Migration | 5455 | `593e84e0f48ff07c2e9bb119574d33b4e7efadf3b2208e762b95db5ca3b66c51` |
| `supabase/migrations/20260925000006_create_room_rls.sql` | Database Migration | 4299 | `0bc3c3ab316a46ac95415867e2d7f36aeb73b65442f3e0114898596c6d142a99` |
| `supabase/migrations/20260925000007_create_reservations_schema.sql` | Database Migration | 10880 | `a73849728f779d3fb5039d52db731f346e3027a7ef0809ade02527b235074c9d` |
| `supabase/migrations/20260925000008_create_reservations_rls.sql` | Database Migration | 4582 | `1802279a4d8f37db54507957c86775b5c6bffa4d6cba37eeccab1e7cb2ed9408` |
| `supabase/migrations/20260925000009_create_stays_schema.sql` | Database Migration | 6470 | `62c012ec17bf9f1934aa3363337b69b65b75c4af065cb99fd92a08d58a93dc6b` |
| `supabase/migrations/20260925000010_create_stays_rls_and_rpc.sql` | Database Migration | 11663 | `35fd03bf436ef0fbb05ac06a9e22c128c5f2136cc85a80a4fea0aaac6e062b82` |
| `supabase/migrations/20260925000011_extend_guests_crm.sql` | Database Migration | 9410 | `ec809128f66cd927e6369e5d8f988f79994309993eee6f9832acbc5b1cdcf442` |
| `supabase/migrations/20260925000012_create_housekeeping_management.sql` | Database Migration | 28045 | `c6899226b30c55d0fff930083ccf2597d29c470d7097bdc903016b7cf097592d` |
| `supabase/migrations/20260925000013_create_maintenance_management.sql` | Database Migration | 44822 | `4e0a336e4a42f39b3318be764e0dbe70aa9b630ffb17954072b0bdb28807d307` |
| `supabase/migrations/20260925000014_create_restaurant_pos_management.sql` | Database Migration | 38788 | `7c966206c830577e50980c491ab073e461f56e55800e14764234bbb6b015066e` |
| `supabase/migrations/20260925000015_create_kitchen_display_system.sql` | Database Migration | 38376 | `c4c21dc05d6a7e23eee28cd3ff0e41fefa9e242eb9014df325591ec837a5ef2a` |
| `supabase/migrations/20260925000016_create_guest_qr_portal.sql` | Database Migration | 25009 | `dc944a81de8be28df0cc4f5c8cbeef4541f75b32a3dd40aea338ace367ba96b6` |
| `supabase/migrations/20260925000017_create_guest_ordering_and_services.sql` | Database Migration | 44611 | `91fd822fb3053f13fb894fb66da6b8b90946dff486027e3ce79be233d6c7d8c7` |
| `supabase/migrations/20260925000018_create_billing_and_folios.sql` | Database Migration | 61346 | `294e3636974cc96a1dbbc3f1c52d0bfdf20d4f39109f00d36fe831bd2419e123` |
| `supabase/migrations/20260925000019_create_inventory_and_suppliers.sql` | Database Migration | 15284 | `9afbc26044cf60aa44b05947ade500275315b2dc3c1e57a4b3b91725b3fd4444` |
| `supabase/migrations/20260925000020_create_staff_and_expenses.sql` | Database Migration | 7765 | `3531375d90c8a84dcbaf82acbb4b80a1b67125883ad92b0558512f912d6c5ac6` |
| `supabase/migrations/20260926000001_phase21_notifications_integrations_booking.sql` | Database Migration | 5007 | `3e4e857601d6b47ed38a14ba5fe70a8e22e4beea9018f74d149ea41ff40a2b4d` |
| `supabase/migrations/20260926000002_phase22_production_hardening_indexes.sql` | Database Migration | 2355 | `726e02f582a1c9f8c18f025442a27e76c394b780ca9e5aa43f2a22ccef1f7186` |
| `supabase/migrations/20260926000003_guest_qr_portal_token_resilience.sql` | Database Migration | 11336 | `f1861d319efc994a9832f320f5998f41f12a4868047a56b6cfc64efc98523866` |
| `supabase/migrations/20260926000018_qr_request_dispatch_and_realtime.sql` | Database Migration | 4009 | `71e6defb136422512e7e71fce0ff03abe2cbd26a6f9473606b2c0482a27e4afe` |
| `supabase/migrations/20260926000019_fix_guest_service_request_events_actor.sql` | Database Migration | 16127 | `1bc645f7f719983d9409d34fa09c55316b3119560d46cf6ad4e2906e61b03d12` |
| `supabase/migrations/20260927000001_phase7_food_ordering_e2e_sync.sql` | Database Migration | 11519 | `81ea2491b8ddd896b25b314d983f15d9fed34e0b2f04f290dd3e23155d8cdcdf` |
| `supabase/migrations/20260927000001_seamless_demo_guest_qr_access.sql` | Database Migration | 6496 | `3c2b0795757d018fa31cdbac4922812f9562b8d79d1881a1a9a63d8d274ccbbb` |
| `supabase/migrations/20260927000002_enable_realtime_all_tables.sql` | Database Migration | 1106 | `fd67f86f42810361e7c7d1ff624bb07ec3ae990d2f61591108343647eb9c0253` |
| `supabase/migrations/20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | Database Migration | 14946 | `56fcc767a18ebada1cad38ad53342568771afaf73c9f8c3ac2ce4daabad64e6b` |
| `supabase/migrations/20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | Database Migration | 3671 | `f1b6b352dc3a5e5bd38c1acc59a6b81be904d82eae0eacdcbd616739a5033b21` |
| `supabase/migrations/20260927000005_billing_recovery_and_rpc_repairs.sql` | Database Migration | 19230 | `d57e143aff67eaf4dadca357d0935985e789b725bcbb7ddd2564ddc06e502985` |
| `supabase/migrations/20260928000001_assign_room_and_pos_checkout_engine.sql` | Database Migration | 22728 | `ab54079a8a8116ca5078aaa63607a375decb82466a6227681746caede2693bfb` |
| `supabase/migrations/20260928000002_fix_checkout_profile_fk.sql` | Database Migration | 6876 | `462531c8b78111788d7ae1451bb8cf2ce3d3c6d8903ebaae6e36870b086b69c9` |
| `supabase/migrations/20260928000003_fix_assign_room_check_in_guest.sql` | Database Migration | 10747 | `0f76c7e7a73284df03fe1899d544fe2d0cc488b72bf3960e5cfc631d2728b729` |
| `supabase/migrations/20260928000004_fix_assign_room_checked_in_status.sql` | Database Migration | 10496 | `7edbfb17c7ca4e882057cfbaf835c87423299e2d10a2d2b6037a51cdc4f27317` |
| `supabase/migrations/20260928000005_auto_post_pos_orders_to_room_folio.sql` | Database Migration | 12232 | `851f8d6c7aaec2b2d3a02ef611c1d0e077ee621bbdff48af9378c80e144ea017` |
| `supabase/migrations/20260928000005_create_hotel_expenses_and_business_bi.sql` | Database Migration | 11883 | `107eb8d1602fb1c959613aa7ea73c362769528956adffb9971f2dabf6a6b7834` |
| `supabase/migrations/20260929000001_create_granular_permission_schema.sql` | Database Migration | 26933 | `fa658eeb2175af3e35df20891e8e9ba17da109211139421979079c7f4194eb07` |
| `supabase/migrations/20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | Database Migration | 3637 | `42e24b947779e4a78b99b2321f2b5ec030ea2b19b7dffadda92c52f203b03508` |
| `supabase/migrations/20260929000003_fix_staff_assignment_tenant_and_fk.sql` | Database Migration | 7840 | `4c2413b4ca3ab47ba4d3e1872a302da92bc5ac175a43435b0fbdd4a623235739` |
| `supabase/migrations/20260930000001_add_guest_service_request_followup_rpc.sql` | Database Migration | 6396 | `e3bb81b06a8a94b40c18ff62c3d157c5d65c26401ab5c0ae7a61a6d8935c5e5d` |
| `supabase/migrations/20261001000001_create_aiosell_channel_manager.sql` | Database Migration | 6173 | `d39c64b6a6b8ec47b4ea1196d6e5ccd1eb3ffcb0299dd8c78fc13733a204d72e` |
| `supabase/migrations/20261119000001_security_remediation.sql` | Database Migration | 23305 | `5a26d1497c3e19d9625c954f442c0ca6a4fcbfeb515a7f7402abfc13fa76149e` |
| `tsconfig.json` | Project Configuration & Dependencies | 698 | `5b59fedc1e3cb2f8f7e03db62b21f274b6577feca53f0374549cd62fbdef721a` |

---

### 6. Archive Verification Confirmation
1. **Integrity Check**: The zip archive `stayhub-source-evidence.zip` was verified by reading its file header and opening its entry table.
2. **File Count Assertion**: Archive contains exactly **571** source files.
3. **Zero Secrets Affirmation**: Scanned all staged text files against live connection strings, database passwords, and environment secrets; zero prohibited patterns were detected.
4. **Migration Parity**: All 43 physical migrations are present with identical filenames and contents.