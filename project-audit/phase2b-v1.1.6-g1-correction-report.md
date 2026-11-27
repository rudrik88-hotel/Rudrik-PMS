# STAYHUB PMS — PHASE 2B VALIDATION PLAN
## REPORT 57: G1 STATIC TOP-LEVEL DDL SAFETY CORRECTION (v1.1.6)

**Document Identifier:** `STAYHUB-REPORT-PHASE2B-57-REV01`  
**Target Canonical Document:** [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md)  
**Target Document Version:** `1.1.6 (Final G1 Safety and Top-Level DDL Consolidation)`  
**Date:** `2026-11-24`  
**Governance Phase:** `GATE G1 (PLANNING & STATIC PREPARATION — SUBMITTED FOR REVIEW)`  
**Historical Baselines Preserved:** [`docs/phase2b-validation-plan-v1.1.5.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.5.md) & [`project-audit/phase2b-v1.1.5-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-g1-correction-report.md) (Report 56)  
**Target Environment:** `DISPOSABLE LOCALHOST ENVIRONMENT ONLY (GATED)`  
**Execution Boundary Status:** `STATIC ANALYSIS & DOCUMENTATION CORRECTION ONLY — ZERO RUNTIME EXECUTION`  

---

> [!IMPORTANT]
> **GOVERNANCE & EXECUTION BOUNDARY ATTESTATION**:
> This document constitutes **Report 57**, the formal corrective audit report accompanying version **1.1.6** of the Phase 2B Validation Plan.
> This report addresses and resolves the static-review finding concerning administrative PostgreSQL DDL statement execution in Section 4.4.
> 
> In strict compliance with Gate G1 governance restrictions:
> - **NO** database connections were attempted, established, or provisioned.
> - **NO** local database provisioning, teardown, snapshots, or resets were executed.
> - **NO** SQL queries, DDL statements, or migration scripts were executed.
> - **NO** runtime tests, integration suites, or test runners (`vitest`, `npm test`) were invoked.
> - **NO** application builds (`next build`) or server processes (`next dev`, `next start`) were run.
> - **NO** dependencies were installed, updated, or modified (`package.json` and lockfiles untouched).
> - **NO** hosted, staging, or production environments were accessed or deployed to.
> - **NO** accepted Phase 2A deliverables were modified (`stayhub-phase2a-source-closure.zip`, `phase2a-source-closure-manifest.md`, and Audit Report 53 remain preserved baselines).
> - **NO** credentials, secrets, or sensitive production keys were exposed.
> 
> Entry into Gate G2 requires independent, explicit user authorization following formal review of the Gate G1 planning package.

---

## 1. Executive Summary & Review Scope

The Phase 2B Validation Plan defines the rigorous technical, architectural, and verification framework required to validate StayHub PMS during subsequent implementation gates. Version 1.1.5 established comprehensive multi-database connection isolation, strict pre-inspection disconnection (`ALLOW_CONNECTIONS false`), an authoritative 11-step isolation sequence, a failure-path-complete recovery decision table, explicit foreign-key match semantics, and exact-once financial ledger formulations.

During final static documentation review of version 1.1.5, a critical procedural and syntactical finding was identified in Section 4.4:
- **Critical Finding**: Section 4.4 and Report 56 illustrated the execution of cluster-level DDL commands (`CREATE DATABASE` and `DROP DATABASE`) using PL/pgSQL dynamic execution via `EXECUTE format(...)` inside procedural blocks.
- **Architectural Reality**: In PostgreSQL, `CREATE DATABASE` and `DROP DATABASE` are top-level commands that strictly **cannot** execute inside a transaction block (`BEGIN ... COMMIT`), inside an anonymous procedural block (`DO $$ ... $$`), inside a PL/pgSQL function or procedure, or via PL/pgSQL `EXECUTE format(...)`. Attempting to do so triggers fatal engine exceptions:
  - `ERROR: CREATE DATABASE cannot run inside a transaction block`
  - `ERROR: DROP DATABASE cannot be executed within a pipeline or transaction block`
- **Parameterization Reality**: Furthermore, database and schema identifiers cannot be passed as positional or bound value parameters (`$1`, `$2`, `:param`) over the PostgreSQL Extended Query Protocol. Positional parameters are processed by the query planner and wire protocol for scalar values (strings, numbers, timestamps) and cannot represent SQL identifiers. SQL identifiers require safe client-side quotation.

