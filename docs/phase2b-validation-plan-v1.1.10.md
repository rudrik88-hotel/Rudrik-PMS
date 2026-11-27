# STAYHUB PMS — PHASE 2B CONTROLLED VALIDATION PLAN
## Controlled Local Runtime, Database, Security, Financial, and Workflow Verification
**Document Identifier:** `STAYHUB-PLAN-PHASE2B-VAL-01`  
**Version:** `1.1.10 (PROPOSED / CANDIDATE CANONICAL v1.1.10 — PENDING INDEPENDENT ACCEPTANCE)`  
**Date:** `2026-11-27`  
**Canonical Document Location Note:** `The authoritative canonical document on disk currently remains v1.1.7 at docs/phase2b-validation-plan.md pending formal independent G1 acceptance. This working copy is docs/phase2b-validation-plan-v1.1.10.md.`  
**Governance State:** `GATE G1 (PLANNING & STATIC PREPARATION — SUBMITTED FOR REVIEW)`  
**Target Environment:** `DISPOSABLE LOCALHOST ENVIRONMENT ONLY (GATED)`  
**POD-06 State:** `DEFERRED / UNRESOLVED (REFUND AUTHORITY STRICTLY MANAGER-ONLY)`  

---

> [!IMPORTANT]
> **STRICT EXECUTION RESTRICTION & PLANNING CHARTER**:
> This document constitutes a **static planning and verification specification only**.
> In strict compliance with Phase 2B Governance Gate G1:
> - **NO** database connections shall be attempted, established, or provisioned.
> - **NO** local database provisioning, teardown, snapshots, or resets shall occur.
> - **NO** SQL scripts, schema definitions, or migrations shall be executed.
> - **NO** runtime tests, integration tests, or test runners (`vitest`, `npm test`) shall be invoked.
> - **NO** application builds (`next build`) or server processes (`next dev`, `next start`) shall run.
> - **NO** dependencies shall be installed, updated, or removed (`package.json` untouched).
> - **NO** deployments to hosted, staging, or production environments shall occur.
> - **NO** modifications to accepted Phase 2A deliverables shall be made.
> - **NO** credentials, secrets, or sensitive production keys shall be exposed.
> Execution of subsequent phases requires independent, explicit user authorization at each defined approval gate.

---

## 1. Document Canonicality & Cryptographic Evidence

### 1.1 Canonical Authority
The file `docs/phase2b-validation-plan.md` located at the root of the project workspace is the **sole authoritative canonical source of truth** for the StayHub PMS Phase 2B Validation Plan.

### 1.2 Working Copies, Canonical Baseline, & Synchronization Status
To maintain strict governance integrity, the canonical baseline is distinguished from working review packages:

| Copy Type | File Path | Governance Role & Synchronization Policy | Status |
| :--- | :--- | :--- | :---: |
| **Canonical Baseline** | `docs/phase2b-validation-plan.md` | Preserved canonical v1.1.7 baseline on disk | **HISTORICAL CANONICAL (v1.1.7)** |
| **Candidate v1.1.10 Working Copy** | `docs/phase2b-validation-plan-v1.1.10.md` | Current proposed candidate plan for independent review | **PROPOSED / CANDIDATE CANONICAL v1.1.10 — PENDING INDEPENDENT ACCEPTANCE** |
| **Workspace Mirror Working Copy** | `hotel-management-system-main/docs/phase2b-validation-plan-v1.1.10.md` | Duplicate working copy for mirror inspection | **MIRROR WORKING COPY (PENDING VERIFICATION)** |
| **Artifact Mirror Working Copy** | `C:\Users\anirb\.gemini\antigravity\brain\deca12bd-bd91-4eb5-ab74-8d1c8a0f2d1e\phase2b-validation-plan-v1.1.10.md` | Persistent session brain artifact mirror | **MIRROR WORKING COPY (PENDING VERIFICATION)** |

*Governance Notice: The current canonical path remains v1.1.7 until formal G1 independent review acceptance and explicit promotion. Candidate v1.1.10 is NOT claimed to be canonical or synchronized as canonical in this draft.*

### 1.3 Checksum Claims & Cryptographic Verification Register

In accordance with strict audit reporting standards, every cryptographic checksum cited in this plan is explicitly classified as either **freshly computed during this task** or a **preserved historical baseline** established during Phase 2A. No independent verification is claimed unless files have been compared byte-for-byte using cryptographic hashing tools.

| Target File / Deliverable | File Path | Verification Basis | Checksum Classification | Verification Status |
| :--- | :--- | :--- | :--- | :---: |
| `docs/phase2b-validation-plan-v1.1.10.md` (v1.1.10) | `docs/phase2b-validation-plan-v1.1.10.md` | Current proposed candidate working copy for G1 review | Candidate v1.1.10 working draft | **PROPOSED CANDIDATE (PENDING REVIEW)** |
| `docs/phase2b-validation-plan-v1.1.9.md` (v1.1.9) | `docs/phase2b-validation-plan-v1.1.9.md` | Historical candidate superseded by v1.1.10 | Historical candidate hash (`2CECDA765F0543D7B63008D9E6C89796782D85F19B18AF0334A6C3EB61D399C6`) | **HISTORICAL CANDIDATE (SUPERSEDED)** |
| `docs/phase2b-validation-plan-v1.1.8.md` (v1.1.8) | `docs/phase2b-validation-plan-v1.1.8.md` | Historical candidate superseded by v1.1.9 | Historical candidate hash (`678D159F40310E9CB7D4A2FEE67DCEF3A30DF1C3D5B0D098D878946E52DD1D89`) | **HISTORICAL CANDIDATE (SUPERSEDED)** |
| `docs/phase2b-validation-plan-v1.1.7.md` | `docs/phase2b-validation-plan-v1.1.7.md` | Preserved historical baseline v1.1.7 canonical document | Historical baseline hash (`63A279DFB7708F6F2B90AC6802F91F78B87C38AF48EEE3B4BA6F4865ADFE7A72`) | **HISTORICAL BASELINE (PRESERVED)** |
| `docs/phase2b-validation-plan-v1.1.6.md` | `docs/phase2b-validation-plan-v1.1.6.md` | Preserved historical baseline v1.1.6 canonical document | Historical baseline hash (`59161BF3FFEFB06458DD2B7CA8F039F5DB2BF2A14A59E2BAECB960527348754A`) | **HISTORICAL BASELINE (PRESERVED)** |
| `docs/phase2b-validation-plan-v1.1.5.md` | `docs/phase2b-validation-plan-v1.1.5.md` | Preserved historical baseline v1.1.5 canonical document | Historical baseline hash (`85EBAECAF22896525A25B3AADF94932E08ADCD93D5D641E0E7E1E4150E96BD21`) | **HISTORICAL BASELINE (PRESERVED)** |
| Workspace Mirror | `hotel-management-system-main/docs/phase2b-validation-plan.md` | Byte-for-byte mirror comparison | Identical to canonical root copy | **IDENTICAL TO CANONICAL** |
| Brain Artifact Mirror | `phase2b-validation-plan.md` | Byte-for-byte mirror comparison | Identical to canonical root copy | **IDENTICAL TO CANONICAL** |
| Phase 2A Deliverable Archive | `stayhub-phase2a-source-closure.zip` | Preserved Phase 2A baseline archive (429,619 bytes) | Historical baseline hash (`DC02E1FD40F3151DBF5ED5680C8C8A95B659D2E9D4F451C053EDE14F4ED61266`) | **HISTORICAL BASELINE (UNTOUCHED)** |
| Phase 2A Standalone Manifest | `phase2a-source-closure-manifest.md` | Preserved standalone manifest (18,205 bytes, 119 files) at repository root | Verified physical digest (`CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17`) | **HISTORICAL BASELINE (UNTOUCHED)** |
| Phase 2A Archive Internal Manifest | `phase2a-source-closure-manifest.md` (inside ZIP) | Manifest entry stored inside `stayhub-phase2a-source-closure.zip` (18,205 bytes) | Computed from archive stream: matches standalone manifest byte-for-byte (`CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17`) | **HISTORICAL BASELINE (VERIFIED)** |
| Phase 2A Audit Report 53 | `project-audit/53-phase2a-final-source-closure.md` | Preserved Phase 2A Audit Report 53 (25,989 bytes) | Historical baseline hash (`FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080`) | **HISTORICAL BASELINE (UNTOUCHED)** |
| Phase 2A Archive Internal Report 53 | `project-audit/53-phase2a-final-source-closure.md` (inside ZIP) | Report 53 entry stored inside `stayhub-phase2a-source-closure.zip` (25,989 bytes) | Computed from archive stream: matches standalone Report 53 byte-for-byte (`FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080`) | **HISTORICAL BASELINE (VERIFIED)** |

#### Resolution of Reported Phase 2A Manifest Hash Discrepancy
An audit review identified a previously reported hash discrepancy between `9a35e7dfbbd1c0702cae0ec535f29910d55e3ce884e8832a8264585ccca25b12` and `cf15ae211a5ad054b00beb1a0082e1f52e940dee1ae91f6e26f6d9abaae8ae17`.
- **Physical Verification**: Direct SHA-256 computation of the physical standalone file `phase2a-source-closure-manifest.md` (18,205 bytes) and the internal ZIP entry `phase2a-source-closure-manifest.md` extracted from `stayhub-phase2a-source-closure.zip` establishes that **both files are 100% byte-identical** and share the identical SHA-256 digest: `cf15ae211a5ad054b00beb1a0082e1f52e940dee1ae91f6e26f6d9abaae8ae17`.
- **Status of `9a35e7df...`**: The hash `9a35e7df...` represents a previously reported, non-matching historical string in earlier markdown summary logs. The authentic physical digest of both copies is confirmed as `cf15ae21...`. No Phase 2A deliverables have been modified or regenerated.

---

## 2. Governance & Multi-Stage Approval Gate Framework

Transition across validation stages is strictly controlled by a sequential, non-transitive gate model. Approval to enter or execute one gate **never** confers authorization for subsequent gates.

```mermaid
flowchart LR
    G0["Gate G0: Phase 2A Static Evidence<br/>(COMPLETED)"] --> G1["Gate G1: Validation Planning<br/>(CURRENT / SUBMITTED FOR REVIEW)"]
    G1 -. Explicit User Approval .-> G2["Gate G2: Disposable DB Provisioning<br/>(LOCKED / GATED)"]
    G2 -. Explicit User Approval .-> G3["Gate G3: Migration Replay Execution<br/>(LOCKED / GATED)"]
    G3 -. Explicit User Approval .-> G4["Gate G4: Local Tests & Builds<br/>(LOCKED / GATED)"]
    G4 -. Separate User Approval .-> G5["Gate G5: Hosted/Staging Validation<br/>(BLOCKED / UNAUTHORIZED)"]
    G5 -. Separate User Approval .-> G6["Gate G6: Production Deployment<br/>(BLOCKED / UNAUTHORIZED)"]
```

### Approval Gate Definitions

| Gate | Lifecycle Stage | Scope of Permitted Activities | Required Authorization | Current Status |
| :---: | :--- | :--- | :--- | :---: |
| **G0** | Phase 2A Evidence Preservation | Preserved Phase 2A source archive (`stayhub-phase2a-source-closure.zip`), 119-file manifest, and Audit Report 53. | Completed | **PASSED** |
| **G1** | Static Validation Planning | Static inspection, checkpoint specification, matrix formulation, and documentation authoring. | User Request / Phase 2B Charter | **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED** |
| **G2** | Local Disposable DB Provisioning | Creation of a local loopback PostgreSQL instance matching disposable naming rules (`stayhub_test_disposable_*`). | **Separate Explicit User Approval Required** | **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED** |
| **G3** | Local Migration Replay Execution | Applying 44 replay migrations (`supabase/migrations_replay/`) against the disposable database. | **Explicit User Approval Required** | **UNAUTHORIZED / BLOCKED** |
| **G4** | Local Automated Test Execution | Running Vitest test suites (56 scenarios) and Next.js static build in the disposable environment. | **Explicit User Approval Required** | **UNAUTHORIZED / BLOCKED** |
| **G5** | Hosted / Staging Validation | Testing against remote or hosted Supabase environments. | **Separate Explicit Approval Required** | **UNAUTHORIZED / BLOCKED** |
| **G6** | Production Deployment | Releasing to production Vercel / Supabase infrastructure. | **Separate Explicit Approval Required** | **UNAUTHORIZED / BLOCKED** |

*Governance Assertion:* Authoring this document completes the planning phase but does NOT constitute formal approval of Gate G1. Gate G1 remains **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED**. G1 acceptance, when eventually granted upon independent review, must NOT automatically authorize Gate G2 or any later gate. Gate G2 remains **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED**.

### 2.1 Product Owner Decision POD-06 Governance & Refund Authority Baseline

The approved refund-authority boundaries for StayHub PMS are governed by the following strict rules:
1. **Preserved Managerial Authority Boundary:**
   - Folio refund execution is authorized exclusively for the **Property Manager / approved manager-only role** (`role = 'manager'`).
   - Roles such as `GENERAL_MANAGER` or `HOTEL_OWNER` must **NOT** be presumed to possess refund authority unless the approved POD-06 decision record and source RBAC mapping explicitly establish that equivalence.
2. **Established Front Desk Prohibition Control:**
   - Personnel holding the `FRONT_DESK` role are strictly **PROHIBITED** from approving, issuing, initiating, or executing refunds under all operational circumstances.
   - This prohibition is an **established, approved security and governance control**, not an unresolved product decision.
   - Personnel holding the `RECEPTIONIST` role are retained as prohibited only where its role identity or alias mapping is supported by the approved RBAC source; otherwise, this is distinguished as a **proposed conservative restriction**, not an established POD-06 decision.
3. **Platform Administrator Operational Refund Authority Status (`UNRES-01`):**
   - Platform Administrator operational folio refund authority remains **unestablished in approved product requirements and is prohibited from being presumed**.
   - Platform-level `ADMIN` (or `SUPER_ADMIN`) must **NOT** be treated as equivalent to Property Manager merely because both role labels appear in summary documentation or shared administrative interfaces.
   - Where role equivalence is not formally established by the product owner, it is recorded as an unresolved governance item (**`UNRES-01: REQUIRES EXPLICIT PRODUCT / SECURITY CLARIFICATION`**) rather than granting, implying, or presuming operational refund capabilities.
   - No role or permission expansion is authorized by this planning document.

---

## 3. Evidence Management & Artifact Protocol

### 3.1 Evidence Directory Structure
To maintain a strict division between static review artifacts and future runtime validation outputs, all evidence shall be structured within `test-evidence/`:

