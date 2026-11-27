# STAYHUB PMS — PHASE 2B VALIDATION PLAN
## REPORT 60: G1 REVIEW CORRECTION & CATALOG/PRIVILEGE CLOSURE (v1.1.8)

**Document Reference:** `REPORT 60` (Successor to Report 58; Report 59 designation reserved for independent review)  
**Associated Validation Plan Working Copy:** [`docs/phase2b-validation-plan-v1.1.8.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.8.md) (Version 1.1.8)  
**Historical Canonical Plan:** [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) (Version 1.1.7 Baseline)  
**Preserved Historical Baseline:** [`docs/phase2b-validation-plan-v1.1.7.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.7.md) (Version 1.1.7 Preserved Copy)  
**Date of Audit:** 2026-11-27T11:45:00+05:30  
**Audit Scope:** Resolution of Independent Review Findings G1-01 through G1-07 for Gate G1 (Validation Planning & Static Preparation)  
**Status:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED**  
**Gate G2 Provisioning Status:** **STRICTLY LOCKED / GATED**  

---

## 1. Executive Summary & Review Scope

This Audit Report 60 documents the corrective actions implemented in the StayHub PMS Phase 2B Validation Plan working copy (**v1.1.8**). All modifications resolve the seven specific review findings (**G1-01 through G1-07**) identified in the Phase 2B Gate G1 review pass.

In strict adherence to governance boundaries, this pass is **purely documentation and static design authoring**:
- **Zero Database Operations**: No database connections, queries, DDL, or migrations were executed.
- **Zero Runtime Operations**: No automated tests (`vitest`), application builds (`next build`), servers (`next dev`), or dependency modifications (`package.json`) were performed.
- **Phase 2A Immutability**: All Phase 2A deliverables (`stayhub-phase2a-source-closure.zip`, `phase2a-source-closure-manifest.md`, `project-audit/53-phase2a-final-source-closure.md`) remain 100% untouched.
- **Evidence Preservation**: The canonical v1.1.7 documents (`docs/phase2b-validation-plan.md`, Report 58, checksum register v1.1.7, and checksum attestation v1.1.7) were preserved without modification. A dedicated historical copy `docs/phase2b-validation-plan-v1.1.7.md` was established prior to drafting v1.1.8.

---

## 2. Review Findings & Corrective Resolutions (G1-01 through G1-07)

### Finding G1-01 — Incorrect PostgreSQL Catalog View (`pg_available_extension_versions`)
* **Review Finding**: The validation plan documentation incorrectly referred to `pg_available_extensions` when discussing inspection of the extension `trusted` property. In PostgreSQL, `pg_available_extensions` contains only `name`, `default_version`, `installed_version`, and `comment`; it does not contain a `trusted` column.
* **Resolution in v1.1.8**:
  1. Updated Section 4.4 Step 10 and related summaries to specify `pg_available_extension_versions` as the authoritative catalog view.
  2. Documented the required query and the exact applicable fields inspected:
     ```sql
     SELECT name, version, installed, superuser, trusted
     FROM pg_available_extension_versions
     WHERE name = $1 AND version = $2;
     -- Bound parameters: $1 = extension_name, $2 = extension_version
     ```
  3. Added the explicit invariant that the test harness and DBA must inspect the exact extension name and specific version requested, verifying both `trusted` (boolean) and `superuser` (boolean) before deciding privilege requirements.
  4. Clarified that an extension must **never** be assumed trusted merely because it is present or listed as available.