To resolve this defect, **Version 1.1.6** of the Canonical Validation Plan and this accompanying **Report 57** have been prepared. The corrective actions implemented in this release:
1. **Eliminate Procedural / PL/pgSQL Illustrations**: All references and code blocks depicting `CREATE DATABASE` or `DROP DATABASE` inside PL/pgSQL functions, DO blocks, or `EXECUTE format(...)` statements have been removed.
2. **Establish Top-Level Autocommit Execution**: Section 4.4 explicitly mandates that all administrative DDL commands (`CREATE DATABASE`, `DROP DATABASE`, and `ALTER DATABASE`) must be transmitted through the dedicated maintenance client operating in top-level `autocommit` mode (outside transaction blocks).
3. **Specify Client-Side Identifier Quoting**: Clarifies that database identifiers must be safely quoted using a client-side identifier-quoting/composition API (`quoteIdentifier(name)`). Positional value parameters are strictly prohibited from being substituted for identifiers.
4. **Defer Concrete Quoting Implementation**: Documents that the exact client-side quoting library/API (e.g., driver quoting helper, `%I` client formatter) will be selected and validated during an independently authorized implementation phase, without introducing dependencies or implementations during Gate G1.
5. **Enforce `ALLOW_CONNECTIONS false` on Active Database Creation**: Recreation of the active disposable database strictly includes `ALLOW_CONNECTIONS false` in the `CREATE DATABASE ... WITH TEMPLATE ...` statement, ensuring it remains connection-disabled during all preparation and grant phases.
6. **Apply Minimal Justified Database Privileges (`CONNECT, CREATE, TEMPORARY`)**: Grants only the three approved privileges via the maintenance client in top-level autocommit mode, strictly avoiding unjustified `GRANT ALL`, and quoting the constant role identifier (`testRunnerRole = "stayhub_test_runner"`) consistently via `quoteIdentifier(testRunnerRole)`.
7. **Verify Intended Ownership Separately from Grantee Privileges**: Explicitly distinguishes expected database owner (`stayhub_maintenance_admin`) from operational grantee (`stayhub_test_runner`), verifying that `GRANT` does not confer ownership and the runner never possesses ownership or superuser status.
8. **Enforce Discrete Three-Part Privilege Verification & Lowercase `'public'` Pseudo-Role Evaluation**: Uses three separate invocations of `has_database_privilege` for `'CONNECT'`, `'CREATE'`, and `'TEMPORARY'`, rejecting invalid comma-separated arguments and asserting each privilege individually. Consistently passes lowercase string literal `'public'` to `has_database_privilege` to select PostgreSQL's PUBLIC pseudo-role in privilege inquiry functions, while keeping unquoted SQL keyword `PUBLIC` in DDL statements (`REVOKE ... FROM PUBLIC`).
9. **Gate-Aware Database Activation Sequence (G2, G3, G4)**:
   - G2: Provisioning baseline remains strictly connection-disabled (`ALLOW_CONNECTIONS false`).
   - G3: Migration replay may enable connections only after separate explicit G3 user authorization and successful pre-replay readiness audit.
   - G4: Automated tests may enable connections only after G3 requirements are completed and separate explicit G4 authorization is granted.
   - Non-Transitivity: Readiness checks and database creation **never** imply gate approval.
   - Post-Operation Disabling: Connections are returned to `ALLOW_CONNECTIONS false` and verified immediately after test execution.
   - Snapshot Protection: Snapshot templates remain permanently connection-disabled.
   - G5 & G6: Hosted and production gates remain strictly separate, locked, and unauthorized.
10. **Physical Query Verification for Indeterminate Activation**: If activation yields an ambiguous or unconfirmed result, the maintenance client must physically query `pg_database.datallowconn`; the harness never assumes a fail-closed posture without physical query verification.
11. **Comprehensive 21-Scenario Lifecycle Recovery Matrix & Pre-Operation Isolation Failure Handling**: Details explicit handling for every failure event (including missing creation flag, partial grants, owner mismatches, individual privilege failures, gate activation errors, and indeterminate states). Specifically resolves pre-operation connection isolation failures by eliminating contradictory `Unmodified / Failed closed` characterizations and recording the state as `UNVERIFIED / UNKNOWN`: the lifecycle halts immediately without proceeding to session inspection, destructive operations, or claiming isolation; the maintenance client queries `pg_database.datallowconn`, attempts a separate top-level fail-closed `ALTER DATABASE` if needed, and halts/escalates if a disabled state cannot be positively confirmed by catalog query; an unverified database is never described as safely isolated.

---

## 2. Technical Analysis of PostgreSQL DDL Execution & Corrective Resolutions

### 2.1 The PostgreSQL Transaction & Procedural DDL Invariant

#### PostgreSQL Engine Constraint
In PostgreSQL, cluster-level database creation and deletion statements alter the global catalog (`pg_database`) and filesystem storage structures (tablespace directories). Because database creation involves copying physical template files or initializing underlying directory hierarchies, PostgreSQL architecture enforces a fundamental transaction invariant:
- Neither `CREATE DATABASE` nor `DROP DATABASE` can be executed inside a multi-statement transaction block (`BEGIN ... COMMIT`).
- PostgreSQL error codes:
  - `25001 (active_sql_transaction)`: `ERROR: CREATE DATABASE cannot run inside a transaction block`
  - `25001 (active_sql_transaction)`: `ERROR: DROP DATABASE cannot be executed within a pipeline or transaction block`