```
test-evidence/
└── phase2b/
    ├── static/                          # Gate G1 Static Planning & Verification Artifacts (Present)
    │   ├── inventories/                 # Catalogs of tables, functions, migrations
    │   └── manifests/                   # Static checksum manifests
    └── runtime/                         # Gate G2-G4 Future Runtime Evidence (Gated - Not Created)
        ├── logs/                        # Raw CLI, migration replay, and test runner stdout/stderr
        ├── plans/                       # PostgreSQL EXPLAIN ANALYZE query plans
        ├── snapshots/                   # Metadata and checksums of disposable DB snapshots
        ├── dumps/                       # Pre- and post-test table state dumps
        └── manifests/                   # Checksum manifests of captured execution outputs
```

### 3.2 Standardized Checkpoint Schema
Every verification item across B-01 through B-05 must be recorded using the standardized 9-field schema:

```markdown
### Checkpoint [CHECKPOINT-ID]: [Descriptive Title]
- **Requirement**: Specific architectural, relational, or behavioral invariant to validate.
- **Evidence Classification**: `STATIC SPECIFICATION` (Gate G1) vs `FUTURE RUNTIME ARTIFACT` (Gate G2-G4).
- **Preconditions**: Exact system state, schema dependencies, or role context required.
- **Intended Validation Method**: Explicit command, SQL script, RPC invocation, or Vitest block.
- **Expected Result**: Source-derived invariant expectation supported by repository documentation.
- **Actual Result**: `PENDING AUTHORIZATION (GATE GX)` [Strictly populated only post-execution].
- **Evidence Reference**: Relative path to evidence artifact [Populated only post-execution].
- **Status**: `BLOCKED / AWAITING GATE APPROVAL` [PASSED / FAILED / BLOCKED / REQUIRES REVIEW].
- **Reviewer & Date**: Reviewer identity and execution timestamp [Assigned upon execution].
```

---

## 4. Scope B-01 — Environment Readiness & Disposable Infrastructure

### 4.1 Target Environment Specifications & Prerequisite Evidence

Static inspection of repository configuration files (`package.json`, `package-lock.json`, and the absence of `.nvmrc` and `supabase/config.toml`) yields the following distinction between repository-enforced prerequisites and proposed compatibility targets:

| Component | Target Specification | Enforcement Mechanism in Repository | Classification Status |
| :--- | :--- | :--- | :---: |
| **Operating System** | Windows 11 / Linux (Ubuntu 22.04 LTS) / macOS (Darwin 23+) | Cross-platform Node.js scripts | **PROPOSED TARGET** |
| **Node.js Runtime** | `Node.js >= 20.17.0 LTS` | `package.json` specifies `"@types/node": "^20"`, but lacks an explicit `engines.node` block. No `.nvmrc` or `.node-version` exists. | **PROPOSED TARGET (`REQUIRES SOURCE REVIEW`)** |
| **Package Manager** | `npm >= 10.8.2` | `package-lock.json` specifies `"lockfileVersion": 3`, but `package.json` lacks an `engines.npm` or `packageManager` field. | **PROPOSED TARGET (`REQUIRES SOURCE REVIEW`)** |
| **Database Engine** | PostgreSQL 15.x / 16.x on loopback interface (`localhost`, `127.0.0.1`, `::1`) | Standard Supabase CLI local image target; no local `supabase/config.toml` committed. | **PROPOSED TARGET (`REQUIRES SOURCE REVIEW`)** |
| **Supabase CLI** | Local containerized services (Storage, Auth, Realtime, Studio) | No local Supabase CLI config committed; standard developer workflow target. | **PROPOSED TARGET (`REQUIRES SOURCE REVIEW`)** |

*Prerequisite Note:* Prior to Gate G2/G4 execution, the team must formally establish whether to commit an `.nvmrc` file and an explicit `engines` block to enforce runtime determinism (`UNRES-05`).

### 4.2 Environment Variable Inventory (Abstract Names Only — Zero Secrets)

The application and test harness utilize the following environment variables. **No plaintext passwords, service-role keys, private keys, or API secrets are stored in this specification.**

| Variable Name | Environment Context | Purpose & Format Specification | Sensitive Value Handling |
| :--- | :--- | :--- | :--- |
| `STAYHUB_TEST_DATABASE_URL` | Test Harness (`test/`) | PostgreSQL connection URI pointing strictly to a local loopback disposable database (`postgresql://stayhub_test_runner:***@127.0.0.1:5432/stayhub_test_disposable_***`). | Ephemeral local credentials only; validated by `helpers/db.ts`. |
| `DATABASE_URL` | Application Runtime | Connection pool string for the local developer database. | Local disposable URI only. |
| `NEXT_PUBLIC_SUPABASE_URL` | Frontend & API Client | Base URL for local Supabase HTTP API (e.g., `http://127.0.0.1:54321`). | Public non-sensitive local endpoint. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Frontend Client | Public Supabase anon JWT key with restricted public grants. | Public anon JWT. |
| `SUPABASE_SERVICE_ROLE_KEY` | Administrative / Bootstrap | Privileged service-role JWT required strictly for platform bootstrap and break-glass operations. | Injected out-of-band; never committed. |
| `LOCAL_MOCK_KMS_SECRET` | Cryptographic Unit Tests | 64-character hexadecimal string (32 bytes) used by `LocalMockKmsProvider` for AES-256-GCM envelope encryption. | Ephemeral test fixture key. |
| `NODE_ENV` | Global Runtime | Node environment flag (`test`, `development`, `production`). | Non-sensitive configuration token. |

### 4.3 Disposable Database Safety Guards (`test/helpers/db.ts`)

In accordance with Phase 2A security requirement F-09, the test connection pool implements non-bypassable programmatic guards:

1. **Exact Hostname Loopback Guard**: Rejects any host other than `localhost`, `127.0.0.1`, `::1`, or `[::1]`. Prohibits deceptive hostnames (e.g., `localhost.attacker.com`).
2. **Cloud Indicator Blacklist**: Rejects URLs containing `supabase.co`, `neon.tech`, `aws`, `pooler`, `staging`, `prod`, or `production`.
3. **Disposable Database Name Guard**: The database name must strictly begin with `stayhub_test_disposable`.
4. **Least-Privilege Test User Guard**: The connection user must strictly be `stayhub_test_runner`. The generic `postgres` superuser account is rejected.
5. **System Privilege Prohibition**: Explicitly queries `pg_roles` to verify that `rolsuper = false`, `rolcreatedb = false`, `rolcreaterole = false`, and `rolbypassrls = false`.
6. **Cycle-Safe Recursive Role Inheritance Guard**: Traverses `pg_auth_members` recursively to ensure `stayhub_test_runner` does not transitively inherit excessive privileges from any parent group role.

### 4.4 Authoritative Disposable Database Snapshot, Rollback, and Recovery Procedures
*(Documented technical protocol only — NO databases, connections, or snapshots are executed during Gate G1)*

> [!IMPORTANT]
> **TOP-LEVEL AUTOCOMMIT DDL & CLIENT-SIDE IDENTIFIER QUOTING SPECIFICATION**:
> In PostgreSQL, `CREATE DATABASE` and `DROP DATABASE` are top-level administrative commands that **cannot** execute inside a transaction block (`BEGIN ... COMMIT`), inside an anonymous procedural block (`DO $$ ... $$`), inside a PL/pgSQL function or procedure, or via PL/pgSQL `EXECUTE format(...)`. Attempting to execute them within a transaction or PL/pgSQL procedural block triggers immediate PostgreSQL engine exceptions (`ERROR: CREATE DATABASE cannot run inside a transaction block` or `ERROR: DROP DATABASE cannot be executed within a pipeline or transaction block`).
> 
> Furthermore, the PostgreSQL frontend/backend protocol establishes a fundamental architectural separation between **SQL identifiers** and **SQL values**:
>
> A. **SQL Identifiers (DDL Construction)**:
> - Examples: Database names in DDL (`CREATE DATABASE`, `DROP DATABASE`, `ALTER DATABASE`), schema names, and database object identifiers.
> - **Protocol Boundary**: PostgreSQL does **not** permit database identifiers in DDL statements to be passed as ordinary positional value parameters (`$1`, `$2`, `:param`). DDL statements require valid SQL identifiers that must be syntactically incorporated into the statement string.
> - **Mandatory Protection**: Identifiers must be strictly validated against approved naming allowlists (regex: `^[a-zA-Z0-9_]+$`) and safely composed using the database driver's trusted client-side identifier-quoting API (e.g., `quoteIdentifier(name)` or driver `client.escapeIdentifier(name)`). Note that PostgreSQL server-side `format('%I', ...)` is an engine function for server-side SQL/PL/pgSQL blocks and is **not** a client-side driver API; client-side DDL composition must strictly use the client library's identifier-quoting functions. Ordinary scalar values must **never** be passed via identifier quoting or string concatenation, but must be passed exclusively via native wire-protocol parameter binding (`$1, $2`).
>
> B. **SQL Values (DML & Catalog Query Parameter Binding)**:
> - Examples: `datname` filter strings in `WHERE datname = $1`, role name strings passed to catalog functions (e.g., `has_database_privilege($1, $2, 'CONNECT')`), and state filters.
> - **Protocol Boundary**: Ordinary scalar values must **never** be passed through `quoteIdentifier(...)` or interpolated as raw strings into SQL statements. They must be transmitted strictly through the driver's native parameter-binding API (using native PostgreSQL positional `$1, $2` wire-protocol parameters or client-supported parameter bindings).
>
> C. **Pseudocode Placeholder Notation & Driver Independence**:
> - In the technical sequence below, notation such as `$1 (target_db)` or pseudocode variable bindings `[param: target_db_value]` represent scalar values passed to the driver's parameter-binding API.
> - Notation such as `quoteIdentifier(targetDatabase)` represents client-side identifier composition for DDL commands.
> - Colons (`:target_db`) must **not** be construed as native PostgreSQL parameter syntax (native PostgreSQL wire protocol uses positional `$1, $2` parameters); the specific parameter-binding syntax depends on the client driver selected in subsequent implementation phases.
>
> Therefore, administrative cluster DDL must satisfy the following architectural rules:
> 1. **Top-Level Autocommit Execution**: All administrative DDL commands (`CREATE DATABASE`, `DROP DATABASE`, `ALTER DATABASE`) must be transmitted through the dedicated maintenance client operating in top-level `autocommit` mode, strictly outside transaction blocks, DO blocks, and PL/pgSQL routines.
> 2. **Client-Side Identifier Quoting for DDL**: Database identifiers in DDL statements must be safely validated and quoted prior to transmission using a trusted client-side identifier-quoting API (e.g., `quoteIdentifier(name)`). Ordinary value parameters must **never** be substituted for DDL identifiers.
> 3. **Native Parameter Binding for Query Values**: All catalog and session inspection queries must supply scalar filter values exclusively through native parameter binding. Ordinary scalar values must **never** be passed through `quoteIdentifier(...)`.
> 4. **Implementation Selection Deferred**: The exact client-side driver and parameter-binding library will be selected and validated during an independently authorized implementation phase. No dependencies or implementation libraries are introduced or modified during Gate G1.
>
> **Authoritative Client-Side Top-Level DDL Pseudocode Pattern**:
> ```text
> // Safe client-side identifier quotation and top-level execution
> sql = "CREATE DATABASE " + quoteIdentifier(newDatabase)
>       + " WITH OWNER " + quoteIdentifier(expectedOwner)
>       + " TEMPLATE " + quoteIdentifier(sourceDatabase)
>       + " ALLOW_CONNECTIONS false"
> maintenanceClient.executeTopLevel(sql)
>
> sql = "DROP DATABASE IF EXISTS " + quoteIdentifier(targetDatabase)
> maintenanceClient.executeTopLevel(sql)
>
> sql = "ALTER DATABASE " + quoteIdentifier(targetDatabase)
>       + " WITH ALLOW_CONNECTIONS " + (allowConn ? "true" : "false")
> maintenanceClient.executeTopLevel(sql)
> ```
> The constant `expectedOwner = "stayhub_maintenance_admin"` specifies the exact, approved database owner.
> The maintenance principal executing cluster administrative DDL must:
> - Possess the required `CREATEDB` authority without granting it to `stayhub_test_runner`.
> - Be capable of issuing `SET ROLE stayhub_maintenance_admin` if the executing principal/role differs from the designated owner.
> - Never rely on an implicit default database owner.

To enable deterministic test resets and fast recovery during Gate G3/G4 execution, the following single authoritative protocol is defined:

#### 1. Dedicated Maintenance Connection & Role Privilege Architecture
- **Dedicated Administrative Maintenance Connection**: All cluster-level database administration commands (`CREATE DATABASE ... TEMPLATE`, `DROP DATABASE`, and `ALTER DATABASE`) must execute over a separate, dedicated administrative maintenance connection established to the default system maintenance database (`dbname=postgres` or `dbname=template1`).
- **Strict Decoupling Invariant**: The maintenance connection must **NEVER** connect to the source template database (`stayhub_test_disposable_master` or `stayhub_test_disposable_snap_*`) nor to the destination database (`stayhub_test_disposable_active`).
- **Autocommit Enforcement**: PostgreSQL strictly prohibits cluster-level database creation and deletion commands inside transaction blocks (`ERROR: CREATE/DROP DATABASE cannot run inside a transaction block`). The maintenance client must strictly run in `autocommit` mode (outside `BEGIN ... COMMIT` blocks).

##### Maintenance Role Capability & Privilege Design (Distinguishing Ownership, Visibility, and Termination)
Executing session inspection and backend termination via the maintenance principal (`stayhub_maintenance_admin`) requires distinct, explicitly analyzed privileges that are **not** conferred by database ownership or `CREATEDB` authority alone:

A. **Database Ownership and `CREATEDB` Boundary**:
   - `CREATEDB` authority permits a principal to create and clone databases.
   - Database ownership (`datdba`) confers object-level control within that database once created.
   - **Critical Distinction**: Neither `CREATEDB` nor database ownership provides cluster-level visibility into sessions of other roles in `pg_stat_activity`, nor does it permit calling `pg_terminate_backend(pid)` against backends owned by distinct roles.

B. **Session Visibility in `pg_stat_activity`**:
   - By default in PostgreSQL, non-superuser roles querying `pg_stat_activity` can only view details of their own active backends; columns for sessions owned by other roles appear as `<insufficient privilege>` or empty.
   - To inspect and classify all active backends on the target database, `stayhub_maintenance_admin` requires appropriate visibility.
   - **Evaluated Least-Privilege Model**: PostgreSQL provides the built-in default role `pg_read_all_stats` (or `pg_monitor`), which grants cluster-wide read-only visibility into server activity and statistics without granting modification, termination, or superuser rights. Alternatively, direct role membership in the target test role provides visibility into that specific role's sessions.

