# STAYHUB PMS — PHASE 2B VALIDATION PLAN
## REPORT 58: G1 INDEPENDENT REVIEW CORRECTION & INVARIANT CLOSURE (v1.1.7)

**Document Reference:** `REPORT 58`  
**Associated Validation Plan:** [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) (Version 1.1.7)  
**Associated Checksum Register:** [`project-audit/phase2b-v1.1.7-checksum-register.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-checksum-register.md)  
**Associated Checksum Attestation:** [`project-audit/phase2b-v1.1.7-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-checksum-attestation.md)  
**Date of Audit:** 2026-11-27T10:15:00+05:30  
**Audit Scope:** Resolution of Independent Review Findings for Gate G1 (Validation Planning & Static Preparation)  
**Status:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED**  
**Gate G2 Provisioning Status:** **STRICTLY LOCKED / GATED**  

---

## 1. Executive Summary & Review Scope

Following the submission of the Phase 2B Validation Plan v1.1.6 and Report 57, an independent review identified two material technical findings requiring corrective static documentation and architectural closure:

1. **Finding 1 (Mandatory — Independent Allowlist Enforcement in Termination SQL)**:
   - *Review Finding*: In Section 4.4, Step 6, the `pg_terminate_backend` query selected all sessions on the target database without inline predicate enforcement of the documented allowlist (`WHERE datname = :target_db AND pid <> pg_backend_pid()`), relying solely on the prior Step 4 classification.
   - *Corrective Resolution*: Step 6 termination SQL was upgraded to independently and explicitly revalidate all documented allowlist criteria (`datname`, `pid <> self`, `usename = 'stayhub_test_runner'`, loopback IP / local Unix socket, and `application_name = 'stayhub_test_harness'`). The prior classification step remains strictly mandatory; missing or ambiguous metadata continues to trigger `RECOVERY_ISOLATION_BREACH_ABORT`. This dual-layer defense-in-depth model ensures that no session violating any allowlist condition can ever be terminated. The identical predicate revalidation query is enforced across pre-operation isolation, post-operation session shutdown, and indeterminate activation recovery.

2. **Finding 2 (Clarification — Narrowing Database CREATE Privilege Justification)**:
   - *Review Finding*: Section 4.4 broadly stated that the test runner's database-level `CREATE` privilege permitted extension creation, which could be misconstrued as authorizing the installation of arbitrary or elevated extensions.
   - *Corrective Resolution*: The justification for database-level `CREATE` was explicitly narrowed to trusted extensions that PostgreSQL permits a non-superuser to install (e.g., trusted extensions listed in `pg_available_extensions`). Any extension requiring superuser or elevated privileges remains strictly outside the test runner's authority and requires a separately approved administrative procedure executed exclusively by `stayhub_maintenance_admin`. Superuser, `CREATEDB`, `CREATEROLE`, and `BYPASSRLS` privileges remain strictly prohibited for `stayhub_test_runner`.

---

## 2. Detailed Technical Analysis of Findings & Corrective Resolutions

### 2.1 Finding 1: Independent Session Allowlist Enforcement in Termination SQL

#### Defect Analysis
In version 1.1.6, the sequence of pre-operation connection isolation was structured as:
1. Capture `datallowconn`.
2. Disable new connections (`ALTER DATABASE ... ALLOW_CONNECTIONS false`).
3. Query active sessions (`pg_stat_activity`).
4. Classify sessions against the narrow allowlist.
5. Abort if any unknown session exists (`RECOVERY_ISOLATION_BREACH_ABORT`).
6. Terminate sessions using an open query:
   ```sql
   SELECT pid, pg_terminate_backend(pid) AS terminated
   FROM pg_stat_activity
   WHERE datname = :target_db AND pid <> pg_backend_pid();
   ```

While Step 4 prevented execution if an unauthorized session was identified during the initial query, Step 6 did not re-verify the allowlist within the termination command itself. This left a potential architectural gap: if an unauthorized backend attached between Step 3 and Step 6, or if metadata classification encountered an indeterminate state, the open query could theoretically issue a termination signal to an unverified session.