#### Why PL/pgSQL Execution Fails
PL/pgSQL functions, stored procedures, and anonymous procedural blocks (`DO $$ ... $$`) execute within an ambient transaction context managed by the PostgreSQL procedural call handler:
- An anonymous code block (`DO $$ ... $$`) executes as part of the current transaction. Even if no explicit `BEGIN` was issued by the client, the `DO` block itself creates a transactional execution scope.
- Calling `EXECUTE format('CREATE DATABASE %I TEMPLATE %I', ...)` from within a PL/pgSQL block evaluates inside this transaction context.
- Consequently, PostgreSQL raises `ERROR: CREATE DATABASE cannot run inside a transaction block` immediately upon evaluating the statement.
- The illustration provided in v1.1.5 and Report 56 depicting `EXECUTE format(...)` in PL/pgSQL routines was therefore technically invalid and could not execute on a PostgreSQL cluster.

#### Corrective Resolution in v1.1.6
Section 4.4 of the plan has been corrected to eliminate all depictions of PL/pgSQL or `DO` block execution for database administration DDL. The plan now authoritatively establishes:
1. **Administrative Top-Level DDL**: All cluster-level administration commands (`CREATE DATABASE`, `DROP DATABASE`, and `ALTER DATABASE`) must be executed as top-level SQL statements directly over the dedicated administrative maintenance connection.
2. **Autocommit Mode Requirement**: The maintenance connection client must strictly operate in `autocommit` mode, ensuring that each DDL statement executes as an independent top-level command without an enclosing transaction.
3. **Separation from Maintenance DB**: The dedicated maintenance connection connects strictly to the cluster system maintenance database (`postgres` or `template1`), maintaining complete decoupling from the source template or active destination database.

---

### 2.2 Client-Side Identifier Quoting vs. Positional Value Parameterization

#### The Parameterization Boundary
A fundamental security principle in SQL application development is the use of parameterized queries to prevent SQL injection. However, SQL engines and wire protocols draw a strict semantic and syntactical boundary between **scalar value literals** and **structural SQL identifiers**:

| Attribute | Scalar Value Parameters (`$1`, `:param`) | Structural SQL Identifiers (`quoteIdentifier(db)`) |
| :--- | :--- | :--- |
| **Target Entities** | Strings, numbers, booleans, timestamps, UUIDs, JSON payloads | Database names, schema names, table names, column names, role names |
| **Protocol Mechanism** | Handled natively by PostgreSQL Extended Query Protocol (`Parse`, `Bind`, `Execute`) | Resolved during initial lexical analysis and statement parsing |
| **Wire Parameter Support** | Supported: values are transmitted in separate protocol packets | **NOT SUPPORTED**: PostgreSQL grammar does not permit `$1` for database or table names |
| **Engine Behavior if Parameterized** | Parameter parsed safely as literal value | Syntax error: `ERROR: syntax error at or near "$1"` |
| **Sanitization Requirement** | Handled automatically by wire protocol binding | Requires rigorous identifier quotation: wrapping in double quotes and escaping embedded quotes |

Attempting to issue:
```sql
-- INVALID: PostgreSQL wire protocol does not support identifier parameterization
CREATE DATABASE $1 TEMPLATE $2;
```
results in an immediate syntax error during the query preparation phase.

#### Client-Side Identifier Quoting Specification
Because database identifiers cannot be parameterized via the wire protocol, dynamic SQL construction must safely format identifiers before transmission to the database engine.
- PostgreSQL identifier quotation rules specify that an identifier must be wrapped in double quotes (`"`), and any existing double quotes within the identifier name must be escaped by doubling them (`""`).
- For example, an identifier `my_db` becomes `"my_db"`, while `test"db` becomes `"test""db"`.
- This ensures that database names with uppercase characters, special characters, or reserved words are parsed correctly and cannot inject additional SQL statements.

#### Implementation Selection Deferred to Implementation Gate
In accordance with Gate G1 governance restrictions (no package installations, no dependency changes), the Phase 2B Validation Plan does not implement or bundle a specific client library at this time.
- The plan explicitly specifies that the exact client-side identifier quoting library or API (such as driver-level quote helpers or trusted identifier composition functions) will be selected, reviewed, and tested during an independently authorized implementation phase.
- Gate G1 introduces no new npm packages or runtime dependencies.

---

### 2.3 Explicit Top-Level DDL Pseudocode Specification

To eliminate ambiguity and provide precise guidance for future test harness engineering, Section 4.4 has been updated with authoritative client-side pseudocode.

#### General Administration Pattern
```text
// Safe client-side identifier quoting and top-level execution pattern:
sql = "CREATE DATABASE " + quoteIdentifier(newDatabase)
      + " WITH OWNER " + quoteIdentifier(expectedOwner)
      + " TEMPLATE " + quoteIdentifier(sourceDatabase)
      + " ALLOW_CONNECTIONS false"
maintenanceClient.executeTopLevel(sql)

sql = "DROP DATABASE IF EXISTS " + quoteIdentifier(targetDatabase)
maintenanceClient.executeTopLevel(sql)

sql = "ALTER DATABASE " + quoteIdentifier(targetDatabase)
      + " WITH ALLOW_CONNECTIONS " + (allowConn ? "true" : "false")
maintenanceClient.executeTopLevel(sql)
```