C. **Session Termination Authorization for `pg_terminate_backend`**:
   - Under PostgreSQL security rules, `pg_terminate_backend(pid)` is authorized if the executing role:
     1. Is a PostgreSQL superuser (strictly rejected under least-privilege principles), OR
     2. Is a member of the built-in default role `pg_signal_backend`, OR
     3. Is a member of the role whose backend is being signaled/terminated.
   - **Narrowest Practical Least-Privilege Model**:
     - The test runner role `stayhub_test_runner` is a dedicated, fully isolated harness role with **zero** application-level privileges, zero elevated permissions, and zero authority over other roles.
     - Granting `stayhub_maintenance_admin` direct membership in `stayhub_test_runner` (`GRANT stayhub_test_runner TO stayhub_maintenance_admin;`) enables the maintenance principal to terminate sessions owned by `stayhub_test_runner` specifically.
     - **Sufficiency & Isolation Justification**: Because PostgreSQL permits a role to signal backends owned by itself or by any role of which it is a direct or indirect member, this role-membership model confers exact termination authority over the test harness sessions without granting cluster-wide termination capabilities.
     - **Alternative Evaluation (`pg_signal_backend`)**: The built-in role `pg_signal_backend` confers cluster-wide termination authority over *all* non-superuser backends across all databases. While functional in a dedicated single-tenant disposable test container, role membership in `stayhub_test_runner` is strictly narrower and adheres more tightly to least-privilege isolation.
   - **Strict Prohibitions**:
     - `stayhub_test_runner` must **NEVER** be granted superuser privileges under any circumstances.
     - Application roles must **NEVER** receive termination or administrative privileges.

D. **Mandatory Preflight Privilege & Capability Checks**:
   Before any pre-operation isolation or termination procedure is executed, the test harness must execute explicit preflight checks through the dedicated maintenance connection:
   1. *Visibility Preflight Check*: Query `pg_stat_activity` for active test-runner backends to confirm that `usename`, `client_addr`, `application_name`, `backend_start`, and `state` are visible and not masked by `<insufficient privilege>`.
   2. *Termination Authority Preflight Check*: Verify that `stayhub_maintenance_admin` possesses verified membership in `stayhub_test_runner` (or in `pg_signal_backend` if formally approved):
      ```sql
      SELECT pg_has_role('stayhub_maintenance_admin', 'stayhub_test_runner', 'MEMBER') AS has_termination_authority;
      ```
   If either preflight check returns `false`, the harness must halt immediately and fail closed.

E. **Governance & Pre-G2 Review Requirement**:
   - The precise grant model (`stayhub_test_runner` role membership vs `pg_signal_backend`) must be formally reviewed and confirmed against the pinned PostgreSQL version and the container role provisioning specification prior to Gate G2 authorization.
   - **Strict Gate G1 Boundary**: No `GRANT` statements, role creation, or database connections shall be executed during Gate G1.

#### 2. Reconnection Prevention & Pre-Operation Connection Audit Sequence
To prevent race conditions where new clients connect during active session termination, **new connections must be prevented before existing sessions are inspected and classified**.

Every target database (`:target_db`) undergoing a destructive drop or cloning operation must execute the following authoritative 12-step recovery and lifecycle sequence:

```mermaid
flowchart TD
    Step1[1. Capture original datallowconn policy from pg_database] --> Step2[2. Prevent new connections: ALTER DATABASE target WITH ALLOW_CONNECTIONS false]
    Step2 --> Step3[3. Inspect active sessions on target via pg_stat_activity]
    Step3 --> Step4{4. Classify each session against strict Allowlist}
    Step4 -- Any Session Outside Allowlist --> Step5A[Log allowlisted diagnostic metadata - DO NOT Terminate]
    Step5A --> Step5B[Trigger RECOVERY_ISOLATION_BREACH_ABORT - Halt and Escalate]
    Step4 -- All Sessions Verified Allowlisted --> Step6[6. Terminate authorized backends via pg_terminate_backend]
    Step6 --> Step7{7. Any terminate result == false?}
    Step7 -- YES --> Step7Fail[Treat as Isolation Failure - Abort and Escalate]
    Step7 -- NO All TRUE --> Step8{8. Poll lingering_connections == 0? 500ms intervals, max 5.0s}
    Step8 -- Timeout > 5s --> Step8Fail[Trigger RECOVERY_ISOLATION_BREACH_ABORT - Keep Disabled and Escalate]
    Step8 -- Confirmed Exactly 0 Sessions --> Step10[10. Recreate DB with ALLOW_CONNECTIONS false & Grant Minimal Privileges]
    Step10 --> Step11[11. Restore captured policy on original source/master template ONLY (subject to all 5 conditions) - Snapshot Permanently Disabled]
    Step11 --> Step12A{12A. Gate-Aware Readiness Audit: Owner, 3-part Privileges & datallowconn == false}
    Step12A -- Readiness Audit Failed --> Step12Fail[Leave Connection-Disabled, Verify & Escalate]
    Step12A -- Audit Passed & Explicit G3/G4 Gate Approval --> Step12B[12B. Gate-Aware Activation: ALTER DATABASE active WITH ALLOW_CONNECTIONS true]
    Step12B --> Step12C[12C. Post-Operation Lifecycle: Return to ALLOW_CONNECTIONS false & Verify]
```

##### Step 1: Capture Original Connection Policy
Query `pg_database` to record whether the database originally allowed connections:
```sql
SELECT datallowconn FROM pg_database WHERE datname = $1;
-- Bound parameter: $1 = target_db (string scalar value)
```

##### Step 2: Prevent Incoming Reconnections
Disallow new connections immediately from the maintenance session using top-level autocommit execution with client-side identifier quoting:
```text
sql = "ALTER DATABASE " + quoteIdentifier(targetDatabase) + " WITH ALLOW_CONNECTIONS false"
maintenanceClient.executeTopLevel(sql)
```
*Pre-Operation Isolation Failure Handling*: If this command fails, execution must halt immediately. The connection state must be recorded as `UNVERIFIED / UNKNOWN`; the harness must not proceed with destructive operations, session inspection, or claim isolation. The harness must query `pg_database.datallowconn` through the dedicated maintenance connection. If needed, it may attempt a separate top-level fail-closed `ALTER DATABASE` statement and verify the result. If a disabled state cannot be positively established by catalog query, the lifecycle stops and escalates immediately. An unverified database must never be described as safely isolated.

##### Step 3: Inspect Active Sessions (Safe Metadata Only — Zero Query Text)
Query active backends without inspecting sensitive query content:
```sql
SELECT pid, usename, client_addr, application_name, backend_start, state
FROM pg_stat_activity
WHERE datname = $1 AND pid <> pg_backend_pid();
-- Bound parameter: $1 = target_db (string scalar value)
```

##### Step 4 & 5: Narrow Session Classification Allowlist & Isolation Breach Handling
Each active session row must be evaluated against the following strict allowlist:
- **`usename`**: Must strictly equal `'stayhub_test_runner'`.
- **`client_addr`**: Must strictly equal `'127.0.0.1'`, `'::1'`, or be `NULL` (local Unix domain socket). Any routable external IP address immediately fails.
- **`application_name`**: Must strictly equal `'stayhub_test_harness'`.
- *Client-Controlled Limitation Note*: The application name is client-controlled and serves only as an additional classification filter, not an authentication or process-identity guarantee.
- *Missing or Ambiguous Fields*: If any classification field is missing, null (outside `client_addr` domain socket), or unrecognized, the test harness must **fail closed**.

**Breach Handling Protocol (Step 5):**
If any session falls outside the allowlist:
1. The test harness must **NEVER** automatically terminate the unknown session.
2. The test harness must **NEVER** proceed with the planned clone, drop, or reset.
3. Record only allowlisted diagnostic metadata (PID, database name, username, client address, application name, backend start time, state) to `test-evidence/phase2b/runtime/logs/isolation-breach.log`.
4. Trigger `RECOVERY_ISOLATION_BREACH_ABORT`.
5. Halt execution and escalate immediately for human forensic review. Leave the target database locked (`ALLOW_CONNECTIONS false`) to prevent evidence tampering.

##### Step 6 & 7: Terminate Only Authorized Sessions via Independent Allowlist Revalidation
Issue termination signals strictly to verified sessions by independently and explicitly revalidating the documented session allowlist inside the termination SQL itself:
```sql
SELECT pid, pg_terminate_backend(pid) AS terminated
FROM pg_stat_activity
WHERE datname = $1
  AND pid <> pg_backend_pid()
  AND usename = 'stayhub_test_runner'
  AND (client_addr IN ('127.0.0.1'::inet, '::1'::inet) OR client_addr IS NULL)
  AND application_name = 'stayhub_test_harness';
-- Bound parameter: $1 = target_db (string scalar value)
```
*Mandatory Prior Classification & Dual-Layer Enforcement Invariant:*
1. **Prior Classification Remains Mandatory**: The pre-termination inspection and classification steps (Steps 3, 4, and 5) remain strictly mandatory. The termination query must **NEVER** be used as a shortcut or substitute for classification. Any session detected with unknown, missing, or ambiguous metadata in Step 3/4 immediately triggers `RECOVERY_ISOLATION_BREACH_ABORT`, halting the lifecycle before Step 6 is ever reached.
2. **Independent SQL Revalidation**: Step 6 acts as an independent, secondary defense-in-depth gate. The SQL query explicitly re-evaluates all five mandatory allowlist predicates (`datname`, `pid <> self`, `usename = 'stayhub_test_runner'`, loopback IP / local Unix socket, and `application_name = 'stayhub_test_harness'`). The SQL query will physically **NEVER** terminate any session that does not satisfy every required condition.
3. *Failure Assertion (Step 7):* If any returned row has `terminated = false`, or if the count of terminated sessions does not account for all allowlisted sessions observed in Step 3, the harness must treat this as a **failed isolation operation**. It must not proceed with destructive operations, must keep the database connection-disabled, must log the failure to `isolation-breach.log`, and must escalate immediately.

##### Step 8 & 9: Polling Interval, Timeout, and Zero Connection Requirement
The maintenance connection polls for remaining sessions using a **500 ms polling interval** up to a maximum **5.0-second timeout** (10 poll cycles):
```sql
SELECT count(*) AS lingering_connections
FROM pg_stat_activity
WHERE datname = $1 AND pid <> pg_backend_pid();
-- Bound parameter: $1 = target_db (string scalar value)
```
*Requirement (Step 9):* Exactly zero connections (`lingering_connections === 0`) must remain. If any connection persists past 5.0 seconds, abort under `RECOVERY_ISOLATION_BREACH_ABORT` and keep the database disabled.

##### Step 10: Perform Planned Operation (Creation with Explicit Owner, Inherent Reconnection Prevention & PUBLIC Revocation)
All cluster-level operations are issued as single top-level autocommit statements over the dedicated maintenance client using client-side identifier quoting:
- **Snapshot Creation**:
  ```text
  sql = "CREATE DATABASE " + quoteIdentifier(snapshotDatabase)
        + " WITH OWNER " + quoteIdentifier(expectedOwner)
        + " TEMPLATE " + quoteIdentifier(sourceDatabase)
        + " ALLOW_CONNECTIONS false"
  maintenanceClient.executeTopLevel(sql)
  ```
