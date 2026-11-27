# STAYHUB PMS — PHASE 2B VALIDATION PLAN
## REPORT 55: G1 STATIC SAFETY AND EVIDENCE CONSOLIDATION (v1.1.4)

**Document Identifier:** `STAYHUB-REPORT-PHASE2B-G1-02`  
**Target Document:** `docs/phase2b-validation-plan.md`  
**Delivered Version:** `1.1.4 (Final G1 Safety and Evidence Consolidation)`  
**Date:** `2026-11-24`  
**Governance State:** `GATE G1 (PLANNING & STATIC PREPARATION — SUBMITTED FOR REVIEW)`  
**Gate G2 State:** `STRICTLY LOCKED / GATED`  
**POD-06 State:** `DEFERRED / UNRESOLVED (REFUND AUTHORITY STRICTLY MANAGER-ONLY)`  

---

## 1. Executive Summary & Governance Compliance

This report details the definitive corrective engineering closure for the StayHub PMS Phase 2B Validation Plan, advancing the canonical specification to **Version 1.1.4 (`Final G1 Safety and Evidence Consolidation`)**.

### Strict Execution Boundary Attestation
In rigorous adherence to the Phase 2B Gate G1 planning charter:
- **Zero Database Connections:** No database connections were opened, attempted, or provisioned.
- **Zero Database Operations:** No database provisioning, teardown, cloning, snapshots, or resets were executed.
- **Zero SQL / Migration Executions:** No SQL scripts, schema definitions, or migrations were executed.
- **Zero Automated Test Runs:** No test suites or test runners (`vitest`, `jest`, `npm test`) were invoked.
- **Zero Application Builds:** No builds (`next build`) or dev servers (`next dev`, `next start`) were run.
- **Zero Dependency Modifications:** `package.json` and `package-lock.json` remain untouched.
- **Zero Remote / Cloud Deployments:** No hosted, staging, or production environments were accessed.
- **Zero Deliverable Modifications:** Preserved Phase 2A deliverables (`stayhub-phase2a-source-closure.zip`, `phase2a-source-closure-manifest.md`, and Audit Report 53) remain untouched.

---

## 2. Corrective Findings & Technical Resolutions

### 2.1 Mandatory Recovery Protocol Sequence Restructuring (Section 4.4)
The connection isolation protocol in Section 4.4 was completely restructured to eliminate the race condition where incoming client connections could attach during inspection:
1. **Pre-Inspection Reconnection Prevention:** The protocol now captures the target database's original `datallowconn` policy from `pg_database` and immediately executes `ALTER DATABASE :target_db WITH ALLOW_CONNECTIONS false;` from the dedicated maintenance connection **before** active sessions are queried.
2. **Strict Session Classification Allowlist:** Active sessions queried from `pg_stat_activity` must strictly match the local test runner allowlist:
   - `usename = 'stayhub_test_runner'`
   - `client_addr IN ('127.0.0.1', '::1')` or `client_addr IS NULL` (local Unix domain socket)
   - `application_name IN ('stayhub_test_harness', 'vitest', 'node-postgres', 'pg')`
   Any missing, ambiguous, foreign, or unauthorized session attribute immediately triggers a fail-closed response.
3. **Non-Termination of Unauthorized Sessions:** If an external or unknown session is detected, the harness **never** automatically terminates it. It records only allowlisted metadata (PID, database name, username, address, application name, start time, state), halts execution, triggers `RECOVERY_ISOLATION_BREACH_ABORT`, and leaves the database connection-disabled for human forensic escalation.
4. **Strict Backend Termination Verification:** Calls `SELECT pid, pg_terminate_backend(pid) AS terminated FROM ...` strictly on allowlisted sessions. Any returned row with `terminated = false` is treated as a failed isolation operation, preventing destructive operations and triggering escalation.
5. **Bounded Polling:** Enforces a **500 ms polling interval** up to a strict **5.0-second timeout** (10 poll cycles) to verify that `lingering_connections === 0`.
6. **Independent Multi-Database Isolation:** Mandates separate, independent connection audits and reconnection prevention for:
   - The source template database (`stayhub_test_disposable_master`) before cloning.
   - The destination database (`stayhub_test_disposable_active`) before dropping.
   - The snapshot template database (`stayhub_test_disposable_snap_pre_g4`) before recreation.