#### Step 2: Prevent Incoming Connections
```text
sql = "ALTER DATABASE " + quoteIdentifier(targetDatabase) + " WITH ALLOW_CONNECTIONS false"
maintenanceClient.executeTopLevel(sql)
```
*Pre-Operation Isolation Failure Handling*: If this command fails, execution halts immediately. The connection state is recorded as `UNVERIFIED / UNKNOWN`; the harness does not proceed with destructive operations, session inspection, or claim isolation. The harness queries `pg_database.datallowconn` through the dedicated maintenance connection. If needed, it attempts a separate top-level fail-closed `ALTER DATABASE` statement and verifies the result. If a disabled state cannot be positively established by catalog query, the lifecycle stops and escalates immediately. An unverified database is never described as safely isolated.

#### Step 10: Planned Snapshot and Rollback Execution (Creation with Explicit Owner, Inherent Reconnection Prevention & PUBLIC Revocation)
```text
// Snapshot Creation:
sql = "CREATE DATABASE " + quoteIdentifier(snapshotDatabase)
      + " WITH OWNER " + quoteIdentifier(expectedOwner)
      + " TEMPLATE " + quoteIdentifier(sourceDatabase)
      + " ALLOW_CONNECTIONS false"
maintenanceClient.executeTopLevel(sql)

// Reset / Rollback Execution (Active Database Recreation):
// 1. Drop existing active database
sql = "DROP DATABASE IF EXISTS " + quoteIdentifier(activeDatabase)
maintenanceClient.executeTopLevel(sql)

// 2. Recreate active database strictly with explicit OWNER and ALLOW_CONNECTIONS false
sql = "CREATE DATABASE " + quoteIdentifier(activeDatabase)
      + " WITH OWNER " + quoteIdentifier(expectedOwner)
      + " TEMPLATE " + quoteIdentifier(snapshotDatabase)
      + " ALLOW_CONNECTIONS false"
maintenanceClient.executeTopLevel(sql)

// 3. Revoke default PostgreSQL PUBLIC privileges on the new database while connection-disabled
sql = "REVOKE CONNECT, TEMPORARY ON DATABASE "
      + quoteIdentifier(activeDatabase)
      + " FROM PUBLIC"
maintenanceClient.executeTopLevel(sql)

// 4. Grant ONLY approved database privileges to the test runner role
sql = "GRANT CONNECT, CREATE, TEMPORARY ON DATABASE "
      + quoteIdentifier(activeDatabase)
      + " TO " + quoteIdentifier(testRunnerRole)
maintenanceClient.executeTopLevel(sql)
```
*Explicit Owner & Minimal Quoted Privileges Specification*:
- **Explicit Database Owner**: The constant `expectedOwner = "stayhub_maintenance_admin"` specifies the exact, approved database owner. Every database creation statement must include `WITH OWNER "stayhub_maintenance_admin"`. The maintenance principal must have `CREATEDB` authority (without granting it to `stayhub_test_runner`), be capable of issuing `SET ROLE stayhub_maintenance_admin` if required, and never rely on an implicit default owner.
- **Revocation of Default PUBLIC Privileges**: PostgreSQL automatically grants `CONNECT` and `TEMPORARY` privileges to `PUBLIC` by default on all newly created databases. Do not assume that granting privileges to `stayhub_test_runner` removes default `PUBLIC` access. The harness must execute an explicit top-level `REVOKE CONNECT, TEMPORARY ON DATABASE ... FROM PUBLIC` before connections are enabled.
- **Justified Grantee Privileges**: Blanket `GRANT ALL` is strictly prohibited. The approved test-harness design explicitly requires and justifies only three database-level privileges:
  - `CONNECT`: Required for the test runner session (`stayhub_test_runner`) to connect during authorized gate execution.
  - `CREATE`: Required to create test schemas, extensions, and temporary migration objects.
  - `TEMPORARY`: Required to create temporary tables and session-scoped staging tables used by integration tests.
- **Quoted Constants**: Both `expectedOwner` and `testRunnerRole = "stayhub_test_runner"` are fixed, validated constants quoted consistently via `quoteIdentifier(...)`.

#### Step 11: Policy Restoration on Retained Template Databases
```text
// Restore original connection policy on retained template databases (e.g. master template):
sql = "ALTER DATABASE " + quoteIdentifier(targetDatabase)
      + " WITH ALLOW_CONNECTIONS " + (origAllowConn ? "true" : "false")
maintenanceClient.executeTopLevel(sql)
```
*Template Policy & Non-Inference Rules*:
- **Permanent Protection of Snapshot Template**: The snapshot template (`stayhub_test_disposable_snap_*`) is permanently connection-disabled (`ALLOW_CONNECTIONS false` is strictly retained and never set to true).
- **Prohibition on Policy Inference**: The connection policy of the active database is **never** inferred or copied from the dropped database's former `datallowconn` value; it remains strictly connection-disabled (`ALLOW_CONNECTIONS false`) during preparation.