- **Reset / Rollback (Active Database Recreation)**:
  ```text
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
  *Owner, Privilege and Role Quoting Specification*:
  - **Explicit Database Owner**: The constant `expectedOwner = "stayhub_maintenance_admin"` specifies the exact, approved database owner. Every database creation statement must include `WITH OWNER "stayhub_maintenance_admin"`. The maintenance principal must have `CREATEDB` authority (without granting it to `stayhub_test_runner`), be capable of issuing `SET ROLE stayhub_maintenance_admin` if required, and never rely on an implicit default owner.
  - **Revoke Default PUBLIC Privileges**: PostgreSQL automatically grants `CONNECT` and `TEMPORARY` privileges to `PUBLIC` by default on all newly created databases. Do not assume that granting privileges to `stayhub_test_runner` removes default `PUBLIC` access. The harness must execute an explicit top-level `REVOKE CONNECT, TEMPORARY ON DATABASE ... FROM PUBLIC` before connections are enabled.
  - **Justified Grantee Privileges**: Blanket `GRANT ALL` is strictly prohibited. The approved test-harness design explicitly requires and justifies only three database-level privileges:
    - `CONNECT`: Required for the test runner session (`stayhub_test_runner`) to connect during authorized gate execution.
    - `CREATE`: Required to create test schemas, temporary migration objects, and trusted extensions that PostgreSQL explicitly permits a non-superuser with database `CREATE` privilege to install.
      *Precise Extension Inspection & Privilege Decision Procedure (G1-01, G1-02)*:
      Do not silently assume an extension is trusted merely because it is present or available. PostgreSQL's `pg_available_extensions` view does **not** contain a `trusted` column. To accurately determine installation privilege requirements under PostgreSQL 15/16 semantics, the test harness and DBA must query `pg_available_extension_versions`:
      ```sql
      SELECT name, version, installed, superuser, trusted
      FROM pg_available_extension_versions
      WHERE name = $1 AND version = $2;
      -- Bound parameters: $1 = extension_name, $2 = extension_version
      ```
      Every candidate extension must be evaluated using the following rigorous 5-step decision procedure implementing exact PostgreSQL 15/16 extension privilege rules:
      1. **Inspect Exact Identity**: Identify the exact extension name and specific version requested by migrations.
      2. **Inspect Catalog Properties**: Query `pg_available_extension_versions` to inspect its applicable fields, specifically verifying `trusted` (boolean) and `superuser` (boolean).
      3. **Evaluate Installation Privilege Requirements (PostgreSQL 15/16 Semantics)**:
         - **`trusted = true`**: Under PostgreSQL 13+, a setting of `trusted = true` permits a non-superuser possessing database `CREATE` privilege to install the extension, even if `superuser = true` is set in its control file. In this case, the extension installation script executes with the privileges of the bootstrap superuser, enabling safe non-superuser installation by roles with database `CREATE` authority (such as `pgcrypto` or `uuid-ossp` when marked trusted).
         - **`superuser = false`**: When `superuser = false`, the `trusted` property is irrelevant because the extension mechanism itself does not require superuser privileges. However, the installation script's required privileges must be carefully reviewed to ensure the installing role has sufficient object-creation permissions (e.g., schema creation, function creation).
         - **`superuser = true` AND `trusted = false`**: When an extension has `superuser = true` and `trusted = false`, a genuine database superuser is strictly required to install it.
      4. **Role Authority Boundary & Superuser Isolation**:
         - Do **not** assume `stayhub_maintenance_admin` has superuser privileges. In the StayHub least-privilege architecture, `stayhub_maintenance_admin` possesses `CREATEDB` and role membership, but is strictly **not** a superuser (`SUPERUSER = false`).
         - If any candidate extension is genuinely superuser-only (`superuser = true` and `trusted = false`), neither `stayhub_test_runner` nor `stayhub_maintenance_admin` may install it. Such extensions require a separately authorized administrative superuser/DBA procedure to pre-install the extension in the template prior to test execution.
         - Under no circumstances are `SUPERUSER`, `CREATEDB`, `CREATEROLE`, or `BYPASSRLS` privileges granted to `stayhub_test_runner`.
      5. **Document Additional Privileges & Script Review**: Document the exact installation script review findings, schema requirements, relocatability, and any pre-installation steps required for that particular extension and version.
    - `TEMPORARY`: Required to create temporary tables and session-scoped staging tables used by integration tests.
  - **Quoted Constants**: Both `expectedOwner` and `testRunnerRole = "stayhub_test_runner"` are fixed, validated constants quoted consistently via `quoteIdentifier(...)`.

##### Step 11: Retained-Template Restoration Policy (3-Entity Taxonomy & Strict Criteria)
The test harness explicitly differentiates three distinct database entities during the cloning and teardown lifecycle:
1. **Original Source/Master Template Database (`stayhub_test_disposable_master`)**: The immutable source baseline template.
2. **Destination Disposable Database (`stayhub_test_disposable_active`)**: The ephemeral active database utilized for migrations and tests.
3. **Retained Snapshot Template (`stayhub_test_disposable_snap_*`)**: Point-in-time snapshot template retained for deterministic resets.

*Restoration Rules by Entity Type (G1-06)*:
A. **Original Source/Master Template (`stayhub_test_disposable_master`) Restoration Criteria**:
   The original master template database may ONLY be restored to its captured original `ALLOW_CONNECTIONS` setting when ALL five of the following conditions are strictly satisfied:
   1. *Original Policy Captured*: The original `datallowconn` setting was successfully captured and recorded in Step 1.
   2. *Outcome Positively Understood*: The actual outcome of the operation (whether successful completion or cleanly aborted failure) is definitively verified and understood without ambiguity.
   3. *No Isolation Breach*: Zero isolation breaches or non-allowlisted sessions occurred during the operation.
   4. *Zero Lingering Sessions*: Active session inspection confirms exactly zero remaining sessions on the master template (`lingering_connections === 0`).
   5. *All Preflight & Integrity Checks Passed*: All diagnostic and catalog integrity checks passed.
   Only upon meeting all five criteria, the maintenance client issues:
   ```text
   sql = "ALTER DATABASE " + quoteIdentifier(masterTemplateDatabase)
         + " WITH ALLOW_CONNECTIONS " + (origAllowConn ? "true" : "false")
   maintenanceClient.executeTopLevel(sql)
   ```

B. **Permanent Connection Protection for Snapshot Templates (`stayhub_test_disposable_snap_*`)**:
   - The retained snapshot template is a point-in-time restore source. It must remain **permanently connection-disabled** (`ALLOW_CONNECTIONS false`).
   - Under **NO** circumstances shall `ALLOW_CONNECTIONS` ever be restored or set to `true` on any snapshot template named `stayhub_test_disposable_snap_*`.

C. **Ambiguous Outcome Fail-Closed Protocol**:
   - If the outcome of a `CREATE DATABASE ... TEMPLATE` or `DROP DATABASE` operation is ambiguous, unconfirmed, or interrupted, the harness must **preserve the fail-closed state**.
   - It must record the state as **`UNKNOWN / UNVERIFIED`** and escalate immediately to administrative triage rather than attempting an uncertain or premature policy restoration.

##### Step 12: Gate-Aware Readiness Verification & Dedicated Activation Protocol
Prior to permitting connections to the newly recreated local disposable active database, the test harness executes a dedicated readiness verification sequence over the maintenance client. Activation is strictly gate-aware and governed by explicit gate boundaries:

1. **Gate Governance & Activation Preconditions**:
   - **Gate G2 Provisioning Baseline**: The newly created database is provisioned under strict isolation and remains `ALLOW_CONNECTIONS false`. Gate G2 provides infrastructure only and authorizes zero application or migration connections.
   - **Gate G3 Migration Replay Activation**: The database may be enabled (`ALLOW_CONNECTIONS true`) ONLY after separate, explicit user authorization for Gate G3 has been granted AND pre-replay readiness verification has succeeded.
   - **Gate G4 Automated Test Activation**: The database may be enabled (`ALLOW_CONNECTIONS true`) ONLY after all Gate G3 migration requirements are complete, verified, and separate explicit user authorization for Gate G4 has been granted.
   - **No Implied Gate Approval**: Readiness check success or successful database creation **never** implies gate approval. Each gate transition requires independent user authorization.
   - **G5 and G6 Boundary**: Gate G5 (Hosted/Staging) and Gate G6 (Production) remain strictly separate, locked, and unauthorized.

2. **Database Identity & Exact Ownership Verification**:
   Verify intended database owner separately from grantee privileges. State the exact expected owner and role identity; do not assume that a successful GRANT establishes ownership:
   ```sql
   SELECT d.datname, r.rolname AS owner_name
   FROM pg_database d
   JOIN pg_roles r ON d.datdba = r.oid
   WHERE d.datname = $1;
   -- Bound parameter: $1 = active_db (string scalar value)
   ```
   *Strict Ownership Assertions*:
   - Expected Owner: `owner_name === 'stayhub_maintenance_admin'` exactly.
   - Expected Grantee: `testRunnerRole = 'stayhub_test_runner'`.
   - Verification Invariant: The test runner role `stayhub_test_runner` must **NEVER** be the database owner (`owner_name !== 'stayhub_test_runner'`) and must possess NO administrative privileges (`rolsuper = false`, `rolcreatedb = false`, `rolcreaterole = false`, `rolbypassrls = false`), verified recursively across `pg_auth_members`. A successful GRANT grants operational access but does NOT confer ownership.

3. **Discrete Database Privilege Verification**:
   Query `has_database_privilege` via the maintenance client using three separate checks. Passing comma-separated privilege strings to `has_database_privilege` is invalid:
   ```sql
   SELECT
     has_database_privilege($1, $2, 'CONNECT') AS can_connect,
     has_database_privilege($1, $2, 'CREATE') AS can_create,
     has_database_privilege($1, $2, 'TEMPORARY') AS can_create_temporary;
   -- Bound parameters: $1 = test_runner_role ('stayhub_test_runner'), $2 = active_db
   ```
   *Discrete Readiness Assertion*:
   - `can_connect === true`
   - `can_create === true`
   - `can_create_temporary === true`
   Every privilege must be verified separately; if any single check returns `false`, activation is aborted.

4. **PUBLIC Privilege Revocation Verification**:
   Verify that default PostgreSQL `PUBLIC` access was positively stripped:
   ```sql
   SELECT
     has_database_privilege('public', $1, 'CONNECT') AS public_can_connect,
     has_database_privilege('public', $1, 'TEMPORARY') AS public_can_temp;
   -- Bound parameter: $1 = active_db (string scalar value)
   ```
   *Discrete PUBLIC Assertion*:
   - `public_can_connect === false`
   - `public_can_temp === false`
   *Privilege Inquiry Function Invariant*: In the `has_database_privilege()` inquiry function, PostgreSQL requires the lowercase string literal `'public'` to select PostgreSQL's PUBLIC pseudo-role, whereas SQL `REVOKE` statements use the unquoted SQL keyword `PUBLIC`. Both `CONNECT` and `TEMPORARY` checks consistently pass lowercase `'public'`.
   If `PUBLIC` retains either privilege, the harness must fail closed immediately.

5. **Effective Access Audit (No Unexpected Role Grants)**:
   Query `pg_roles` to verify that no unexpected direct or inherited role has effective `CONNECT` access:
   ```sql
   SELECT r.rolname
   FROM pg_roles r
   WHERE has_database_privilege(r.rolname, $1, 'CONNECT')
     AND r.rolname NOT IN ('stayhub_maintenance_admin', 'stayhub_test_runner', 'postgres');
   -- Bound parameter: $1 = active_db (string scalar value)
   ```
   *Assertion*: Exactly 0 rows returned. Any unexpected role with access immediately fails activation.

6. **Verification of Connection-Disabled State During Preparation**:
   Explicitly verify that `datallowconn` remained strictly `false` throughout creation and privilege assignment:
   ```sql
   SELECT datallowconn FROM pg_database WHERE datname = $1;
   -- Bound parameter: $1 = active_db (string scalar value)
   ```
   *Assertion*: `datallowconn === false`. If `datallowconn` is unexpectedly `true` prior to explicit activation, the test harness must fail closed immediately.

7. **Separate Final Activation Execution**:
   Only after the database has passed all identity, ownership, privilege, PUBLIC revocation, and effective access checks, and is explicitly designated for authorized Gate G3 or Gate G4 execution, the maintenance client issues the top-level activation command:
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
      WHERE datname = $1 AND pid <> pg_backend_pid();
      -- Bound parameter: $1 = target_db (string scalar value)
      ```
   4. Classify every remaining session using the established narrow allowlist (`usename = 'stayhub_test_runner'`, loopback IP / Unix socket, `application_name = 'stayhub_test_harness'`).
   5. Never terminate an unknown or unauthorized session.
   6. Terminate only explicitly authorized test-runner sessions using the identical independently enforced allowlist termination query:
      ```sql
      SELECT pid, pg_terminate_backend(pid) AS terminated
      FROM pg_stat_activity
      WHERE datname = $1
        AND pid <> pg_backend_pid()
        AND usename = 'stayhub_test_runner'
        AND (client_addr IN ('127.0.0.1'::inet, '::1'::inet) OR client_addr IS NULL)
        AND application_name = 'stayhub_test_harness';
      -- Bound parameter: $1 = target_db (string scalar value)
      ```
   7. Poll until zero remaining sessions are verified, using bounded polling policy (500 ms intervals, max 5.0s).
   8. If an unknown session, termination failure, or timeout occurs, retain the disabled connection policy (`ALLOW_CONNECTIONS false`), stop subsequent operations, and escalate.

9. **Indeterminate Activation Recovery Protocol**:
   For any ambiguous, timed-out, or unconfirmed activation result (`ALTER DATABASE active WITH ALLOW_CONNECTIONS true`):
   1. Query `datallowconn` using the dedicated maintenance connection.
   2. If `true`, issue top-level `ALTER DATABASE active WITH ALLOW_CONNECTIONS false` immediately.
   3. Verify the disabled state: query `datallowconn` to confirm it is now `false`.
   4. Inspect and classify any sessions that might have connected during the ambiguous interval via `pg_stat_activity`.
   5. Terminate only authorized test-runner sessions using the independently enforced allowlist termination query (revalidating target db, not self, test runner role, loopback/null client address, and test harness application name).
   6. Escalate any unauthorized session or unresolved connection immediately for forensic review.
   7. Do not proceed with G3/G4 work after an activation failure.
   8. The harness must **never** claim a verified fail-closed state without both catalog confirmation (`datallowconn = false`) and session-isolation confirmation (zero sessions).

#### 3. Authoritative Recovery Decision Table
The following matrix governs exact system action, connection policy state, and logging requirements across every potential execution and failure path.

*Verification Status Classification Invariant (G1-05)*:
- **Default Failure State**: The default state on any failure, interruption, or unverified recovery path is strictly **`UNKNOWN / UNVERIFIED`**.
- **Conditions for `DISABLED / VERIFIED`**: A target database may be recorded as **`DISABLED / VERIFIED`** ONLY after both of the following conditions have been independently and positively confirmed via catalog and activity queries for that specific database:
  1. `pg_database.datallowconn = false` confirmed for that specific database.
  2. Active session count from `pg_stat_activity` is confirmed to be exactly 0 (`lingering_connections === 0`).
- **Restoration State Distinction (`RESTORED / VERIFIED`)**: If the original source/master template is restored to `ALLOW_CONNECTIONS true` (having met all five mandatory restoration conditions), it must **never** be labeled `DISABLED / VERIFIED`. It must be recorded under an explicit, separate **`RESTORED / VERIFIED (ALLOW_CONNECTIONS true)`** state with its actual setting verified and recorded. If its captured setting was `ALLOW_CONNECTIONS false`, it is recorded as **`RESTORED / VERIFIED (ALLOW_CONNECTIONS false)`** only when both `datallowconn = false` and 0 sessions are confirmed.
- If either condition cannot be completed, verified, or confirmed, the database state must strictly remain **`UNKNOWN / UNVERIFIED`**. An assumed, cached, or previously observed disabled state must **never** be treated as current verification.