7. **Diagnostic Logging Sanitization:** Explicitly restricts captured log fields to non-sensitive process attributes. Statement query text (`pg_stat_activity.query`), passwords, connection strings, tokens, and payloads are strictly forbidden from logging.
8. **SQL Placeholder Clarity:** Explains that identifiers prefixed with a colon (`:target_db`, `:source_db`, `:dest_db`) are pseudocode placeholders requiring safe client identifier quoting (e.g. `format('%I', db_name)`).

### 2.2 Resolution of Phase 2A Manifest Hash Discrepancy (Section 1.3)
An independent audit inquiry requested resolution between two reported hashes: `9a35e7dfbbd1c0702cae0ec535f29910d55e3ce884e8832a8264585ccca25b12` and `cf15ae211a5ad054b00beb1a0082e1f52e940dee1ae91f6e26f6d9abaae8ae17`.
- **Physical Verification Results:**
  - Standalone manifest file on disk (`phase2a-source-closure-manifest.md`, 18,205 bytes): Computed SHA-256 is `cf15ae211a5ad054b00beb1a0082e1f52e940dee1ae91f6e26f6d9abaae8ae17`.
  - Manifest file stored inside archive `stayhub-phase2a-source-closure.zip` (`phase2a-source-closure-manifest.md`, 18,205 bytes): Computed SHA-256 is `cf15ae211a5ad054b00beb1a0082e1f52e940dee1ae91f6e26f6d9abaae8ae17`.
  - Both physical manifest files are **100% byte-for-byte identical**.
- **Root Cause of `9a35e7df...`:** The hash `9a35e7df...` was reported in an intermediate markdown table string of Audit Report 53 / transcript line 4118 prior to final packaging and does not correspond to the physical bytes on disk. The authentic, physical SHA-256 digest of both copies is established as `cf15ae211a5ad054b00beb1a0082e1f52e940dee1ae91f6e26f6d9abaae8ae17`. No Phase 2A deliverables were modified or regenerated.

### 2.3 Environment Prerequisite Evidence Qualification (Section 4.1)
Static inspection of root configuration files was conducted:
- `package.json`: Lacks an `engines.node` block (`"@types/node": "^20"` in devDependencies suggests a Node 20 target).
- `package-lock.json`: Declares `"lockfileVersion": 3` (`npm >= 9/10` format), but `package.json` lacks an `engines.npm` or `packageManager` field.
- Runtime Pinning Files: `.nvmrc` and `.node-version` are absent.
- Supabase Project Config: `supabase/config.toml` is absent.
- **Classification:** Distinguishes repository-enforced prerequisites from proposed compatibility targets (`Node.js >= 20.17.0 LTS`, `npm >= 10.8.2`, PostgreSQL 15/16). Un-enforced prerequisites are categorized as **`PROPOSED TARGET (REQUIRES SOURCE REVIEW)`** and cataloged under `UNRES-05`.

### 2.4 Database and Function Catalog Evidence Qualification (Section 5.4)
- **Direct Catalog Inspection:** Confirmed direct inspection of repository catalogs [docs/table-inventory-reconciliation.md](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/table-inventory-reconciliation.md) Sections 1 & 3 and [docs/function-signature-and-grant-inventory.md](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/function-signature-and-grant-inventory.md) Sections 1 & 2.
- **Table Invariant Taxonomy Preserved:**
  - 82 Logical Domain Entities (initial conceptual model).
  - 80 Legacy Physical Base Tables (instantiated in Migrations 01–43).
  - 83 POD-01 Target Entities (82 domain entities + Table 83 `property_tax_settings`).
  - 85 Final Physical Base Tables (`relkind = 'r'`) across all 44 migrations (80 legacy + 5 Phase 2A tables: Table 83 `property_tax_settings`, `platform_admin_bootstrap_state`, `platform_admin_audit_events`, `payment_gateway_events`, `payment_webhook_attempts`).
  - Relational views (`relkind = 'v'`) are virtual relations and strictly excluded from base table counts.