#### Step 12: Gate-Aware Readiness Verification & Dedicated Activation Protocol
Prior to permitting connections to the newly recreated active database, the maintenance client executes a dedicated gate-aware readiness audit:

1. **Gate Governance & Precondition Rules**:
   - **Gate G2 Provisioning Baseline**: Database provisioned under strict isolation, remaining `ALLOW_CONNECTIONS false`. Zero application connections permitted.
   - **Gate G3 Migration Replay Activation**: Database enabled (`ALLOW_CONNECTIONS true`) ONLY after separate explicit G3 authorization and successful pre-replay readiness audit.
   - **Gate G4 Automated Test Activation**: Database enabled (`ALLOW_CONNECTIONS true`) ONLY after G3 requirements complete and separate explicit G4 authorization granted.
   - **Non-Transitivity**: Readiness checks and creation success **never** imply gate approval.
   - **G5 & G6**: Hosted/staging and production remain strictly separate, locked, and unauthorized.

2. **Database Identity & Exact Ownership Verification**:
   Verify intended owner separately from grantee privileges:
   ```sql
   SELECT d.datname, r.rolname AS owner_name
   FROM pg_database d
   JOIN pg_roles r ON d.datdba = r.oid
   WHERE d.datname = :active_db;
   ```
   *Strict Ownership Assertions*:
   - Expected Owner: `owner_name === 'stayhub_maintenance_admin'` exactly.
   - Expected Grantee: `testRunnerRole = 'stayhub_test_runner'`.
   - Verification Invariant: The test runner role `stayhub_test_runner` must **NEVER** be the database owner (`owner_name !== 'stayhub_test_runner'`) and must possess NO administrative privileges (`rolsuper = false`, `rolcreatedb = false`, `rolcreaterole = false`, `rolbypassrls = false`), verified recursively across `pg_auth_members`. A successful GRANT grants operational access but does NOT confer ownership.

3. **Discrete Database Privilege Verification**:
   Query `has_database_privilege` via three separate checks:
   ```sql
   SELECT
     has_database_privilege(:test_runner_role, :active_db, 'CONNECT') AS can_connect,
     has_database_privilege(:test_runner_role, :active_db, 'CREATE') AS can_create,
     has_database_privilege(:test_runner_role, :active_db, 'TEMPORARY') AS can_create_temporary;
   ```
   *Discrete Readiness Assertion*:
   - `can_connect === true`
   - `can_create === true`
   - `can_create_temporary === true`

4. **PUBLIC Privilege Revocation Verification**:
   Verify that default PostgreSQL `PUBLIC` access was positively stripped:
   ```sql
   SELECT
     has_database_privilege('public', :active_db, 'CONNECT') AS public_can_connect,
     has_database_privilege('public', :active_db, 'TEMPORARY') AS public_can_temp;
   ```
   *Discrete PUBLIC Assertion*:
   - `public_can_connect === false`
   - `public_can_temp === false`
   *Privilege Inquiry Function Invariant*: In the `has_database_privilege()` inquiry function, PostgreSQL requires the lowercase string literal `'public'` to select PostgreSQL's PUBLIC pseudo-role, whereas SQL `REVOKE` statements use the unquoted SQL keyword `PUBLIC`. Both `CONNECT` and `TEMPORARY` checks consistently pass lowercase `'public'`.

5. **Effective Access Audit (No Unexpected Role Grants)**:
   Query `pg_roles` to verify that no unexpected direct or inherited role has effective `CONNECT` access:
   ```sql
   SELECT r.rolname
   FROM pg_roles r
   WHERE has_database_privilege(r.rolname, :active_db, 'CONNECT')
     AND r.rolname NOT IN ('stayhub_maintenance_admin', 'stayhub_test_runner', 'postgres');
   ```
   *Assertion*: Exactly 0 rows returned.

6. **Verification of Connection-Disabled State During Preparation**:
   ```sql
   SELECT datallowconn FROM pg_database WHERE datname = :active_db;
   ```
   *Assertion*: `datallowconn === false`.

7. **Separate Final Activation Execution**:
   Only after the database passes all readiness checks and is explicitly designated for authorized Gate G3 or Gate G4 execution:
   ```text
   sql = "ALTER DATABASE " + quoteIdentifier(activeDatabase) + " WITH ALLOW_CONNECTIONS true"
   maintenanceClient.executeTopLevel(sql)
   ```