| Lifecycle Phase / Failure Event | Immediate Action | Database Connection State | Diagnostic Logging Action | Escalation Status |
| :--- | :--- | :--- | :--- | :--- |
| **Failure to read original `datallowconn`** | Halt operation immediately. Do not alter database. | **UNKNOWN / UNVERIFIED** (Original state unconfirmed) | Log error to `db-recovery.log` | Escalate for maintenance connection review. |
| **Failure to apply `ALLOW_CONNECTIONS false` on pre-operation isolation** | Halt lifecycle immediately. Do not proceed with destructive operations, session inspection, or claim isolation. Query `pg_database.datallowconn` through dedicated maintenance connection; if needed, attempt separate top-level fail-closed `ALTER DATABASE` statement and verify result. If disabled state cannot be positively established, stop and escalate. Never describe an unverified database as safely isolated. | **UNKNOWN / UNVERIFIED** (Never claim isolated) | Log DDL failure, catalog query result, and unverified connection state to `db-recovery.log` | Escalate for maintenance connection and privilege review; halt lifecycle. |
| **Failure to query or classify sessions** | Abort operation immediately. Fail closed. Cannot verify session clearance. | **UNKNOWN / UNVERIFIED** (Sessions unclassified) | Log query exception to `isolation-breach.log` | Escalate; database remains connection-disabled. |
| **Detection of unauthorized / unknown session** | Do NOT terminate session. Halt clone/drop immediately. Isolation breached. | **UNKNOWN / UNVERIFIED** (Breached / Halt) | Log allowlisted session metadata (no query text) to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate for forensic investigation. |
| **`pg_terminate_backend` returns `false` or un-terminated session exists** | Abort destructive operation immediately. Fail closed. The termination query independently revalidates all allowlist predicates (target db, not own PID, usename = 'stayhub_test_runner', client_addr loopback/null, application_name = 'stayhub_test_harness'). If any session fails predicate check or returns false, abort. Sessions remain. | **UNKNOWN / UNVERIFIED** (Termination Incomplete) | Log failed PID, backend state, and predicate mismatch to `isolation-breach.log` | Treat as isolation failure; escalate immediately. |
| **Polling timeout (`lingering_connections > 0` after 5s)** | Abort destructive operation immediately. Fail closed. Lingering sessions active. | **UNKNOWN / UNVERIFIED** (Sessions Persisting) | Log lingering count and session metadata to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate immediately. |
| **Failure during `CREATE TEMPLATE` or `DROP` (post-isolation)** | Abort cluster operation. Apply 3-entity taxonomy (G1-06): (1) Master template (`stayhub_test_disposable_master`) restored ONLY if all 5 conditions met; (2) Retained snapshot template `stayhub_test_disposable_snap_*` remains PERMANENTLY connection-disabled; (3) Destination active database dropped or left disabled; (4) If outcome ambiguous, preserve fail-closed state, record UNKNOWN / UNVERIFIED, and escalate. | **Master Template**: **RESTORED / VERIFIED** (with captured setting recorded, e.g. `ALLOW_CONNECTIONS true`) if all 5 conditions met and verified, else **UNKNOWN / UNVERIFIED**.<br>**Active DB**: Non-existent or **DISABLED / VERIFIED** (only if `datallowconn=false` and 0 sessions confirmed), else **UNKNOWN / UNVERIFIED**.<br>**Snapshot Template**: **DISABLED / VERIFIED** (only if `datallowconn=false` and 0 sessions confirmed), else **UNKNOWN / UNVERIFIED** (never restored). | Log DDL failure, 3-entity classification, and policy status to `db-recovery.log` | Escalate for disk / catalog lock triage. |
| **Missing `ALLOW_CONNECTIONS false` on active creation** | Abort lifecycle immediately. Issue immediate top-level `ALTER DATABASE active WITH ALLOW_CONNECTIONS false` over maintenance connection and verify via `datallowconn` and session count. | **UNKNOWN / UNVERIFIED** until `datallowconn = false` and 0 sessions confirmed | Log to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate. |
| **Incorrect or missing database owner (`owner_name !== 'stayhub_maintenance_admin'`)** | Abort activation immediately. Fail closed. Leave connection-disabled. | **DISABLED / VERIFIED** (If `datallowconn=false` and 0 sessions confirmed) else **UNKNOWN / UNVERIFIED** | Log unexpected owner identity to `isolation-breach.log` | Trigger security escalation; do not activate. |
| **PUBLIC CONNECT not revoked** | Abort activation immediately. Issue immediate top-level `REVOKE CONNECT ON DATABASE FROM PUBLIC`. Fail closed. | **DISABLED / VERIFIED** (If `datallowconn=false` and 0 sessions confirmed) else **UNKNOWN / UNVERIFIED** | Log unrevoked PUBLIC grant to `isolation-breach.log` | Escalate for permission review; do not activate. |
| **PUBLIC TEMPORARY not revoked** | Abort activation immediately. Issue immediate top-level `REVOKE TEMPORARY ON DATABASE FROM PUBLIC`. Fail closed. | **DISABLED / VERIFIED** (If `datallowconn=false` and 0 sessions confirmed) else **UNKNOWN / UNVERIFIED** | Log unrevoked PUBLIC grant to `isolation-breach.log` | Escalate for permission review; do not activate. |
| **Unexpected effective database CONNECT grants** | Abort activation immediately. Fail closed. Do not proceed with gate operations. | **DISABLED / VERIFIED** (If `datallowconn=false` and 0 sessions confirmed) else **UNKNOWN / UNVERIFIED** | Log unauthorized role grant vector to `isolation-breach.log` | Trigger security escalation; leave disabled. |
| **Failed or partial privilege grant (`GRANT CONNECT, CREATE, TEMPORARY`)** | Abort operation immediately. Do not activate database. Fail closed. | **DISABLED / VERIFIED** (If `datallowconn=false` and 0 sessions confirmed) else **UNKNOWN / UNVERIFIED** | Log grant error and granted status to `db-recovery.log` | Escalate for privilege review; leave disabled. |
| **Individual privilege check failure (`can_connect`, `can_create`, or `can_create_temporary` == false)** | Abort activation immediately. Fail closed. | **DISABLED / VERIFIED** (If `datallowconn=false` and 0 sessions confirmed) else **UNKNOWN / UNVERIFIED** | Log missing privilege vector to `db-recovery.log` | Escalate for harness role grant review; leave disabled. |
| **Readiness check reveals `datallowconn == true` before activation** | Abort activation immediately. Treat as isolation breach. Fail closed. Force `ALTER DATABASE active WITH ALLOW_CONNECTIONS false` and verify catalog and zero sessions. | **UNKNOWN / UNVERIFIED** until forced disabled and re-verified | Log unexpected open connection policy to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate. |
| **Gate G3 migration replay activation failure** | Abort G3 execution. Verify `datallowconn` via maintenance connection. If true, force disabled. Verify zero sessions. | **UNKNOWN / UNVERIFIED** until `datallowconn=false` and 0 sessions verified | Log activation failure to `db-recovery.log` | Escalate for migration review; no tests permitted. |
| **Gate G4 automated test activation failure** | Abort G4 execution. Verify `datallowconn` via maintenance connection. If true, force disabled. Verify zero sessions. | **UNKNOWN / UNVERIFIED** until `datallowconn=false` and 0 sessions verified | Log activation failure to `db-recovery.log` | Escalate for test harness review. |
| **Indeterminate activation result (ambiguous, timed-out, or unconfirmed `ALTER DATABASE`)** | Abort immediately. Execute 6-step recovery protocol: query `datallowconn`, force `ALLOW_CONNECTIONS false`, inspect sessions via `pg_stat_activity`, terminate authorized sessions, confirm zero sessions. | **UNKNOWN / UNVERIFIED** until both `datallowconn = false` and exactly 0 sessions independently verified | Log to `isolation-breach.log` | Escalate immediately for forensic inspection; do not proceed. |
| **Existing sessions remaining after post-operation connection disabling** | Halt subsequent operations. Inspect and classify sessions via `pg_stat_activity`. Terminate authorized sessions. Poll up to 5s. If sessions persist, retain disabled state and escalate. | **UNKNOWN / UNVERIFIED** (Lingering Sessions) | Log remaining sessions to `isolation-breach.log` | Trigger `RECOVERY_ISOLATION_BREACH_ABORT`. Escalate. |
| **Failure to restore connection-disabled state post-operation (post-G3 or post-G4)** | Abort subsequent operations. Maintenance client attempts emergency `ALTER DATABASE ... WITH ALLOW_CONNECTIONS false` and verifies catalog and sessions. If verification fails, halt harness. | **UNKNOWN / UNVERIFIED** (Restoration Failed) | Log failure to `db-recovery.log` | Escalate for immediate administrator triage. |
| **Successful gate completion and lifecycle teardown** | Execute post-operation session shutdown, confirm zero sessions, verify `datallowconn = false`, and proceed to next authorized gate checkpoint upon separate explicit instruction. | **DISABLED / VERIFIED** until next authorized gate activation | Log metrics to `db-recovery.log` | Normal execution flow; no escalation required. |

*Authoritative Recovery Rules & Invariants*:
1. **Never Restore on Failure:** Connections are **never** restored after an isolation breach, unauthorized session, failed termination, lingering connection, privilege failure, verification failure, or activation failure.
2. **Mandatory Query Verification:** When safe recovery cannot be established, the database strictly remains connection-disabled (`ALLOW_CONNECTIONS false`) and escalates for human review. The harness must **never** assume a fail-closed posture without physical query verification of `datallowconn` and session status.
3. **No Downstream Operations:** No destructive or subsequent operation may proceed after an unresolved failure.
4. **Snapshot Template Protection:** The snapshot template is **permanently connection-disabled** and never activated.
5. **No Policy Inference:** The active database connection policy is **never** inferred from the dropped database's former policy.

#### 4. Independent Multi-Database Isolation Architecture
Isolation of one database does **NOT** prove isolation of another. Independent connection audits and reconnection prevention must be performed separately for:
1. **The Source Template Database (`stayhub_test_disposable_master`)**: Must be independently isolated and confirmed at zero connections before `CREATE DATABASE ... TEMPLATE`.
2. **The Destination Database (`stayhub_test_disposable_active`)**: Must be independently isolated and confirmed at zero connections before `DROP DATABASE`.
3. **The Snapshot Template (`stayhub_test_disposable_snap_pre_g4`)**: Must be independently isolated and confirmed at zero connections before recreation.

#### 5. Diagnostic Logging Restrictions
- **Captured Attributes**: `pid`, `datname`, `usename`, `client_addr`, `application_name`, `backend_start`, `state`, termination result, and polling outcome.
- **Strictly Forbidden Attributes**: The harness shall **NEVER** capture, query, or log `pg_stat_activity.query`, arbitrary SQL statements, connection passwords, bearer tokens, or client request payloads.

---

## 5. Scope B-02 — Database & Migration Validation Matrix (All 44 Migrations)

### 5.1 Source Checkpoint Catalog (Ordered by Source Migration Sequence)

The following catalog maps all 44 source migrations in `supabase/migrations/` to their derived replay counterparts in `supabase/migrations_replay/` and identifies their actual alphanumeric execution step in the replay engine.

| Source Seq | Checkpoint ID | Original Source Migration (`supabase/migrations/`) | Derived Replay Migration (`supabase/migrations_replay/`) | Actual Replay Step | Collision & Replay Classification | Gate | Status |
| :---: | :---: | :--- | :--- | :---: | :--- | :---: | :---: |
| 1 | **CHK-MIG-01** | `20260925000001_create_identity_and_tenancy.sql` | `20260925000001_create_identity_and_tenancy.sql` | Step 01 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 2 | **CHK-MIG-02** | `20260925000002_create_rls_helpers.sql` | `20260925000002_create_rls_helpers.sql` | Step 02 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 3 | **CHK-MIG-03** | `20260925000003_create_rls_policies.sql` | `20260925000003_create_rls_policies.sql` | Step 03 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 4 | **CHK-MIG-04** | `20260925000004_create_onboarding_rpc.sql` | `20260925000004_create_onboarding_rpc.sql` | Step 04 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 5 | **CHK-MIG-05** | `20260925000005_create_room_management.sql` | `20260925000005_create_room_management.sql` | Step 05 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 6 | **CHK-MIG-06** | `20260925000006_create_room_rls.sql` | `20260925000006_create_room_rls.sql` | Step 06 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 7 | **CHK-MIG-07** | `20260925000007_create_reservations_schema.sql` | `20260925000007_create_reservations_schema.sql` | Step 07 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 8 | **CHK-MIG-08** | `20260925000008_create_reservations_rls.sql` | `20260925000008_create_reservations_rls.sql` | Step 08 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 9 | **CHK-MIG-09** | `20260925000009_create_stays_schema.sql` | `20260925000009_create_stays_schema.sql` | Step 09 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 10 | **CHK-MIG-10** | `20260925000010_create_stays_rls_and_rpc.sql` | `20260925000010_create_stays_rls_and_rpc.sql` | Step 10 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 11 | **CHK-MIG-11** | `20260925000011_extend_guests_crm.sql` | `20260925000011_extend_guests_crm.sql` | Step 11 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 12 | **CHK-MIG-12** | `20260925000012_create_housekeeping_management.sql` | `20260925000012_create_housekeeping_management.sql` | Step 12 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 13 | **CHK-MIG-13** | `20260925000013_create_maintenance_management.sql` | `20260925000013_create_maintenance_management.sql` | Step 13 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 14 | **CHK-MIG-14** | `20260925000014_create_restaurant_pos_management.sql` | `20260925000014_create_restaurant_pos_management.sql` | Step 14 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 15 | **CHK-MIG-15** | `20260925000015_create_kitchen_display_system.sql` | `20260925000015_create_kitchen_display_system.sql` | Step 15 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 16 | **CHK-MIG-16** | `20260925000016_create_guest_qr_portal.sql` | `20260925000016_create_guest_qr_portal.sql` | Step 16 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 17 | **CHK-MIG-17** | `20260925000017_create_guest_ordering_and_services.sql` | `20260925000017_create_guest_ordering_and_services.sql` | Step 17 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 18 | **CHK-MIG-18** | `20260925000018_create_billing_and_folios.sql` | `20260925000018_create_billing_and_folios.sql` | Step 18 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 19 | **CHK-MIG-19** | `20260925000019_create_inventory_and_suppliers.sql` | `20260925000019_create_inventory_and_suppliers.sql` | Step 19 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 20 | **CHK-MIG-20** | `20260925000020_create_staff_and_expenses.sql` | `20260925000020_create_staff_and_expenses.sql` | Step 20 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 21 | **CHK-MIG-21** | `20260926000001_phase21_notifications_integrations_booking.sql` | `20260926000001_phase21_notifications_integrations_booking.sql` | Step 21 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 22 | **CHK-MIG-22** | `20260926000002_phase22_production_hardening_indexes.sql` | `20260926000002_phase22_production_hardening_indexes.sql` | Step 22 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 23 | **CHK-MIG-23** | `20260926000003_guest_qr_portal_token_resilience.sql` | `20260926000003_guest_qr_portal_token_resilience.sql` | Step 23 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 24 | **CHK-MIG-24** | `20260926000018_qr_request_dispatch_and_realtime.sql` | `20260926000018_qr_request_dispatch_and_realtime.sql` | Step 24 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 25 | **CHK-MIG-25** | `20260926000019_fix_guest_service_request_events_actor.sql` | `20260926000019_fix_guest_service_request_events_actor.sql` | Step 25 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 26 | **CHK-MIG-26** | `20260927000001_phase7_food_ordering_e2e_sync.sql` | `20260927000001_phase7_food_ordering_e2e_sync.sql` | Step 26 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 27 | **CHK-MIG-27** | `20260927000001_seamless_demo_guest_qr_access.sql` | `20260927000006_seamless_demo_guest_qr_access.sql` | **Step 31** | **RENAMED IN REPLAY**: Collision with #26 resolved by advancing timestamp to `000006`. Executes at Replay Step 31. | G3 | PENDING |
| 28 | **CHK-MIG-28** | `20260927000002_enable_realtime_all_tables.sql` | `20260927000002_enable_realtime_all_tables.sql` | **Step 27** | PRESERVED (HISTORICAL BASELINE). Executes at Replay Step 27. | G3 | PENDING |
| 29 | **CHK-MIG-29** | `20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | `20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | **Step 28** | PRESERVED (HISTORICAL BASELINE). Executes at Replay Step 28. | G3 | PENDING |
| 30 | **CHK-MIG-30** | `20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | `20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | **Step 29** | PRESERVED (HISTORICAL BASELINE). Executes at Replay Step 29. | G3 | PENDING |
| 31 | **CHK-MIG-31** | `20260927000005_billing_recovery_and_rpc_repairs.sql` | `20260927000005_billing_recovery_and_rpc_repairs.sql` | **Step 30** | PRESERVED (HISTORICAL BASELINE). Executes at Replay Step 30. | G3 | PENDING |
| 32 | **CHK-MIG-32** | `20260928000001_assign_room_and_pos_checkout_engine.sql` | `20260928000001_assign_room_and_pos_checkout_engine.sql` | Step 32 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 33 | **CHK-MIG-33** | `20260928000002_fix_checkout_profile_fk.sql` | `20260928000002_fix_checkout_profile_fk.sql` | Step 33 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 34 | **CHK-MIG-34** | `20260928000003_fix_assign_room_check_in_guest.sql` | `20260928000003_fix_assign_room_check_in_guest.sql` | Step 34 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 35 | **CHK-MIG-35** | `20260928000004_fix_assign_room_checked_in_status.sql` | `20260928000004_fix_assign_room_checked_in_status.sql` | Step 35 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 36 | **CHK-MIG-36** | `20260928000005_auto_post_pos_orders_to_room_folio.sql` | `20260928000005_auto_post_pos_orders_to_room_folio.sql` | Step 36 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 37 | **CHK-MIG-37** | `20260928000005_create_hotel_expenses_and_business_bi.sql` | `20260928000006_create_hotel_expenses_and_business_bi.sql` | Step 37 | **RENAMED IN REPLAY**: Collision with #36 resolved by advancing timestamp to `000006`. Order preserved. | G3 | PENDING |
| 38 | **CHK-MIG-38** | `20260929000001_create_granular_permission_schema.sql` | `20260929000001_create_granular_permission_schema.sql` | Step 38 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 39 | **CHK-MIG-39** | `20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | `20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | Step 39 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 40 | **CHK-MIG-40** | `20260929000003_fix_staff_assignment_tenant_and_fk.sql` | `20260929000003_fix_staff_assignment_tenant_and_fk.sql` | Step 40 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 41 | **CHK-MIG-41** | `20260930000001_add_guest_service_request_followup_rpc.sql` | `20260930000001_add_guest_service_request_followup_rpc.sql` | Step 41 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 42 | **CHK-MIG-42** | `20261001000001_create_aiosell_channel_manager.sql` | `20261001000001_create_aiosell_channel_manager.sql` | Step 42 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 43 | **CHK-MIG-43** | `20261119000001_security_remediation.sql` | `20261119000001_security_remediation.sql` | Step 43 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |
| 44 | **CHK-MIG-44** | `20261120000001_phase2a_architecture_closure.sql` | `20261120000001_phase2a_architecture_closure.sql` | Step 44 | PRESERVED (HISTORICAL BASELINE) | G3 | PENDING |