#### Dual-Layer Defense Architecture
In version 1.1.7, Section 4.4 establishes a mandatory dual-layer defense model:
- **Layer 1 (Pre-Termination Inspection & Mandatory Classification)**: Steps 3, 4, and 5 remain strictly mandatory. The harness queries `pg_stat_activity` and inspects all session attributes. If any session has missing, ambiguous, or non-allowlisted metadata, the harness immediately logs to `isolation-breach.log`, triggers `RECOVERY_ISOLATION_BREACH_ABORT`, halts execution, and leaves the database connection-disabled. Step 6 is **never reached** if Layer 1 fails.
- **Layer 2 (Independent SQL-Level Revalidation)**: In Step 6, the termination query itself embeds the complete, rigorous allowlist predicates directly in its `WHERE` clause:
  ```sql
  SELECT pid, pg_terminate_backend(pid) AS terminated
  FROM pg_stat_activity
  WHERE datname = :target_db
    AND pid <> pg_backend_pid()
    AND usename = 'stayhub_test_runner'
    AND (client_addr IN ('127.0.0.1'::inet, '::1'::inet) OR client_addr IS NULL)
    AND application_name = 'stayhub_test_harness';
  ```

#### Universal Enforcement Across All Termination Contexts
This exact independently enforced query pattern is uniformly applied across all lifecycle termination procedures in the validation plan:
1. **Pre-Operation Isolation (Step 6)**: During disposable database recreation and template snapshot creation.
2. **Post-Operation Session Shutdown (Step 8.6)**: Immediately following authorized Gate G3 (migration replay) or Gate G4 (automated test) execution.
3. **Indeterminate Activation Recovery (Step 9.5)**: When recovering from timed-out or unconfirmed activation attempts.

---

### 2.2 Finding 2: Narrowed Database CREATE Privilege Justification

#### PostgreSQL Extension Security Mechanics
Under the PostgreSQL security model (PostgreSQL 13+), database-level `CREATE` privilege authorizes a user to create objects (such as schemas and tables) within the database. For extensions:
- **Trusted Extensions**: A non-superuser possessing `CREATE` privilege on the database may install an extension *only* if the extension is explicitly marked as `trusted = true` in its control file (`pg_available_extensions`).
- **Untrusted / Elevated Extensions**: Any extension containing C-language shared libraries, untrusted procedural languages, or administrative hooks requires superuser privileges to install.

#### Clarification & Restriction in v1.1.7
Section 4.4 Step 10 Subsection 4 was refined to eliminate ambiguity:
1. **Scope of `CREATE`**: Justified solely for creating test schemas, temporary migration objects, and *trusted* extensions that PostgreSQL permits non-superusers to install.
2. **Exclusion of Elevated Extensions**: Any extension requiring superuser privileges remains strictly outside the test runner's authority. If required, elevated extensions must be provisioned during an independent administrative setup step executed by `stayhub_maintenance_admin`.
3. **Prohibition on Role Elevation**: Under no circumstances are superuser, `CREATEDB`, `CREATEROLE`, or `BYPASSRLS` privileges granted to `stayhub_test_runner`.

---

### 2.3 Updated Authoritative Recovery Decision Table (21 Scenarios)

The authoritative recovery decision table in Section 4.4 reflects the independent allowlist enforcement in termination SQL and physical catalog verification rules:

| Lifecycle Phase / Failure Event | Immediate Action | Database Connection State | Diagnostic Logging Action | Escalation Status |
| :--- | :--- | :--- | :--- | :--- |
| **Failure to read original `datallowconn`** | Halt operation immediately. Do not alter database. | Unmodified (original state preserved) | Log error to `db-recovery.log` | Escalate for maintenance connection review. |
| **Failure to apply `ALLOW_CONNECTIONS false` on pre-operation isolation** | Halt lifecycle immediately. Do not proceed with destructive operations, session inspection, or claim isolation. Query `pg_database.datallowconn` through dedicated maintenance connection; if needed, attempt separate top-level fail-closed `ALTER DATABASE` statement and verify result. If disabled state cannot be positively established, stop and escalate. Never describe an unverified database as safely isolated. | **UNVERIFIED / UNKNOWN** (Never claim isolated) | Log DDL failure, catalog query result, and unverified connection state to `db-recovery.log` | Escalate for maintenance connection and privilege review; halt lifecycle. |
| **Failure to query or classify sessions** | Abort operation immediately. Fail closed. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log query exception to `isolation-breach.log` | Escalate; database remains connection-disabled. |
| **Detection of unauthorized / unknown session** | Do NOT terminate session. Halt clone/drop immediately. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log allowlisted session metadata (no query text) to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate for forensic investigation. |
| **`pg_terminate_backend` returns `false` or un-terminated session exists** | Abort destructive operation immediately. Fail closed. The termination query independently revalidates all allowlist predicates (target db, not own PID, usename = 'stayhub_test_runner', client_addr loopback/null, application_name = 'stayhub_test_harness'). If any session fails predicate check or returns false, abort. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log failed PID, backend state, and predicate mismatch to `isolation-breach.log` | Treat as isolation failure; escalate immediately. |
| **Polling timeout (`lingering_connections > 0` after 5s)** | Abort destructive operation immediately. Fail closed. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log lingering count and session metadata to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate immediately. |
| **Failure during `CREATE TEMPLATE` or `DROP` (post-isolation)** | Abort cluster operation. Isolation was verified. | **Restored**: Re-enable original `datallowconn` on retained template | Log DDL failure and policy restoration status to `db-recovery.log` | Escalate for disk / catalog lock triage. |
| **Missing `ALLOW_CONNECTIONS false` on active creation** | Abort lifecycle immediately. Issue immediate top-level `ALTER DATABASE active WITH ALLOW_CONNECTIONS false` over maintenance connection and verify via `datallowconn`. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate. |
| **Incorrect or missing database owner (`owner_name !== 'stayhub_maintenance_admin'`)** | Abort activation immediately. Fail closed. Leave connection-disabled. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log unexpected owner identity to `isolation-breach.log` | Trigger security escalation; do not activate. |
| **PUBLIC CONNECT not revoked** | Abort activation immediately. Issue immediate top-level `REVOKE CONNECT ON DATABASE FROM PUBLIC`. Fail closed. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log unrevoked PUBLIC grant to `isolation-breach.log` | Escalate for permission review; do not activate. |
| **PUBLIC TEMPORARY not revoked** | Abort activation immediately. Issue immediate top-level `REVOKE TEMPORARY ON DATABASE FROM PUBLIC`. Fail closed. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log unrevoked PUBLIC grant to `isolation-breach.log` | Escalate for permission review; do not activate. |
| **Unexpected effective database CONNECT grants** | Abort activation immediately. Fail closed. Do not proceed with gate operations. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log unauthorized role grant vector to `isolation-breach.log` | Trigger security escalation; leave disabled. |
| **Failed or partial privilege grant (`GRANT CONNECT, CREATE, TEMPORARY`)** | Abort operation immediately. Do not activate database. Fail closed. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log grant error and granted status to `db-recovery.log` | Escalate for privilege review; leave disabled. |
| **Individual privilege check failure (`can_connect`, `can_create`, or `can_create_temporary` == false)** | Abort activation immediately. Fail closed. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log missing privilege vector to `db-recovery.log` | Escalate for harness role grant review; leave disabled. |
| **Readiness check reveals `datallowconn == true` before activation** | Abort activation immediately. Treat as isolation breach. Fail closed. Force `ALTER DATABASE active WITH ALLOW_CONNECTIONS false` and verify. | **Disabled**: Set `ALLOW_CONNECTIONS false` immediately | Log unexpected open connection policy to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate. |
| **Gate G3 migration replay activation failure** | Abort G3 execution. Verify `datallowconn` via maintenance connection. If true, force disabled. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log activation failure to `db-recovery.log` | Escalate for migration review; no tests permitted. |
| **Gate G4 automated test activation failure** | Abort G4 execution. Verify `datallowconn` via maintenance connection. If true, force disabled. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log activation failure to `db-recovery.log` | Escalate for test harness review. |
| **Indeterminate activation result (ambiguous, timed-out, or unconfirmed `ALTER DATABASE`)** | Abort immediately. Query `pg_database.datallowconn` directly. If true, force `ALLOW_CONNECTIONS false`. Inspect and classify sessions via `pg_stat_activity`. Terminate only authorized test sessions using independently enforced allowlist query. If any unknown session exists or disabled state cannot be confirmed, escalate. | **Disabled (`ALLOW_CONNECTIONS false`)** (verified) | Log to `isolation-breach.log` | Escalate immediately for forensic inspection; do not proceed. |
| **Existing sessions remaining after post-operation connection disabling** | Halt subsequent operations. Inspect and classify sessions via `pg_stat_activity`. Terminate authorized sessions using independently enforced allowlist query. Poll up to 5s. If sessions persist, retain disabled state and escalate. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log remaining sessions to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate. |
| **Failure to restore connection-disabled state post-operation (post-G3 or post-G4)** | Abort subsequent operations. Maintenance client attempts emergency `ALTER DATABASE ... WITH ALLOW_CONNECTIONS false` and verifies. If verification fails, halt harness. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log failure to `db-recovery.log` | Escalate for immediate administrator triage. |
| **Successful gate completion and lifecycle teardown** | Execute post-operation session shutdown with independently enforced termination query, confirm zero sessions, verify `datallowconn = false`, and proceed to next authorized gate checkpoint upon separate explicit instruction. | **Disabled (`ALLOW_CONNECTIONS false`)** until next authorized gate activation | Log metrics to `db-recovery.log` | Normal execution flow; no escalation required. |