8. **Post-Operation Session Shutdown & Bounded Termination Protocol**:
   Setting `ALLOW_CONNECTIONS false` blocks new connections but does **not** itself terminate sessions already connected. The harness must **never** describe a database as fully isolated merely because `datallowconn` is false while existing sessions remain.
   Immediately after every authorized G3/G4 operation:
   1. Issue top-level `ALTER DATABASE active WITH ALLOW_CONNECTIONS false` via maintenance client.
   2. Query `pg_database` to verify `datallowconn = false`.
   3. Inspect `pg_stat_activity` for all remaining sessions on the target database:
      ```sql
      SELECT pid, usename, client_addr, application_name, backend_start, state
      FROM pg_stat_activity
      WHERE datname = :target_db AND pid <> pg_backend_pid();
      ```
   4. Classify every remaining session using the established narrow allowlist (`usename = 'stayhub_test_runner'`, loopback IP / Unix socket, `application_name = 'stayhub_test_harness'`).
   5. Never terminate an unknown or unauthorized session.
   6. Terminate only explicitly authorized test-runner sessions (`SELECT pid, pg_terminate_backend(pid) AS terminated ...`).
   7. Poll until zero remaining sessions are verified, using bounded polling policy (500 ms intervals, max 5.0s).
   8. If an unknown session, termination failure, or timeout occurs, retain the disabled connection policy (`ALLOW_CONNECTIONS false`), stop subsequent operations, and escalate.

9. **Indeterminate Activation Recovery Protocol**:
   For any ambiguous, timed-out, or unconfirmed activation result (`ALTER DATABASE active WITH ALLOW_CONNECTIONS true`):
   1. Query `datallowconn` using the dedicated maintenance connection.
   2. If `true`, issue top-level `ALTER DATABASE active WITH ALLOW_CONNECTIONS false` immediately.
   3. Verify the disabled state: query `datallowconn` to confirm it is now `false`.
   4. Inspect and classify any sessions that might have connected during the ambiguous interval via `pg_stat_activity`.
   5. Terminate only authorized test-runner sessions.
   6. Escalate any unauthorized session or unresolved connection immediately for forensic review.
   7. Do not proceed with G3/G4 work after an activation failure.
   8. The harness must **never** claim a verified fail-closed state without both catalog confirmation (`datallowconn = false`) and session-isolation confirmation (zero sessions).

---

### 2.4 Comprehensive 21-Scenario Lifecycle Recovery Matrix & Reconnection Prevention

The v1.1.6 correction expands the authoritative recovery decision table to 21 comprehensive lifecycle scenarios, covering every potential execution, owner, privilege, and session failure event:

| Lifecycle Phase / Failure Event | Immediate Action | Database Connection State | Diagnostic Logging Action | Escalation Status |
| :--- | :--- | :--- | :--- | :--- |
| **Failure to read original `datallowconn`** | Halt operation immediately. Do not alter database. | Unmodified (original state preserved) | Log error to `db-recovery.log` | Escalate for maintenance connection review. |
| **Failure to apply `ALLOW_CONNECTIONS false` on pre-operation isolation** | Halt lifecycle immediately. Do not proceed with destructive operations, session inspection, or claim isolation. Query `pg_database.datallowconn` through dedicated maintenance connection; if needed, attempt separate top-level fail-closed `ALTER DATABASE` statement and verify result. If disabled state cannot be positively established, stop and escalate. Never describe an unverified database as safely isolated. | **UNVERIFIED / UNKNOWN** (Never claim isolated) | Log DDL failure, catalog query result, and unverified connection state to `db-recovery.log` | Escalate for maintenance connection and privilege review; halt lifecycle. |
| **Failure to query or classify sessions** | Abort operation immediately. Fail closed. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log query exception to `isolation-breach.log` | Escalate; database remains connection-disabled. |
| **Detection of unauthorized / unknown session** | Do NOT terminate session. Halt clone/drop immediately. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log allowlisted session metadata (no query text) to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate for forensic investigation. |
| **`pg_terminate_backend` returns `false`** | Abort destructive operation immediately. Fail closed. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log failed PID and backend state to `isolation-breach.log` | Treat as isolation failure; escalate immediately. |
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
| **Indeterminate activation result (ambiguous, timed-out, or unconfirmed `ALTER DATABASE`)** | Abort immediately. Query `pg_database.datallowconn` directly. If true, force `ALLOW_CONNECTIONS false`. Inspect and classify sessions via `pg_stat_activity`. Terminate only authorized test sessions. If any unknown session exists or disabled state cannot be confirmed, escalate. | **Disabled (`ALLOW_CONNECTIONS false`)** (verified) | Log to `isolation-breach.log` | Escalate immediately for forensic inspection; do not proceed. |
| **Existing sessions remaining after post-operation connection disabling** | Halt subsequent operations. Inspect and classify sessions via `pg_stat_activity`. Terminate authorized sessions. Poll up to 5s. If sessions persist, retain disabled state and escalate. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log remaining sessions to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate. |
| **Failure to restore connection-disabled state post-operation (post-G3 or post-G4)** | Abort subsequent operations. Maintenance client attempts emergency `ALTER DATABASE ... WITH ALLOW_CONNECTIONS false` and verifies. If verification fails, halt harness. | **Disabled (`ALLOW_CONNECTIONS false`)** | Log failure to `db-recovery.log` | Escalate for immediate administrator triage. |
| **Successful gate completion and lifecycle teardown** | Execute post-operation session shutdown, confirm zero sessions, verify `datallowconn = false`, and proceed to next authorized gate checkpoint upon separate explicit instruction. | **Disabled (`ALLOW_CONNECTIONS false`)** until next authorized gate activation | Log metrics to `db-recovery.log` | Normal execution flow; no escalation required. |