---

### 5.2 Actual Replay Execution Sequence (Ordered by Replay Filename)

In PostgreSQL and Supabase migration replay engines, files in `supabase/migrations_replay/` execute in strict ascending alphanumeric order. Because of timestamp advance for collision resolution, the actual execution sequence diverges from checkpoint sequence at Step 27:

| Replay Step | Derived Replay Migration Filename (`supabase/migrations_replay/`) | Checkpoint ID | Original Source Migration Filename (`supabase/migrations/`) | Sequence Shift Annotation |
| :---: | :--- | :---: | :--- | :--- |
| **01** | `20260925000001_create_identity_and_tenancy.sql` | **CHK-MIG-01** | `20260925000001_create_identity_and_tenancy.sql` | Sequential parity |
| **02** | `20260925000002_create_rls_helpers.sql` | **CHK-MIG-02** | `20260925000002_create_rls_helpers.sql` | Sequential parity |
| **03** | `20260925000003_create_rls_policies.sql` | **CHK-MIG-03** | `20260925000003_create_rls_policies.sql` | Sequential parity |
| **04** | `20260925000004_create_onboarding_rpc.sql` | **CHK-MIG-04** | `20260925000004_create_onboarding_rpc.sql` | Sequential parity |
| **05** | `20260925000005_create_room_management.sql` | **CHK-MIG-05** | `20260925000005_create_room_management.sql` | Sequential parity |
| **06** | `20260925000006_create_room_rls.sql` | **CHK-MIG-06** | `20260925000006_create_room_rls.sql` | Sequential parity |
| **07** | `20260925000007_create_reservations_schema.sql` | **CHK-MIG-07** | `20260925000007_create_reservations_schema.sql` | Sequential parity |
| **08** | `20260925000008_create_reservations_rls.sql` | **CHK-MIG-08** | `20260925000008_create_reservations_rls.sql` | Sequential parity |
| **09** | `20260925000009_create_stays_schema.sql` | **CHK-MIG-09** | `20260925000009_create_stays_schema.sql` | Sequential parity |
| **10** | `20260925000010_create_stays_rls_and_rpc.sql` | **CHK-MIG-10** | `20260925000010_create_stays_rls_and_rpc.sql` | Sequential parity |
| **11** | `20260925000011_extend_guests_crm.sql` | **CHK-MIG-11** | `20260925000011_extend_guests_crm.sql` | Sequential parity |
| **12** | `20260925000012_create_housekeeping_management.sql` | **CHK-MIG-12** | `20260925000012_create_housekeeping_management.sql` | Sequential parity |
| **13** | `20260925000013_create_maintenance_management.sql` | **CHK-MIG-13** | `20260925000013_create_maintenance_management.sql` | Sequential parity |
| **14** | `20260925000014_create_restaurant_pos_management.sql` | **CHK-MIG-14** | `20260925000014_create_restaurant_pos_management.sql` | Sequential parity |
| **15** | `20260925000015_create_kitchen_display_system.sql` | **CHK-MIG-15** | `20260925000015_create_kitchen_display_system.sql` | Sequential parity |
| **16** | `20260925000016_create_guest_qr_portal.sql` | **CHK-MIG-16** | `20260925000016_create_guest_qr_portal.sql` | Sequential parity |
| **17** | `20260925000017_create_guest_ordering_and_services.sql` | **CHK-MIG-17** | `20260925000017_create_guest_ordering_and_services.sql` | Sequential parity |
| **18** | `20260925000018_create_billing_and_folios.sql` | **CHK-MIG-18** | `20260925000018_create_billing_and_folios.sql` | Sequential parity |
| **19** | `20260925000019_create_inventory_and_suppliers.sql` | **CHK-MIG-19** | `20260925000019_create_inventory_and_suppliers.sql` | Sequential parity |
| **20** | `20260925000020_create_staff_and_expenses.sql` | **CHK-MIG-20** | `20260925000020_create_staff_and_expenses.sql` | Sequential parity |
| **21** | `20260926000001_phase21_notifications_integrations_booking.sql` | **CHK-MIG-21** | `20260926000001_phase21_notifications_integrations_booking.sql` | Sequential parity |
| **22** | `20260926000002_phase22_production_hardening_indexes.sql` | **CHK-MIG-22** | `20260926000002_phase22_production_hardening_indexes.sql` | Sequential parity |
| **23** | `20260926000003_guest_qr_portal_token_resilience.sql` | **CHK-MIG-23** | `20260926000003_guest_qr_portal_token_resilience.sql` | Sequential parity |
| **24** | `20260926000018_qr_request_dispatch_and_realtime.sql` | **CHK-MIG-24** | `20260926000018_qr_request_dispatch_and_realtime.sql` | Sequential parity |
| **25** | `20260926000019_fix_guest_service_request_events_actor.sql` | **CHK-MIG-25** | `20260926000019_fix_guest_service_request_events_actor.sql` | Sequential parity |
| **26** | `20260927000001_phase7_food_ordering_e2e_sync.sql` | **CHK-MIG-26** | `20260927000001_phase7_food_ordering_e2e_sync.sql` | Sequential parity |
| **27** | `20260927000002_enable_realtime_all_tables.sql` | **CHK-MIG-28** | `20260927000002_enable_realtime_all_tables.sql` | **Execution Shift**: Executes prior to CHK-MIG-27 |
| **28** | `20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | **CHK-MIG-29** | `20260927000003_fix_pos_fk_and_guest_dining_rls.sql` | **Execution Shift**: Executes prior to CHK-MIG-27 |
| **29** | `20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | **CHK-MIG-30** | `20260927000004_realtime_kds_order_sync_and_anon_rls.sql` | **Execution Shift**: Executes prior to CHK-MIG-27 |
| **30** | `20260927000005_billing_recovery_and_rpc_repairs.sql` | **CHK-MIG-31** | `20260927000005_billing_recovery_and_rpc_repairs.sql` | **Execution Shift**: Executes prior to CHK-MIG-27 |
| **31** | `20260927000006_seamless_demo_guest_qr_access.sql` | **CHK-MIG-27** | `20260927000001_seamless_demo_guest_qr_access.sql` | **Execution Shift**: Executes at Step 31 due to `000006` timestamp |
| **32** | `20260928000001_assign_room_and_pos_checkout_engine.sql` | **CHK-MIG-32** | `20260928000001_assign_room_and_pos_checkout_engine.sql` | Sequential parity resumed |
| **33** | `20260928000002_fix_checkout_profile_fk.sql` | **CHK-MIG-33** | `20260928000002_fix_checkout_profile_fk.sql` | Sequential parity |
| **34** | `20260928000003_fix_assign_room_check_in_guest.sql` | **CHK-MIG-34** | `20260928000003_fix_assign_room_check_in_guest.sql` | Sequential parity |
| **35** | `20260928000004_fix_assign_room_checked_in_status.sql` | **CHK-MIG-35** | `20260928000004_fix_assign_room_checked_in_status.sql` | Sequential parity |
| **36** | `20260928000005_auto_post_pos_orders_to_room_folio.sql` | **CHK-MIG-36** | `20260928000005_auto_post_pos_orders_to_room_folio.sql` | Sequential parity |
| **37** | `20260928000006_create_hotel_expenses_and_business_bi.sql` | **CHK-MIG-37** | `20260928000005_create_hotel_expenses_and_business_bi.sql` | Sequential parity (`000005` precedes `000006`) |
| **38** | `20260929000001_create_granular_permission_schema.sql` | **CHK-MIG-38** | `20260929000001_create_granular_permission_schema.sql` | Sequential parity |
| **39** | `20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | **CHK-MIG-39** | `20260929000002_expose_assigned_staff_in_guest_request_rpc.sql` | Sequential parity |
| **40** | `20260929000003_fix_staff_assignment_tenant_and_fk.sql` | **CHK-MIG-40** | `20260929000003_fix_staff_assignment_tenant_and_fk.sql` | Sequential parity |
| **41** | `20260930000001_add_guest_service_request_followup_rpc.sql` | **CHK-MIG-41** | `20260930000001_add_guest_service_request_followup_rpc.sql` | Sequential parity |
| **42** | `20261001000001_create_aiosell_channel_manager.sql` | **CHK-MIG-42** | `20261001000001_create_aiosell_channel_manager.sql` | Sequential parity |
| **43** | `20261119000001_security_remediation.sql` | **CHK-MIG-43** | `20261119000001_security_remediation.sql` | Sequential parity |
| **44** | `20261120000001_phase2a_architecture_closure.sql` | **CHK-MIG-44** | `20261120000001_phase2a_architecture_closure.sql` | Sequential parity |

---

### 5.3 Static Dependency Inspection & Sequence Shift Analysis

A static dependency review of the sequence shift between Checkpoint Order and Replay Execution Order was conducted:

1. **Origin of the Sequence Shift**:
   - In `supabase/migrations/`, both Migration #26 (`20260927000001_phase7_food_ordering_e2e_sync.sql`) and Migration #27 (`20260927000001_seamless_demo_guest_qr_access.sql`) shared the identical timestamp prefix `20260927000001`.
   - In `supabase/migrations_replay/`, to resolve this collision without overwriting, Migration #27 was given the timestamp `20260927000006_seamless_demo_guest_qr_access.sql`.
   - However, Migrations #28, #29, #30, and #31 carry timestamps `20260927000002` through `20260927000005`.
   - Consequently, in standard alphanumeric file ordering, `20260927000006` executes at **Replay Step 31**, immediately following Migrations #28–#31.

2. **Static Dependency Inspection**:
   - Inspection of `20260927000006_seamless_demo_guest_qr_access.sql` reveals that it modifies the RPC function `verify_and_create_guest_session(p_token text)` and references the following relational objects: `guest_qr_codes`, `guest_sessions`, `stays`, `reservations`, `guests`, and `properties`.
   - All referenced tables and schemas were established in baseline Migrations #01 through #16 (`20260925000001` through `20260925000016`).
   - The intermediate migrations (#28 `enable_realtime_all_tables`, #29 `fix_pos_fk_and_guest_dining_rls`, #30 `realtime_kds_order_sync_and_anon_rls`, #31 `billing_recovery_and_rpc_repairs`) neither depend upon `verify_and_create_guest_session` nor alter the tables required by it.
   - Therefore, statically, executing CHK-MIG-27 as Replay Step 31 does not violate any object dependencies or referential integrity constraints.

3. **Governance Limitation & Classification**:
   - **Static dependency inspection does NOT prove runtime replay success.** While syntactic references appear unblocked, genuine transactional replay integrity requires empirical execution against a running PostgreSQL instance under Gate G3.
   - Executing migrations in an order that differs from historical sequence represents an environmental drift.
   - This change is formally classified as **`REQUIRES REVIEW`** prior to Gate G3 execution, and recorded as item `UNRES-04` in the Unresolved Governance Items Registry (Section 10).

---

### 5.4 Source Catalog Evidence & Database Invariant Expectations
> [!NOTE]
> **STATIC SOURCE-DERIVED EXPECTATIONS DERIVED FROM REPOSITORY DOCUMENTATION AND SPECIFICATIONS, NOT RUNTIME VERIFIED (GATED AT G3)**:
> The table and function counts documented below represent static expectations derived from repository architectural specifications. They have **NOT** been verified at runtime. Runtime verification is strictly gated at Gate G3.

- **CHK-DB-01: Physical Base Table Count Invariant Expectation (85 Base Tables)**:
  - *Supporting Repository Documentation*: [docs/table-inventory-reconciliation.md](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/table-inventory-reconciliation.md) Section 1 ("Definitive Taxonomy & Category Mapping") and Section 3 ("Complete Mechanical Catalog of All 85 Base Tables").
  - *Pass Inspection Confirmation*: This supporting catalog was **actually inspected directly** in the repository workspace during this static correction pass.
  - *Reconciliation & Category Differentiation*:
    - **82 Logical Domain Entities**: Conceptual entities defined in initial business domain specifications (Reservations, Folios, Inventory, F&B, HR, Guests).
    - **80 Legacy Physical Base Tables**: Relational tables instantiated in `public` schema across Migrations #01 through #43 (two logical entities were modeled as embedded columns rather than physical tables: `folio_charge_taxes` inline as `tax_amount`, and `rate_plans` embedded in room configurations).
    - **83 Target Tables Recognized under POD-01 Option A**: The 82 domain entities plus 1 dedicated statutory tax configuration table: Table 83 (`property_tax_settings`).
    - **85 Physical Base Tables (`relkind = 'r'`)**: Instantiated via `CREATE TABLE IF NOT EXISTS` across all 44 migrations (80 legacy base tables + 5 Phase 2A tables: Table 83 `property_tax_settings`, `platform_admin_bootstrap_state`, `platform_admin_audit_events`, `payment_gateway_events`, and `payment_webhook_attempts`).
    - *View Exclusion*: Relational views (`relkind = 'v'`, e.g., `room_occupancy_overview`) are virtual relations and strictly excluded from physical base table counts.
  - *Runtime Verification Status*: **NOT EXECUTED AT RUNTIME (STRICTLY GATED AT G3)**.

- **CHK-DB-02: POD-01 Table 83 Entity Invariant Expectation**:
  - *Supporting Repository Documentation*: Migration #44 (`supabase/migrations/20261120000001_phase2a_architecture_closure.sql` line 416) and `docs/table-inventory-reconciliation.md` Section 1.
  - *Pass Inspection Confirmation*: Both sources were **actually inspected directly** during this pass.
  - *Expected Invariant*: Table `public.property_tax_settings` contains columns `id`, `property_id`, `tax_name`, `tax_rate`, `is_active`, `created_at`, `updated_at`, with unique constraint on `(property_id, tax_name)`.
  - *Runtime Verification Status*: **NOT EXECUTED AT RUNTIME (STRICTLY GATED AT G3)**.

- **CHK-DB-03: Function & RPC Catalog Count Invariant Expectation (141 Active Unique Function Names)**:
  - *Supporting Repository Documentation*: [docs/function-signature-and-grant-inventory.md](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/function-signature-and-grant-inventory.md) Section 1 ("Mechanical Function Count Reconciliation") and Section 2 ("Key Audited Functions & Specific Grant Matrix").
  - *Pass Inspection Confirmation*: This supporting catalog was **actually inspected directly** in the repository workspace during this static correction pass.
  - *Reconciliation & Granularity Differentiation*:
    - **188 Total Raw DDL Definitions**: Cumulative historical `CREATE FUNCTION` and `CREATE OR REPLACE FUNCTION` statements executed across all 44 migrations (including schema updates, replacements, and routine overloads).
    - **143 Historical Unique Function Names**: Distinct routine identifiers declared across the project lifecycle.
    - **2 Dropped Legacy Webhooks**: Plaintext webhook handlers (`handle_stripe_webhook`, `handle_razorpay_webhook`) explicitly dropped in Migration 44 to eliminate unauthenticated endpoints.
    - **141 Active Unique Function Names**: The repository catalog establishes exactly **141 active unique function names** in schema `public` (comprising 46 trigger procedures, 38 internal security helpers, 48 domain RPCs, 4 guest-facing public RPCs, and 5 platform admin / stub procedures).
    - **Routine Signatures Classification**: The repository catalog establishes 141 distinct routine *names*; it does **NOT** catalog all parameter-overloaded signatures in `pg_proc`. The exact runtime count of distinct PostgreSQL routine signatures (`pg_proc` entries accounting for potential parameter overloads) is formally classified as **`BLOCKED ON G3 RUNTIME CATALOG VERIFICATION`** (`UNRES-06`) and must be verified empirically in Gate G3.
  - *Runtime Verification Status*: **NOT EXECUTED AT RUNTIME (STRICTLY GATED AT G3)**.

- **CHK-DB-04: Foreign Key Referential Integrity & Match Semantics Validation**:
  - *Supporting Repository Documentation*: Foreign key constraint definitions across all 44 migrations in `supabase/migrations/`.
  - *Pass Inspection Confirmation*: Migration source files inspected statically.
  - *Static Expectation*: All foreign keys across the 44 migrations must be established with `contype = 'f'` and `convalidated = true` in `pg_constraint`, with zero orphaned referencing rows.
  - *Runtime Validation Method (Future Read-Only Checkpoint — Gate G3)*:
    1. *Constraint Validity & Metadata Verification*: Query `pg_constraint` joining `pg_namespace` (`nspname = 'public'`) where `contype = 'f'` to assert `convalidated = true` (zero constraints in `NOT VALID` state). Capture `confmatchtype`:
       - `'s'`: `MATCH SIMPLE` (PostgreSQL default)
       - `'f'`: `MATCH FULL`
       Capture the complete, ordered referencing column array (`conkey`) mapped pairwise to the referenced column array (`confkey`). Single-column reductions of composite foreign keys are strictly prohibited.
    2. *Relational Anti-Join Orphan Detection (`NOT EXISTS` Anti-Join)*: To eliminate false positives caused by assuming referenced columns in a `UNIQUE` constraint are `NOT NULL` (PostgreSQL allows `NULL`s in unique constraints unless explicitly declared `NOT NULL`), anti-join queries must prefer a `NOT EXISTS` construct using all corresponding equality predicates:
       $$\bigwedge_{i=1}^n (t.k_i = r.c_i)$$
       rather than relying on arbitrary left-join sentinel columns.
    3. *Separate Handling by PostgreSQL Foreign-Key Match Type*:
       - **MATCH SIMPLE (`confmatchtype = 's'`)**:
         - *Semantics*: Under SQL standard `MATCH SIMPLE`, if ANY referencing column in a foreign key is `NULL`, the reference is validly unassigned.
         - *Orphan Test*: Skip the orphan-reference test when any referencing column is `NULL`. For rows where all referencing columns are non-`NULL`, compare all corresponding referencing and referenced columns using `NOT EXISTS`:
           ```sql
           -- MATCH SIMPLE: Test only fully non-NULL referencing tuples
           SELECT r.*
           FROM referencing_table r
           WHERE (r.c1 IS NOT NULL AND r.c2 IS NOT NULL AND ... AND r.cn IS NOT NULL)
             AND NOT EXISTS (
               SELECT 1 FROM referenced_table t
               WHERE t.k1 = r.c1 AND t.k2 = r.c2 AND ... AND t.kn = r.cn
             );
           ```
       - **MATCH FULL (`confmatchtype = 'f'`)**:
         - *Semantics*: Under SQL standard `MATCH FULL`, a referencing tuple must either be all-`NULL` or all-non-`NULL`. A partially `NULL` referencing tuple is inherently a foreign-key constraint violation.
         - *Orphan & Violation Tests*:
           1. *Valid All-NULL Tuples*: Rows where all referencing columns are `NULL` (`r.c1 IS NULL AND ... AND r.cn IS NULL`) are validly unassigned and excluded from orphan reporting.
           2. *Partially NULL Tuple Violations*: Identify rows where at least one referencing column is non-`NULL` and at least one referencing column is `NULL` (immediate violation under `MATCH FULL`):
              ```sql
              -- MATCH FULL Violation: Partially NULL referencing tuple
              SELECT r.*
              FROM referencing_table r
              WHERE (r.c1 IS NOT NULL OR r.c2 IS NOT NULL OR ... OR r.cn IS NOT NULL)
                AND (r.c1 IS NULL OR r.c2 IS NULL OR ... OR r.cn IS NULL);
              ```
           3. *Fully Non-NULL Tuples*: For rows where all referencing columns are non-`NULL`, test for a matching referenced tuple across all corresponding column pairs:
              ```sql
              -- MATCH FULL: Test fully non-NULL referencing tuples
              SELECT r.*
              FROM referencing_table r
              WHERE (r.c1 IS NOT NULL AND r.c2 IS NOT NULL AND ... AND r.cn IS NOT NULL)
                AND NOT EXISTS (
                  SELECT 1 FROM referenced_table t
                  WHERE t.k1 = r.c1 AND t.k2 = r.c2 AND ... AND t.kn = r.cn
                );
              ```
    4. *Execution Status*: Strictly **FUTURE READ-ONLY VALIDATION CHECKPOINT (STRICTLY GATED AT G3 — NOT EXECUTED DURING G1)**.

---

## 6. Scope B-03 — Security Validation Matrix

### 6.1 Platform Administrator Bootstrap Protocol

```mermaid
sequenceDiagram
    autonumber
    participant DevOps as Service Provisioner (service_role)
    participant State as platform_admin_bootstrap_state
    participant Audit as platform_admin_audit_events
    participant Profiles as profiles (Target User)

    Note over DevOps,State: 1. Out-of-Band Arming
    DevOps->>State: arm_platform_admin_bootstrap(SHA256(secret))
    State-->>DevOps: armed = TRUE (hash stored, is_bootstrapped=FALSE)

    Note over DevOps,Profiles: 2. Single Execution Bootstrap
    DevOps->>State: bootstrap_initial_platform_admin(target_user_id, raw_secret)
    State->>State: SELECT * FOR UPDATE (singleton lock)
    State->>State: Verify hash, target profile exists, not self-elevation
    State->>Profiles: UPDATE profiles SET is_platform_admin = TRUE
    State->>State: SET is_bootstrapped = TRUE, provisioning_token_hash = NULL
    State->>Audit: INSERT INTO platform_admin_audit_events (BOOTSTRAP)
    State-->>DevOps: success = TRUE, target_user_id, initial_admin_id

    Note over DevOps,State: 3. Subsequent Re-execution Prevention
    DevOps->>State: bootstrap_initial_platform_admin(other_user, raw_secret)
    State-->>DevOps: EXCEPTION: BOOTSTRAP_ALREADY_COMPLETED