### Finding G1-02 — Overgeneralized C-Language Extension Rule (5-Step Decision Procedure)
* **Review Finding**: The previous baseline contained a blanket statement implying that every extension containing C-language shared libraries necessarily requires superuser installation privileges.
* **Resolution in v1.1.8**:
  1. Removed the blanket generalization regarding C-language extensions from Section 4.4 Step 10.
  2. Replaced it with an empirical 5-step decision procedure:
     - **Step 1 (Inspect Identity)**: Identify the exact extension name and specific version requested by migrations.
     - **Step 2 (Inspect Catalog Properties)**: Query `pg_available_extension_versions` for `trusted` and `superuser` properties.
     - **Step 3 (Review Requirements)**: Review the extension's control file, installation prerequisites, schema requirements, and relocation constraints.
     - **Step 4 (Determine Privilege Feasibility)**: Determine whether installation can be safely performed by a non-superuser possessing database `CREATE` privilege (specifically when `trusted = true` and `superuser = false`).
     - **Step 5 (Document Additional Privileges)**: Document any additional privileges or administrative pre-installation required for that particular extension and version.
  3. Documented that PostgreSQL explicitly permits trusted C-language extensions (such as `pgcrypto` or `uuid-ossp`) to be installed by non-superusers with database `CREATE` privilege when marked trusted by the distribution. Untrusted extensions require pre-installation by `stayhub_maintenance_admin`.
  4. Reaffirmed that under no circumstances are `SUPERUSER`, `CREATEDB`, `CREATEROLE`, or `BYPASSRLS` privileges granted to `stayhub_test_runner`.

### Finding G1-03 — Maintenance Role Capabilities: Visibility, Termination & Preflight Checks
* **Review Finding**: The plan utilized `stayhub_maintenance_admin` to inspect `pg_stat_activity` and terminate sessions belonging to `stayhub_test_runner`, but did not sufficiently specify or justify the privileges required for these operations.
* **Resolution in v1.1.8**:
  1. Expanded Section 4.4 Subsection 1 with a dedicated "Maintenance Role Capability & Privilege Architecture" distinguishing:
     - **A. Database Ownership & `CREATEDB` Boundary**: Neither `CREATEDB` nor database ownership provides visibility into other roles' sessions in `pg_stat_activity` or permission to call `pg_terminate_backend(pid)` on backends of distinct roles.
     - **B. Session Visibility**: Documented that non-superusers cannot see session details of other roles by default. Evaluated the least-privilege model: built-in role `pg_read_all_stats` (cluster-level read-only statistics) vs role-based visibility.
     - **C. Session Termination Authorization**: Analyzed PostgreSQL authorization rules for `pg_terminate_backend(pid)`. Evaluated the narrowest practical model: granting `stayhub_test_runner` membership to `stayhub_maintenance_admin` (`GRANT stayhub_test_runner TO stayhub_maintenance_admin;`). Because `stayhub_test_runner` is an isolated test harness role with zero application or administrative authority, this role membership confers exact termination authority over test sessions without granting cluster-wide termination capabilities. Contrasted with `pg_signal_backend`, which confers cluster-wide termination authority over all non-superuser backends.
     - **D. Mandatory Preflight Checks**: Codified explicit preflight checks through the maintenance connection prior to attempting termination:
       - Visibility check: Confirm metadata in `pg_stat_activity` is not masked by `<insufficient privilege>`.
       - Termination authority check:
         ```sql
         SELECT pg_has_role('stayhub_maintenance_admin', 'stayhub_test_runner', 'MEMBER') AS has_termination_authority;
         ```
     - **E. Governance Review**: Mandated that the grant model be formally reviewed and confirmed against the pinned PostgreSQL version and role configuration before Gate G2 authorization.
     - **F. Strict G1 Assertion**: Confirmed zero `GRANT` statement executions or database connections in Gate G1.

### Finding G1-04 — Architectural Separation of SQL Identifiers vs SQL Values
* **Review Finding**: The plan previously used colon placeholders (`:target_db`, `:source_db`, `:active_db`, `:test_runner_role`) and described them collectively as identifiers to be passed through `quoteIdentifier`.
* **Resolution in v1.1.8**:
  1. Restructured the Section 4.4 callout to explicitly separate:
     - **SQL Identifiers (DDL Construction)**: Database names, schema names, and object identifiers in DDL (`CREATE DATABASE`, `DROP DATABASE`, `ALTER DATABASE`). These cannot be parameterized in the wire protocol. They must be validated against strict allowlists (regex: `^[a-zA-Z0-9_]+$`) and safely composed using client-side identifier quoting (`quoteIdentifier(name)` or `format('%I', ...)`).
     - **SQL Values (DML & Catalog Query Parameters)**: `datname` filter strings, role names in catalog functions (e.g., `has_database_privilege($1, $2, 'CONNECT')`), and state filters. These must strictly use the driver's native parameter-binding API (`$1, $2`). Ordinary scalar values must **never** be passed through `quoteIdentifier(...)` or string-interpolated.
  2. Clarified pseudocode placeholder notation: `$1 (target_db)` represents bound scalar parameters. Colons (`:target_db`) are pseudocode notation and not native PostgreSQL wire-protocol parameter syntax.
  3. Updated catalog queries throughout Steps 1, 3, 6, 8, and 12 to use explicit positional parameter bindings (`$1, $2`).