---

## 3. Preservation of Historical Baselines & Audit Trail

In strict adherence to evidence preservation rules, previous deliverables are not overwritten or discarded. The audit trail is fully preserved across canonical and mirror storage:

| Version | Canonical Validation Plan | Correction Report | Detached Checksum Register | Detached Checksum Attestation | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **v1.1.5** | [`docs/phase2b-validation-plan-v1.1.5.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.5.md) | [`project-audit/phase2b-v1.1.5-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-g1-correction-report.md) (Report 56) | [`project-audit/phase2b-v1.1.5-checksum-register.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-checksum-register.md) | [`project-audit/phase2b-v1.1.5-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-checksum-attestation.md) | **HISTORICAL BASELINE (PRESERVED)** |
| **v1.1.6** | [`docs/phase2b-validation-plan-v1.1.6.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.6.md) | [`project-audit/phase2b-v1.1.6-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-g1-correction-report.md) (Report 57) | [`project-audit/phase2b-v1.1.6-checksum-register.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-checksum-register.md) | [`project-audit/phase2b-v1.1.6-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-checksum-attestation.md) | **HISTORICAL BASELINE (PRESERVED)** |
| **v1.1.7** | [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) | [`project-audit/phase2b-v1.1.7-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-g1-correction-report.md) (Report 58) | [`project-audit/phase2b-v1.1.7-checksum-register.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-checksum-register.md) | [`project-audit/phase2b-v1.1.7-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-checksum-attestation.md) | **CURRENT SUBMITTED PLAN** |

---

## 4. Unresolved Items Registry Status (`UNRES-01` through `UNRES-07`)

All seven unresolved governance items are fully retained without permission expansion:

| Item ID | Domain | Description | Current State | Required Resolution Action |
| :---: | :--- | :--- | :---: | :--- |
| **UNRES-01** | Financial / RBAC | **POD-06: Platform Administrator Operational Refund Authority**: Scope of Platform Administrator operational folio refund authority remains unresolved and requires explicit product/security clarification. Property Manager / approved manager-only role has approved refund authority and `FRONT_DESK` is strictly prohibited. Operational refund capability of platform-level administrator has not been established in approved product requirements. Equivalence is not established and no role expansion is authorized. | **REQUIRES PRODUCT / SECURITY CLARIFICATION** | Formal Product & Security Decision Record required before extending or presuming operational refund authority. |
| **UNRES-02** | Environment | **Gate G2 Local Disposable Database Provisioning Authorization**: Local disposable database creation (`stayhub_test_disposable_*`). | **STRICTLY LOCKED / GATED** | Requires separate, explicit user instruction and approval to unlock Gate G2. |
| **UNRES-03** | Migrations | **Historical 43 Migrations Baseline Certification**: Source migrations verified locally against Phase 2A manifest; external certification against remote git origin remains pending. | **REQUIRES EXTERNAL BASELINE** | Remote repository comparison recommended prior to production release. |
| **UNRES-04** | Migrations | **Replay Execution Ordering Discrepancy for CHK-MIG-27**: Replay filename `20260927000006_seamless_demo_guest_qr_access.sql` causes CHK-MIG-27 to execute at Replay Step 31 (following CHK-MIG-28 through CHK-MIG-31), shifting execution from source checkpoint order. Static dependency analysis confirms no relational violations, but static review does NOT prove runtime replay success. | **REQUIRES ARCHITECTURAL REVIEW BEFORE G3** | Formal architectural review before unlocking Gate G3 migration replay execution. |
| **UNRES-05** | Environment | **Runtime & Package Version Pinning**: Repository lacks an `.nvmrc` file, an explicit `engines.node` definition, an `engines.npm` definition, and a committed `supabase/config.toml`. Targets (`Node.js >= 20.17.0`, `npm >= 10.8.2`, PostgreSQL 15/16) are proposed targets. | **REQUIRES SOURCE REVIEW / MAINTAINER CONFIRMATION** | Maintainer confirmation prior to Gate G2 provisioning / Gate G4 execution. |
| **UNRES-06** | Database | **Distinct PostgreSQL Routine-Signature Count (`pg_proc`)**: Repository catalog establishes 141 active unique function names, but does not provide an exhaustive count of parameter-overloaded signatures in `pg_proc`. Blocked on separately authorized G3 read-only catalog verification. Does not authorize Gate G3. | **BLOCKED ON G3 READ-ONLY CATALOG VERIFICATION** | Empirical read-only verification against `pg_proc` during Gate G3 execution. Does not authorize Gate G3. |
| **UNRES-07** | Runtime / Integration | **Local Realtime Event System & WebSocket Delivery Verification**: Supabase Realtime broadcast channels and WebSocket deliveries in a local disposable environment cannot be statically verified without active local Supabase runtime services. Assigned to Gate G4 (Local Automated Test Execution in disposable environment). Does not authorize Gate G2 provisioning or execution, and remains distinct from separately authorized Gate G5 hosted/staging activity. | **BLOCKED ON G4 LOCAL AUTOMATED TEST SUITE** | Local automated integration testing during Gate G4. Does not authorize Gate G2 or G5. |

---

## 5. Checksum Architecture & Detached Attestation Model

### 5.1 Self-Hash Exclusion Invariant
The detached checksum register (`project-audit/phase2b-v1.1.7-checksum-register.md`) strictly excludes its own hash from its tabular inventory to eliminate circular hash mutations.

### 5.2 Separate Detached Attestation
The separate detached attestation file (`project-audit/phase2b-v1.1.7-checksum-attestation.md`) certifies the exact physical byte count and SHA-256 digest of the register:
- **Attestation Scope Wording**: `**Attestation Scope:** Author-Computed Detached Checksum Declaration — Pending Independent Verification.`
- Explicitly distinguishes author-computed hashes from independent verification.

---

## 6. Execution Boundary Attestation & Final Governance State

### Execution Boundary Attestation
All actions performed during this correction pass were strictly limited to static file authoring and cryptographic SHA-256 verification:
- Zero database connections, container provisioning, or resets.
- Zero SQL statements executed against any database cluster.
- Zero migration replays or dry-runs.
- Zero automated test runs (`vitest`).
- Zero application builds (`next build`).
- Zero package dependency modifications.
- Zero hosted, staging, or production access.
- Zero Phase 2A modifications: `stayhub-phase2a-source-closure.zip` (429,619 bytes), `phase2a-source-closure-manifest.md` (18,205 bytes), and `53-phase2a-final-source-closure.md` (25,989 bytes) remain untouched.

### Final Governance Status
- **Gate G0 (Phase 2A Static Evidence Closure):** **`PASSED`**
- **Gate G1 (Phase 2B Planning & Static Preparation):** **`SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED`**
- **Gate G2 (Disposable Local Database Provisioning):** **`STRICTLY LOCKED; NO PROVISIONING AUTHORIZED`** (Requires explicit user instruction; non-transitive gate).
- **Gates G3–G6:** **`UNAUTHORIZED / BLOCKED`**