```

### 6.2 Security Verification Checkpoints

| Checkpoint ID | Requirement / Invariant | Validation Target | Intended Method & Assertion | Gate | Status |
| :---: | :--- | :--- | :--- | :---: | :---: |
| **CHK-SEC-01** | Platform admin bootstrap arming | `arm_platform_admin_bootstrap` | Service role successfully injects cryptographic SHA-256 token hash (min 32 chars). Rejects non-service callers. | G4 | PENDING |
| **CHK-SEC-02** | Bootstrap single-winner concurrency | `bootstrap_initial_platform_admin` | Two concurrent competing connections execute `Promise.allSettled`. Exactly one succeeds; competing caller receives `BOOTSTRAP_ALREADY_COMPLETED`. | G4 | PENDING |
| **CHK-SEC-03** | Permanent bootstrap cutover | `bootstrap_initial_platform_admin` | Subsequent demotion of initial admin does not reopen bootstrap (`is_bootstrapped` remains permanently `TRUE`). | G4 | PENDING |
| **CHK-SEC-04** | Audit event attribution | `platform_admin_audit_events` | Elevation logged to `platform_admin_audit_events` with operation `'BOOTSTRAP'` and break-glass system actor. | G4 | PENDING |
| **CHK-SEC-05** | Unauthorized bootstrap denial | `bootstrap_initial_platform_admin` | Ordinary authenticated user caller receives immediate `PERMISSION_DENIED`. | G4 | PENDING |
| **CHK-SEC-06** | Platform admin status attribution | `system_set_platform_admin_status` | Binds audit actor strictly to authenticated `auth.uid()`; rejects spoofed initiator IDs. | G4 | PENDING |
| **CHK-SEC-07** | Audit log RLS lockdown | `platform_admin_audit_events` | Enforces Option A RLS: `SELECT` allowed strictly to verified platform admins; anon and ordinary staff denied. | G4 | PENDING |
| **CHK-SEC-08** | Multi-tenant folio isolation | `guest_folios` | Authenticated user of Property A is denied `SELECT`/`UPDATE` access to guest folios of Property B. | G4 | PENDING |
| **CHK-SEC-09** | Table 83 RLS enforcement | `property_tax_settings` | Authenticated manager can configure tax rates; front desk staff and cross-tenant users denied write access. | G4 | PENDING |
| **CHK-SEC-10** | Public QR guest portal isolation | `get_public_booking_settings` | Anonymous caller can retrieve public property settings without exposure of API secrets, private keys, or webhook tokens. | G4 | PENDING |

---

## 7. Scope B-04 — Financial Validation Matrix (POD-06 Reconciliation)

### 7.1 Product Owner Decision POD-06: Strict Manager-Only Refund Boundary

> [!CAUTION]
> **POD-06 MANDATORY GOVERNANCE DIRECTIVE & RECONCILIATION**:
> Product Decision POD-06 remains **DEFERRED / UNRESOLVED** regarding platform administrator operational refund capabilities.
> - **Preserved Managerial Authority Boundary:** In strict accordance with the approved POD-06 decision record, folio refund execution is authorized **exclusively for Property Managers / approved manager-only role** (`role = 'manager'`). Roles such as `GENERAL_MANAGER` or `HOTEL_OWNER` must not be presumed to have refund authority unless the approved POD-06 decision record and source RBAC mapping explicitly establish that equivalence.
> - **Established Front Desk Prohibition Control:** Personnel holding the `FRONT_DESK` role are strictly **PROHIBITED** from approving, issuing, initiating, or executing refunds under all operational circumstances. This prohibition is an **established, approved control**, not an open product question. The `RECEPTIONIST` role is retained as prohibited only where its role identity or alias mapping is supported by the approved RBAC source; otherwise it is distinguished as a proposed conservative restriction, not an established POD-06 decision.
> - **Platform Administrator Operational Folio Authority Status (`UNRES-01`):** The approved baseline decision record explicitly grants refund authority to Property Managers; it does **NOT** establish operational folio refund capabilities for Platform Administrators. The operational refund authority of Platform Administrators is categorized as **`REQUIRES EXPLICIT PRODUCT / SECURITY CLARIFICATION`** prior to any production implementation. Platform-level `ADMIN` (or `SUPER_ADMIN`) must **NOT** be treated as equivalent to Property Manager merely because both role labels appear in a summary. Where equivalence is not established, it is recorded as unresolved rather than granting or implying authority. No role or permission expansion is authorized.

### 7.2 Canonical Folio Balance Calculation Engine
Folio accounting follows double-entry gross accounting principles. To ensure accuracy and eliminate ambiguity, payment and refund categories are strictly defined by their database status:

1. **Active Charges ($\sum \text{Active Charges}$)**: Un-voided debit entries posted to `folio_charges` (room rate, taxes, POS charges, incidentals).
2. **Gross Settled Payments ($\sum \text{Gross Settled Payments}$)**: All payments in `folio_payments` whose initial settlement succeeded. Specifically:
   - Includes payments with `status = 'COMPLETED'`.
   - **Includes payments subsequently marked `status = 'REFUNDED'`**: When a payment is refunded, its row status transitions to `'REFUNDED'`. Its original payment amount **remains included** in the gross settled payment aggregate. This preserves the historical transaction audit trail and guarantees that gross payments reflect all originally settled cash/card inflows without double-counting (it is a single payment row whose original amount is summed once).
   - Excludes payments with status `'FAILED'`, `'PENDING'`, or `'CANCELED'`.
3. **Completed Refunds ($\sum \text{Completed Refunds}$)**: Settled refund entries in `folio_refunds` with `status = 'COMPLETED'`. These are the **only** refund records that reduce the collected payment balance.
4. **Pending or Processing Refunds**: In-flight refund records in `folio_refunds` (`status = 'PENDING'` or locked under processing leases). **Pending and processing refunds are strictly excluded from settled-balance deductions until they transition to `COMPLETED`.**

#### Mathematical Net Folio Balance Invariant:
$$\text{Net Folio Balance} = \sum (\text{Active Charges}) - \left[ \sum (\text{Gross Settled Payments}) - \sum (\text{Completed Refunds}) \right]$$

#### Balance Reconciliation Example:
- A guest incurs \$100.00 in active room charges.
- The guest pays \$100.00: Gross Settled Payments = \$100.00, Completed Refunds = \$0.00. Net collected = \$100.00. Net Folio Balance = \$100.00 - \$100.00 = **\$0.00**.
- A full refund of \$100.00 is executed:
  - The payment row status in `folio_payments` transitions to `'REFUNDED'`, but its \$100.00 remains represented in the Gross Settled Payments aggregate (\$100.00).
  - A corresponding record in `folio_refunds` is recorded with `status = 'COMPLETED'` (\$100.00).
  - Net collected = \$100.00 - \$100.00 = **\$0.00**.
  - Net Folio Balance = \$100.00 - \$0.00 = **\$100.00** (reflecting that the active charges remain unsettled unless voided or adjusted).
- *Deduction Invariant:* Completed refunds are subtracted exactly once within the net payment calculation term $\left[ \sum(\text{Gross Payments}) - \sum(\text{Completed Refunds}) \right]$. They are **never** subtracted directly from charges or double-deducted from gross payments.

### 7.3 Financial Verification Checkpoints

| Checkpoint ID | Requirement / Invariant | Validation Target | Intended Method & Assertion | Gate | Status |
| :---: | :--- | :--- | :--- | :---: | :---: |
| **CHK-FIN-01** | POD-06 Manager refund authorization | `refund_folio_payment_v4` | Authenticated Property Manager successfully executes refund against an active folio payment. Presumption of `GENERAL_MANAGER` / `HOTEL_OWNER` equivalence requires explicit RBAC mapping. | G4 | PENDING |
| **CHK-FIN-02** | POD-06 Front desk refund prohibition | `refund_folio_payment_v4` | Front desk staff caller attempting refund receives immediate `PERMISSION_DENIED`. | G4 | PENDING |
| **CHK-FIN-03** | Complete operation idempotency replay | `refund_folio_payment_v4` | Retrying refund with identical key, payment ID, amount, and reason safely replays existing refund without double-deduction. | G4 | PENDING |
| **CHK-FIN-04** | Idempotency altered reason rejection | `refund_folio_payment_v4` | Reusing idempotency key with a changed refund reason throws explicit `IDEMPOTENCY_CONFLICT`. | G4 | PENDING |
| **CHK-FIN-05** | Idempotency altered amount rejection | `refund_folio_payment_v4` | Reusing idempotency key with a changed refund amount throws explicit `IDEMPOTENCY_CONFLICT`. | G4 | PENDING |
| **CHK-FIN-06** | Gross payment preservation | `get_folio_balance` | Payments marked `REFUNDED` remain in gross calculation; subtracting completed refunds yields accurate net balance. | G4 | PENDING |
| **CHK-FIN-07** | Concurrent refund serialization | `refund_folio_payment_v4` | Parallel refund requests serialize via advisory transaction lock `pg_advisory_xact_lock(hashtext(...))`. | G4 | PENDING |
| **CHK-FIN-08** | Ciphertext-only webhook ingestion | `ingest_payment_gateway_event` | Gateway webhook ingestion enforces envelope ciphertext, IV, tag, and wrapped DEK; rejects plaintext payloads. | G4 | PENDING |
| **CHK-FIN-09** | Webhook lease token fencing | `complete_payment_webhook_event` | Webhook completion verifies lease token; stale or expired worker update returns `false` and does not overwrite status. | G4 | PENDING |
| **CHK-FIN-10** | Webhook bounded deferral | `release_payment_webhook_event_lease` | Release with `p_defer_seconds` sets `lease_expires_at > clock_timestamp()`; batch claims skip deferred event until elapsed. | G4 | PENDING |

---

## 8. Scope B-05 — Application Workflow Validation Matrix

### 8.1 End-to-End PMS Lifecycle Flow

```mermaid
stateDiagram-v2
    [*] --> ReservationCreated: Guest books room (OTA/Direct)
    ReservationCreated --> CheckedIn: Front desk check-in (Room Assigned)
    CheckedIn --> InHouseOperations: Stay Active (Charges, POS, Dining, Housekeeping)
    state InHouseOperations {
        [*] --> FolioChargesPosted: Room rate, taxes, POS dining posted
        FolioChargesPosted --> PaymentsCollected: Card/cash payment recorded
        PaymentsCollected --> RefundInitiated: Optional dispute/adjustment (Manager Only)
    }
    InHouseOperations --> CheckedOut: Zero balance verified & check-out executed
    CheckedOut --> RoomDirty: Room status set to DIRTY
    RoomDirty --> RoomClean: Housekeeping completes turnaround
    RoomClean --> [*]: Room AVAILABLE for re-booking