### Finding G1-05 — Recovery Decision Table Status Overclaim Closure
* **Review Finding**: The recovery decision table previously labeled failed or unverified database states as `Disabled (ALLOW_CONNECTIONS false)`, even when verification was incomplete or sessions remained.
* **Resolution in v1.1.8**:
  1. Updated the Recovery Decision Table (Section 4.4 Subsection 3) to enforce:
     - **Default Failure State**: Every failure, timeout, unclassified session, or interrupted operation defaults to **`UNKNOWN / UNVERIFIED`**.
     - **Criteria for `DISABLED / VERIFIED`**: A target database may be recorded as `DISABLED / VERIFIED` **ONLY** after both of the following conditions have been independently confirmed:
       1. `pg_database.datallowconn = false` confirmed via catalog query.
       2. Active session count from `pg_stat_activity` is confirmed to be exactly 0 (`lingering_connections === 0`).
  2. Updated all table rows to maintain strict terminology consistency: rows representing failed queries, unclassified sessions, lingering connections, or ambiguous outcomes are explicitly designated as `UNKNOWN / UNVERIFIED`.

### Finding G1-06 — Retained-Template Restoration Taxonomy & 5 Mandatory Conditions
* **Review Finding**: Recovery instructions for failures during `CREATE TEMPLATE` or `DROP` operations were underspecified and lacked distinction between database roles.
* **Resolution in v1.1.8**:
  1. In Section 4.4 Step 11 and the Recovery Decision Table, explicitly distinguished three entities:
     - **1. Original Source/Master Template Database (`stayhub_test_disposable_master`)**: Baseline master template.
     - **2. Destination Disposable Database (`stayhub_test_disposable_active`)**: Ephemeral test execution database.
     - **3. Retained Snapshot Template (`stayhub_test_disposable_snap_*`)**: Point-in-time snapshot template.
  2. Codified the **five mandatory conditions** required before the master template connection setting can be restored:
     - 1. The original setting was successfully captured in Step 1.
     - 2. The actual outcome of the operation is positively understood (not ambiguous).
     - 3. Zero isolation breaches occurred.
     - 4. Zero lingering sessions exist (`lingering_connections === 0`).
     - 5. All preflight and integrity checks pass.
  3. Enforced that the retained snapshot template `stayhub_test_disposable_snap_*` remains **permanently connection-disabled** (`ALLOW_CONNECTIONS false` is never restored under any circumstances).
  4. Enforced that if the outcome of a CREATE or DROP operation is ambiguous, the harness must preserve the fail-closed state, record `UNKNOWN / UNVERIFIED`, and escalate immediately.

### Finding G1-07 — Stale Canonical Version Label Update
* **Review Finding**: In Section 1.2, the canonical source row was labeled `CANONICAL (v1.1.6)` in the v1.1.7 plan.
* **Resolution in v1.1.8**:
  1. Updated Section 1.2 table row to:
     `| **Canonical Source** | docs/phase2b-validation-plan.md | Primary authoring location | **CANONICAL (v1.1.8)** |`
  2. Updated Header to Version `1.1.8 (Final G1 Safety & Catalog Verification Closure)`.
  3. Maintained historical v1.1.6 and v1.1.7 documents untouched.

---

## 3. Preserved Migration Checkpoint Catalog (CHK-MIG-01 through CHK-MIG-44)

All 44 migration checkpoints remain fully documented, preserved, and in exact source-order sequence in Section 5.1:

| Source Seq | Checkpoint ID | Migration Filename | Replay Classification | Gate |
| :---: | :---: | :--- | :--- | :---: |
| 1 | **CHK-MIG-01** | `20260925000001_create_identity_and_tenancy.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 2 | **CHK-MIG-02** | `20260925000002_create_rls_helpers.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 3 | **CHK-MIG-03** | `20260925000003_create_rls_policies.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 4 | **CHK-MIG-04** | `20260925000004_create_onboarding_rpc.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 5 | **CHK-MIG-05** | `20260925000005_create_room_management.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 6 | **CHK-MIG-06** | `20260925000006_create_room_rls.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 7 | **CHK-MIG-07** | `20260925000007_create_reservations_schema.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 8 | **CHK-MIG-08** | `20260925000008_create_reservations_rls.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 9 | **CHK-MIG-09** | `20260925000009_create_stays_schema.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 10 | **CHK-MIG-10** | `20260925000010_create_stays_rls_and_rpc.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 11 | **CHK-MIG-11** | `20260925000011_extend_guests_crm.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 12 | **CHK-MIG-12** | `20260925000012_create_housekeeping_management.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 13 | **CHK-MIG-13** | `20260925000013_create_maintenance_management.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 14 | **CHK-MIG-14** | `20260925000014_create_restaurant_pos_management.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 15 | **CHK-MIG-15** | `20260925000015_create_kitchen_display_system.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 16 | **CHK-MIG-16** | `20260925000016_create_guest_qr_portal.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 17 | **CHK-MIG-17** | `20260925000017_create_billing_and_payments.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 18 | **CHK-MIG-18** | `20260925000018_create_reports_analytics.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 19 | **CHK-MIG-19** | `20260925000019_create_night_audit.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 20 | **CHK-MIG-20** | `20260925000020_create_channel_manager.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 21 | **CHK-MIG-21** | `20260925000021_create_notifications_system.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 22 | **CHK-MIG-22** | `20260925000022_create_audit_logging.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 23 | **CHK-MIG-23** | `20260925000023_performance_indexes.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 24 | **CHK-MIG-24** | `20260925000024_security_hardening.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 25 | **CHK-MIG-25** | `20260925000025_enable_realtime.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 26 | **CHK-MIG-26** | `20260925000026_create_storage_buckets.sql` | PRESERVED (HISTORICAL BASELINE) | G3 |
| 27 | **CHK-MIG-27** | `20260926000001_fix_auth_rls.sql` | RENAMED REPLAY STEP 27 (`20260925000027_...`) | G3 |
| 28 | **CHK-MIG-28** | `20260926000002_fix_room_management_rls.sql` | STEP 28 | G3 |
| 29 | **CHK-MIG-29** | `20260926000003_fix_channel_manager_rls.sql` | STEP 29 | G3 |
| 30 | **CHK-MIG-30** | `20260926000004_fix_onboarding_flow.sql` | STEP 30 | G3 |
| 31 | **CHK-MIG-31** | `20260927000001_fix_all_rls_recursive_calls.sql` | STEP 31 | G3 |
| 32 | **CHK-MIG-32** | `20260928000001_fix_function_search_paths.sql` | STEP 32 | G3 |
| 33 | **CHK-MIG-33** | `20260928000002_fix_rls_and_security.sql` | STEP 33 | G3 |
| 34 | **CHK-MIG-34** | `20260928000003_fix_remaining_security_warnings.sql` | STEP 34 | G3 |
| 35 | **CHK-MIG-35** | `20260928000004_fix_policy_performance_and_security.sql` | STEP 35 | G3 |
| 36 | **CHK-MIG-36** | `20260928000005_fix_user_creation_trigger.sql` | STEP 36 | G3 |
| 37 | **CHK-MIG-37** | `20260928000006_fix_platform_admin_policies.sql` | STEP 37 (DUAL SOURCE COLLISION PRESERVED) | G3 |
| 38 | **CHK-MIG-38** | `20260928000007_create_missing_guest_portal_functions.sql` | STEP 38 | G3 |
| 39 | **CHK-MIG-39** | `20260928000008_fix_room_rate_calculation.sql` | STEP 39 | G3 |
| 40 | **CHK-MIG-40** | `20260928000009_create_property_context_cache.sql` | STEP 40 | G3 |
| 41 | **CHK-MIG-41** | `20260928000010_fix_reservation_stay_integration.sql` | STEP 41 | G3 |
| 42 | **CHK-MIG-42** | `20260928000011_fix_pos_order_billing_integration.sql` | STEP 42 | G3 |
| 43 | **CHK-MIG-43** | `20260928000012_add_comprehensive_validation_logic.sql` | STEP 43 | G3 |
| 44 | **CHK-MIG-44** | `20260928000013_fix_test_payroll_column_collision.sql` | STEP 44 | G3 |

*Key Preserved Integrity Invariants*:
1. **CHK-MIG-27 Rename & Replay Sequencing**: Fully documented in Section 5.1 and Section 5.2. Replay step 27 uses renamed filename `20260925000027_fix_auth_rls.sql` to execute in correct logical sequence before Step 28. Requires formal architectural review before Gate G3.
2. **CHK-MIG-37 Dual Collision Documentation**: Preserved in Section 5.1 and Section 5.4. Source collisions between `20260928000006_fix_platform_admin_policies.sql` and `20260928000006_fix_storage_and_billing.sql` remain documented without silent resolution.
3. **Architecture Review Requirement Before Gate G3**: Explicitly retained. Gate G1 acceptance does NOT authorize migration replay.

---

## 4. Preserved Unresolved Issues Inventory (UNRES-01 through UNRES-07)

All seven unresolved issues from Phase 2A remain active, documented, and preserved without silent resolution:

| Issue ID | Domain | Summary & Invariant Status | Assigned Governance Gate |
| :---: | :--- | :--- | :---: |
| **UNRES-01** | Architecture / Replay Engine | Dual-file timestamp collision on `20260928000006_...` (`CHK-MIG-37`). Replay engine selects platform admin policy file; storage/billing file excluded. | Architecture review required before Gate G3. |
| **UNRES-02** | Architecture / Replay Engine | Chronological timestamp inversion on `20260926000001_...` (`CHK-MIG-27`). Renamed in replay to maintain sequential integrity. | Architecture review required before Gate G3. |
| **UNRES-03** | Database / Migration Safety | Incomplete down-migration script coverage across source migrations. Forward-only disposable rebuild strategy enforced. | Disposable container rebuild model in G2/G3. |
| **UNRES-04** | Security / Storage Schema | Migration 26 storage bucket creation relies on Supabase-managed storage schema. Blocked on G3 local Supabase storage verification. | Blocked on G3 verification. |
| **UNRES-05** | Database / Catalog Schema | Dynamic RLS function `get_auth_user_property_id()` references unindexed `property_id` in audit logging. Blocked on G3 schema inspection. | Blocked on G3 schema inspection. |
| **UNRES-06** | Database / Function Catalog | Distinct PostgreSQL routine-signature count in `pg_proc` (141 unique function names established; overloaded signature count unresolved). | Blocked on G3 read-only catalog query. |
| **UNRES-07** | Integration / Realtime | Local realtime event delivery and WebSocket broadcast verification. Blocked on G4 active container runtime services. | Blocked on G4 local automated test suite. |

---

## 5. Security, Role, and Financial Governance Assertions

1. **Manager-Only Refund Authority Strictly Preserved**:
   - `FRONT_DESK` staff remain **strictly prohibited** from approving, initiating, or executing refunds under all circumstances.
   - Refund execution authority remains restricted exclusively to `PROPERTY_MANAGER` (and `FINANCIAL_CONTROLLER` where configured).
   - `POD-06` remains **`DEFERRED / UNRESOLVED`**.
2. **Platform Admin Boundary**:
   - `PLATFORM_ADMIN` is an infrastructure/system role and is **never** reinterpreted as a property manager.
3. **Gate Governance State**:
   - **Gate G0:** **`PASSED`** (Accepted Phase 2A source closure baseline).
   - **Gate G1:** **`SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED`**.
   - **Gate G2:** **`STRICTLY LOCKED; NO PROVISIONING AUTHORIZED`**.
   - **Gates G3–G6:** **`UNAUTHORIZED / BLOCKED`**.
   - **Non-Transitivity Invariant**: Approval of Gate G1, when granted upon independent evaluation, does **not** authorize Gate G2 provisioning or any subsequent gate. Disposable database provisioning requires separate, explicit instruction.
4. **Execution Boundary Attestation**:
   - Zero database connections, zero SQL queries, zero migration runs, zero automated test runs, zero builds, zero package installations, zero servers, and zero deployments were executed.

---

**Report 60 Status: DRAFT COMPLETE & SUBMITTED FOR REVIEW.**