*Authoritative Recovery Rules & Invariants*:
1. **Never Restore on Failure**: Connections are **never** restored after an isolation breach, unauthorized session, failed termination, lingering connection, privilege failure, verification failure, or activation failure.
2. **Mandatory Query Verification**: When safe recovery cannot be established, the database strictly remains connection-disabled (`ALLOW_CONNECTIONS false`) and escalates for human review. The harness must **never** assume a fail-closed posture without physical query verification of `datallowconn`.
3. **No Downstream Operations**: No destructive or subsequent operation may proceed after an unresolved failure.
4. **Snapshot Template Protection**: The snapshot template is **permanently connection-disabled** and never activated.
5. **No Policy Inference**: The active database connection policy is **never** inferred from the dropped database's former policy.

---

## 3. Preservation of Historical Baselines & Audit Trail

In strict compliance with audit trail standards, historical deliverables are never silently overwritten or discarded. The audit trail is fully preserved across canonical and mirror storage:

| Version | Canonical Validation Plan | Correction Report | Detached Checksum Register | Detached Checksum Attestation | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **v1.1.5** | [`docs/phase2b-validation-plan-v1.1.5.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.5.md) | [`project-audit/phase2b-v1.1.5-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-g1-correction-report.md) (Report 56) | [`project-audit/phase2b-v1.1.5-checksum-register.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-checksum-register.md) | [`project-audit/phase2b-v1.1.5-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-checksum-attestation.md) | **HISTORICAL BASELINE (PRESERVED)** |
| **v1.1.6** | [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) | [`project-audit/phase2b-v1.1.6-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-g1-correction-report.md) (Report 57) | [`project-audit/phase2b-v1.1.6-checksum-register.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-checksum-register.md) | [`project-audit/phase2b-v1.1.6-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-checksum-attestation.md) | **CURRENT SUBMITTED PLAN** |

---

## 4. Unresolved Items Registry Status

All unresolved governance, migration, environment, and verification items are fully retained and tracked in the canonical registry:

| Item ID | Domain | Description | Current State | Required Resolution Action |
| :---: | :--- | :--- | :---: | :--- |
| **UNRES-01** | Financial / RBAC | **POD-06: Platform Administrator Operational Refund Authority**: Scope of Platform Administrator operational folio refund authority remains unresolved and requires explicit product/security clarification. While Property Manager / approved manager-only role has approved refund authority and `FRONT_DESK` is strictly prohibited (established approved control), the operational refund capability of a platform-level administrator has not been established in approved product requirements. Roles such as `GENERAL_MANAGER` or `HOTEL_OWNER` must not be presumed to have refund authority unless explicitly established by approved POD-06 and source RBAC equivalence, and platform-level `ADMIN` must not be treated as equivalent to Property Manager merely because both role labels appear in a summary. Equivalence is not established and no role expansion is authorized. | **REQUIRES PRODUCT / SECURITY CLARIFICATION** | Formal Product & Security Decision Record required before extending or presuming operational refund authority. |
| **UNRES-02** | Environment | **Gate G2 Local Disposable Database Provisioning Authorization**: Local disposable database creation (`stayhub_test_disposable_*`). | **STRICTLY LOCKED / GATED** | Requires separate, explicit user instruction and approval to unlock Gate G2. |
| **UNRES-03** | Migrations | **Historical 43 Migrations Baseline Certification**: Source migrations verified locally against Phase 2A manifest; external certification against remote git origin remains pending. | **REQUIRES EXTERNAL BASELINE** | Remote repository comparison recommended prior to production release. |
| **UNRES-04** | Migrations | **Replay Execution Ordering Discrepancy for CHK-MIG-27**: Replay filename `20260927000006_seamless_demo_guest_qr_access.sql` causes CHK-MIG-27 to execute at Replay Step 31 (following CHK-MIG-28 through CHK-MIG-31), shifting execution from source checkpoint order. Static dependency analysis confirms no relational violations, but static review does NOT prove runtime replay success. | **REQUIRES ARCHITECTURAL REVIEW BEFORE G3** | Formal architectural review before unlocking Gate G3 migration replay execution. |
| **UNRES-05** | Environment | **Runtime & Package Version Pinning**: Repository lacks an `.nvmrc` file, an explicit `engines.node` definition, an `engines.npm` definition, and a committed `supabase/config.toml`. Targets (`Node.js >= 20.17.0`, `npm >= 10.8.2`, PostgreSQL 15/16) are proposed targets. | **REQUIRES SOURCE REVIEW / MAINTAINER CONFIRMATION** | Maintainer confirmation prior to Gate G2 provisioning / Gate G4 execution. |
| **UNRES-06** | Database | **Distinct PostgreSQL Routine-Signature Count (`pg_proc`)**: Repository catalog establishes 141 active unique function names, but does not provide an exhaustive count of parameter-overloaded signatures in `pg_proc`. Blocked on separately authorized G3 read-only catalog verification. Does not authorize Gate G3. | **BLOCKED ON G3 READ-ONLY CATALOG VERIFICATION** | Empirical read-only verification against `pg_proc` during Gate G3 execution. Does not authorize Gate G3. |
| **UNRES-07** | Runtime / Integration | **Local Realtime Event System & WebSocket Delivery Verification**: Supabase Realtime broadcast channels and WebSocket deliveries in a local disposable environment cannot be statically verified without active local Supabase runtime services. Assigned to Gate G4 (Local Automated Test Execution in disposable environment). Does not authorize Gate G2 provisioning or execution, and remains distinct from separately authorized Gate G5 hosted/staging activity. | **BLOCKED ON G4 LOCAL AUTOMATED TEST SUITE** | Local automated integration testing during Gate G4. Does not authorize Gate G2 or G5. |

---

## 5. Checksum Architecture & Detached Attestation Model

### 5.1 Self-Hash Exclusion Invariant
In accordance with cryptographic hygiene standards, the detached checksum register (`project-audit/phase2b-v1.1.6-checksum-register.md`) strictly excludes its own checksum from its tabular inventory. Embedding a file's hash within its own body creates an unsolvable circular dependency where computing the hash alters the file contents, invalidating the hash.

### 5.2 Separate Detached Attestation
To provide an authoritative, tamper-evident cryptographic seal for the checksum register, a separate detached attestation file is generated:
- File path: `project-audit/phase2b-v1.1.6-checksum-attestation.md`
- Contents: Records the exact physical file size in bytes and the freshly computed SHA-256 digest of `project-audit/phase2b-v1.1.6-checksum-register.md`.
- Certifies mirror parity across canonical root, workspace mirror, and brain artifact mirror.

### 5.3 Author-Computed Classification Notice
All checksums recorded in the plan, Report 57, the detached checksum register, and the detached attestation are explicitly classified as **author-computed** using Python `hashlib.sha256()` directly against physical disk contents. No claim of independent third-party or reviewer verification is made until reviewing authorities independently recompute and verify the digests.

---

## 6. Execution Boundary Attestation & Final Governance State

### Execution Boundary Attestation
The author certifies under strict audit penalty that during the preparation, editing, and generation of the Phase 2B Validation Plan (v1.1.6), Report 57, and all associated checksum registers and attestations:
1. **Zero Database Connections**: No local or remote database instances were contacted or connected to.
2. **Zero Database Provisioning**: No Docker containers, local PostgreSQL clusters, or disposable test databases were created, modified, or dropped.
3. **Zero SQL Execution**: No DDL, DML, PL/pgSQL routines, queries, or migration files were executed.
4. **Zero Test Runner Invocations**: Neither `vitest`, `jest`, `npm test`, nor any automated test runner was executed.
5. **Zero Application Builds**: Neither `npm run build`, `next build`, `next dev`, nor any compilation process was invoked.
6. **Zero Dependency Changes**: No packages were installed, updated, audited, or removed; `package.json` and lockfiles were not touched.
7. **Zero Hosted Access**: No network calls were made to hosted Supabase, staging, or production cloud environments.
8. **Zero Phase 2A Deliverable Modifications & Verified Physical Baselines**: The accepted Phase 2A deliverables remain completely untouched and identical to their independently verified baselines: `stayhub-phase2a-source-closure.zip` (429,619 bytes, SHA-256: `DC02E1FD40F3151DBF5ED5680C8C8A95B659D2E9D4F451C053EDE14F4ED61266`), `phase2a-source-closure-manifest.md` standalone and archive-internal (18,205 bytes, SHA-256: `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17`), and `53-phase2a-final-source-closure.md` standalone and archive-internal (25,989 bytes, SHA-256: `FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080`).

### Final Governance Status
- **GATE G0 (Phase 2A Static Evidence Closure)**: **PASSED**
- **GATE G1 (Phase 2B Planning & Static Preparation — v1.1.6)**: **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED**
- **GATE G2 (Disposable Local Database Provisioning)**: **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED**
- **GATE G3 (Local SQL & Migration Replays)**: **UNAUTHORIZED / BLOCKED**
- **GATE G4 (Local Tests & Application Builds)**: **UNAUTHORIZED / BLOCKED**
- **GATE G5 (Hosted / Staging Environment Validation)**: **UNAUTHORIZED / BLOCKED**
- **GATE G6 (Production Deployment)**: **UNAUTHORIZED / BLOCKED**

*Non-Transitivity Rule:* Independent acceptance of Gate G1, when formally granted, does **NOT** authorize entry into Gate G2 or any subsequent gate. Gate G2 requires separate, explicit user instruction and authorization.