```

### 8.2 Application Workflow Checkpoints

| Checkpoint ID | Functional Workflow | Validation Scenario | Expected Acceptance Invariant | Gate | Status |
| :---: | :--- | :--- | :--- | :---: | :---: |
| **CHK-APP-01** | Atomic Room Booking | Parallel reservation attempts on final available room | `create_reservation_atomic` locks inventory; second caller receives failure without overbooking. | G4 | PENDING |
| **CHK-APP-02** | Room Check-in & Stay Initiation | Room assignment and guest arrival | Reservation status transitions to `CHECKED_IN`; room status transitions from `AVAILABLE` to `OCCUPIED`. | G4 | PENDING |
| **CHK-APP-03** | F&B POS Folio Auto-Posting | Restaurant POS closed ticket | Auto-posting trigger writes charge to guest room folio; balance reflects food & beverage addition. | G4 | PENDING |
| **CHK-APP-04** | Housekeeping State Machine | Room cleaning lifecycle | Task completion transitions room status `DIRTY` -> `CLEANING` -> `INSPECTED` -> `AVAILABLE`. | G4 | PENDING |
| **CHK-APP-05** | Maintenance Work Orders | Asset failure reporting | Work order creation flags room as `OUT_OF_SERVICE`; blocks reservation assignment until resolved. | G4 | PENDING |
| **CHK-APP-06** | Guest Check-out Settlement | Guest departure settlement | Check-out disallows departure with outstanding balance; successful payment transitions folio to `SETTLED`. | G4 | PENDING |
| **CHK-APP-07** | Channel Manager Sync | AIOSell webhook room mapping | Incoming booking updates room availability across direct and channel-connected inventory. | G4 | PENDING |
| **CHK-APP-08** | Client Static Build Integrity | Next.js compilation (`next build`) | Client application compiles without TypeScript or lint errors; zero build breaks across modules. | G4 | PENDING |

---

## 9. Failure Handling & Remediation Protocols

### 9.1 Checkpoint Failure Classification
When a checkpoint validation fails during authorized execution:

```mermaid
flowchart TD
    RunCheck[Execute Authorized Checkpoint] --> ResultCheck{Result Passed?}
    ResultCheck -- YES --> RecordPass[Record PASSED with Execution Evidence]
    ResultCheck -- NO --> ClassifyFail{Failure Class?}
    ClassifyFail -- Schema / SQL --> RollbackMigration[Rollback Disposable DB to Snapshot Template]
    ClassifyFail -- Security / RLS --> QuarantineAuth[Abort Gate & Log Security Boundary Breach]
    ClassifyFail -- Financial / Idempotency --> AbortFinance[Halt Financial Tests & Isolate Ledger]
    ClassifyFail -- Application / Build --> CaptureBuildLog[Capture Stack Trace & Halt Gate G4]
    RollbackMigration --> LogFailure[Log Checkpoint as FAILED]
    QuarantineAuth --> LogFailure
    AbortFinance --> LogFailure
    CaptureBuildLog --> LogFailure
    LogFailure --> HaltGate[Halt Execution at Current Gate - Escalate to User]
```

### 9.2 Evidence Artifact Preservation Protocol
For every authorized gate execution, the validation runner must capture:
1. **Raw Command Log**: Complete stdout/stderr streams of the execution command stored under `test-evidence/phase2b/runtime/logs/`.
2. **PostgreSQL Execution Plan**: `EXPLAIN ANALYZE` outputs preserved under `test-evidence/phase2b/runtime/plans/`.
3. **Database State Dumps**: Pre- and post-test table counts and schema hashes stored under `test-evidence/phase2b/runtime/dumps/`.
4. **Audit Evidence Manifest**: SHA-256 checksum manifest of all captured outputs stored under `test-evidence/phase2b/runtime/manifests/`.

---

## 10. Gate Review & Authorization Sign-Off

### Gate Authorization Status Summary

| Gate | Description | Precondition Status | Execution Permission |
| :---: | :--- | :---: | :---: |
| **G0** | Phase 2A Static Evidence Closure | **MET** | **PASSED** |
| **G1** | Phase 2B Validation Planning & Static Preparation | **MET** | **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED** |
| **G2** | Provision Disposable Local Database | Awaiting G1 Review & Explicit Approval | **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED** |
| **G3** | Execute Local SQL & Migration Replays | Awaiting G2 Execution & Explicit Approval | **UNAUTHORIZED / BLOCKED** |
| **G4** | Run Local Tests & Application Builds | Awaiting G3 Execution & Explicit Approval | **UNAUTHORIZED / BLOCKED** |
| **G5** | Hosted / Staging Environment Validation | Awaiting G4 Execution & Explicit Approval | **UNAUTHORIZED / BLOCKED** |
| **G6** | Production Deployment | Awaiting G5 Execution & Explicit Approval | **UNAUTHORIZED / BLOCKED** |

*Gate Transition Rule:* Gate G1 acceptance, when eventually granted upon independent review, must NOT automatically authorize Gate G2 or any later gate. Gate G2 remains strictly locked until separate explicit user approval is granted.

*Detached Checksum Governance Notice:* The historical detached register at [`project-audit/phase2b-v1.1.7-checksum-register.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-checksum-register.md) and attestation at [`project-audit/phase2b-v1.1.7-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-checksum-attestation.md) certify strictly and exclusively the historical v1.1.7 package (and historical Phase 2A baselines). They do NOT certify candidate v1.1.9 or candidate v1.1.10. Authoritative detached checksums and attestations for candidate v1.1.10 have NOT yet been generated, pending formal independent review acceptance. Under no circumstances is Report 57, Report 58, Report 60, Report 61, or any historical report treated as the certified report for the candidate v1.1.10 submission.

### Unresolved Governance Items Registry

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

## 11. Conclusion & Next Steps

This candidate validation plan (**v1.1.10**) fulfills all static documentation requirements of **Gate G1 (Planning & Static Preparation)**:
1. Complete, failure-path-comprehensive recovery decision table in Section 4.4, defaulting unverified failure states to `UNKNOWN / UNVERIFIED` and reserving `DISABLED / VERIFIED` exclusively for states independently confirmed via both `datallowconn = false` and exactly zero sessions, strictly distinguishing the 3-entity template taxonomy (original master template, ephemeral active database, and permanently connection-disabled snapshot template `stayhub_test_disposable_snap_*`) with a strict 5-point restoration criteria for the master template and immediate fail-closed escalation for ambiguous outcomes (G1-05, G1-06).
2. Precise extension inspection and decision procedure specifying `pg_available_extension_versions` (verifying `name`, `version`, `trusted`, `superuser`) rather than `pg_available_extensions`, replacing overgeneralized C-language rules with an empirical 5-step decision procedure (G1-02, G1-01).
3. Comprehensive maintenance role capability and privilege design distinguishing `CREATEDB` and database ownership from session visibility (`pg_read_all_stats`) and session termination authorization (`pg_terminate_backend`), evaluating the narrowest least-privilege model (membership in `stayhub_test_runner`) versus `pg_signal_backend`, establishing mandatory preflight capability checks, and requiring pre-G2 role review (G1-03).
4. Rigorous architectural separation between SQL identifiers (safely quoted for DDL composition via `quoteIdentifier`) and SQL values (passed exclusively via native `$1, $2` parameter binding in catalog queries and functions), eliminating placeholder confusion and driver syntax ambiguities (G1-04).
5. Independent session allowlist enforcement directly in `pg_terminate_backend` SQL with mandatory prior classification, top-level autocommit execution, discrete lowercase `'public'` privilege verification, gate-aware activation, and preserved historical baselines (v1.1.7, v1.1.6, v1.1.5).
6. Preserved 44-migration checkpoint catalog (`CHK-MIG-01` through `CHK-MIG-44`), unresolved issues inventory (`UNRES-01` through `UNRES-07`), manager-only operational refund rule (`POD-06` deferred), and strict multi-gate non-transitivity boundary.

**Execution Boundary Attestation**: Zero database connections, zero SQL executions, zero migrations, zero automated test runs, zero builds, zero dependency changes, and zero deployments were performed during this static consolidation pass.