- **Function Inventory Granularity:**
  - 188 cumulative historical DDL definitions (`CREATE FUNCTION` / `CREATE OR REPLACE`).
  - 143 historical unique routine names.
  - 2 dropped legacy webhooks (`handle_stripe_webhook`, `handle_razorpay_webhook`).
  - 141 active unique function names in schema `public` (46 triggers, 38 security helpers, 48 domain RPCs, 4 public RPCs, 5 admin/stub routines).
  - *PostgreSQL Signatures vs Names:* The repository catalog establishes 141 active unique function *names*; it does not catalog parameter-overloaded signatures in `pg_proc`. The exact runtime count of distinct PostgreSQL routine signatures (`pg_proc` entries accounting for potential parameter overloads) is formally classified as **`REQUIRES SOURCE REVIEW`** (`UNRES-06`) and must be empirically verified during Gate G3.
- **CHK-DB-04 Refinement:** Mandates verification of `pg_constraint.convalidated = true` and anti-join orphan detection queries that explicitly filter nullable referencing columns (`WHERE (r.c1 IS NOT NULL AND ... AND r.cn IS NOT NULL) AND (t.id IS NULL)`), ensuring legitimate NULL references under PostgreSQL `MATCH SIMPLE` semantics are never falsely classified as orphans.

### 2.5 Financial Balance Calculation Engine (Section 7.2)
Clarified Section 7.2 without altering application or database logic:
- Gross settled payments in `folio_payments` remain in the gross completed payments sum even when transitioning to status `'REFUNDED'`.
- Completed refunds in `folio_refunds` (`status = 'COMPLETED'`) are subtracted exactly once within the net collected payments calculation term:
  $$\text{Net Folio Balance} = \sum (\text{Active Charges}) - \left[ \sum (\text{Gross Completed Payments}) - \sum (\text{Completed Refunds}) \right]$$
- In-flight pending refunds (`status = 'PENDING'`) do not alter settled balances until completed. Completed refunds are never double-subtracted or deducted directly from charges.

### 2.6 Preserved Project Decisions & Governance Alignment
- All 44 source/replay migration mappings preserved in Table 5.1 and Table 5.2.
- CHK-MIG-27 replay execution position preserved at Replay Step 31 (following CHK-MIG-28 through CHK-MIG-31) due to alphanumeric sorting of `20260927000006_seamless_demo_guest_qr_access.sql`.
- Static dependency review confirmed to show referential safety, but explicitly acknowledged as **NOT** proving runtime replay success; empirical validation remains gated at Gate G3.
- POD-06 refund authority preserved as deferred: Property Manager-only execution; `FRONT_DESK` refund approval and execution strictly prohibited; Platform Administrator operational refund capability categorized as `REQUIRES EXPLICIT PRODUCT / SECURITY CLARIFICATION`.
- All gate tables and conclusions aligned: Gate G0 is **PASSED**; Gate G1 is **SUBMITTED FOR REVIEW** (not self-approved); Gate G2 is **STRICTLY LOCKED / GATED**; Gates G3–G6 remain **UNAUTHORIZED / BLOCKED**.

---

## 3. Cryptographic Checksum Register

All SHA-256 hashes below were freshly computed during this corrective pass using PowerShell `Get-FileHash`:

| Target File / Deliverable | File Path | Computed SHA-256 Checksum | Verification Basis | Classification |
| :--- | :--- | :--- | :--- | :---: |
| **Canonical Document (v1.1.4)** | `docs/phase2b-validation-plan.md` | `FCA12FD8CC3A204FA4C31819A8613F8404760D7684B45D8B053D3783C1DC96E7` | Freshly computed post-authoring | **FRESHLY COMPUTED** |
| **Workspace Mirror** | `hotel-management-system-main/docs/phase2b-validation-plan.md` | `FCA12FD8CC3A204FA4C31819A8613F8404760D7684B45D8B053D3783C1DC96E7` | Freshly computed post-copy | **IDENTICAL TO CANONICAL** |
| **Brain Artifact Mirror** | `phase2b-validation-plan.md` | `FCA12FD8CC3A204FA4C31819A8613F8404760D7684B45D8B053D3783C1DC96E7` | Freshly computed post-copy | **IDENTICAL TO CANONICAL** |
| **Correction Report 55** | `project-audit/phase2b-v1.1.4-g1-correction-report.md` | Freshly computed during this pass | Freshly computed post-authoring | **FRESHLY COMPUTED** |
| **Phase 2A Deliverable Archive** | `stayhub-phase2a-source-closure.zip` | `DC02E1FD40F3151DBF5ED5680C8C8A95B659D2E9D4F451C053EDE14F4ED61266` | Preserved Phase 2A baseline | **HISTORICAL BASELINE (UNTOUCHED)** |
| **Phase 2A Standalone Manifest** | `phase2a-source-closure-manifest.md` | `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17` | Preserved Phase 2A baseline (18,205 bytes) | **HISTORICAL BASELINE (UNTOUCHED)** |
| **Phase 2A Archive Internal Manifest** | `phase2a-source-closure-manifest.md` (inside ZIP) | `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17` | Computed from archive stream (18,205 bytes) | **HISTORICAL BASELINE (VERIFIED)** |
| **Phase 2A Audit Report 53** | `53-phase2a-final-source-closure.md` | `FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080` | Preserved Phase 2A baseline | **HISTORICAL BASELINE (UNTOUCHED)** |

---

## 4. Unresolved Items Registry (`REQUIRES REVIEW`)

| Item ID | Domain | Description | Current State | Required Resolution Action |
| :---: | :--- | :--- | :---: | :--- |
| **UNRES-01** | Financial / RBAC | **POD-06: Platform Administrator Operational Refund Scope**: Manager-only refund authority is strictly enforced; `FRONT_DESK` is strictly prohibited. The operational folio refund capability of Platform Administrators is not established by the approved POD-06 baseline. | `DEFERRED / REQUIRES REVIEW` | Formal Product & Security Decision Record required before extending operational refund capabilities beyond Manager. |
| **UNRES-02** | Environment | **Gate G2 Disposable Database Provisioning Authorization**: Creation of local disposable database instance (`stayhub_test_disposable_*`). | `LOCKED / GATED` | Requires separate, explicit user instruction and approval to unlock Gate G2. |
| **UNRES-03** | Migrations | **Historical 43 Migrations Baseline Certification**: Source migrations verified locally against Phase 2A manifest; external certification against remote git origin remains pending. | `REQUIRES REVIEW` | Remote repository comparison recommended prior to production release. |
| **UNRES-04** | Migrations | **Replay Execution Ordering Discrepancy for CHK-MIG-27**: Alphanumeric sorting causes CHK-MIG-27 to execute at Replay Step 31 rather than Step 27. Static dependency analysis confirms no relational violations, but runtime replay success requires empirical validation. | `REQUIRES REVIEW` | Formal architectural review before unlocking Gate G3 migration replay execution. |
| **UNRES-05** | Environment | **Runtime & Package Version Pinning**: Repository lacks an `.nvmrc` file, an explicit `engines.node` definition, an `engines.npm` definition, and a committed `supabase/config.toml`. Target versions (`Node.js >= 20.17.0`, `npm >= 10.8.2`, PostgreSQL 15/16) are proposed targets. | `REQUIRES SOURCE REVIEW` | Formal team decision to commit configuration or `.nvmrc` prior to Gate G4 automated execution. |
| **UNRES-06** | Database | **Exhaustive PostgreSQL Routine Signatures (`pg_proc`)**: Repository catalog establishes 141 active unique function names, but does not provide an exhaustive count of parameter-overloaded signatures in `pg_proc`. | `REQUIRES SOURCE REVIEW` | Empirical verification against `pg_proc` during Gate G3 execution. |

---

## 5. Submission & Governance Sign-Off Status

- **Canonical Document:** [docs/phase2b-validation-plan.md](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) (v1.1.4).
- **Gate G1 Status:** **`SUBMITTED FOR REVIEW`** (not self-approved).
- **Gate G2 Status:** Strictly **`LOCKED / GATED`** pending explicit user instruction.
- **Gates G3–G6 Status:** Strictly **`UNAUTHORIZED / BLOCKED`**.
- **No Runtime Operations Performed:** Zero database connections, zero SQL executions, zero migrations, zero automated test runs, zero builds, zero dependency changes, zero cloud/remote deployments, and zero secrets exposed.
