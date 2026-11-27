# STAYHUB PMS — PHASE 2B GATE G1 v1.1.9 SUPPORTING CORRECTION MEMORANDUM
## Technical Implementation Memorandum for Gate G1 Corrections (v1.1.8 Review Feedback)

**Document Reference:** `MEMO-PHASE2B-G1-v1.1.9` (`project-audit/phase2b-v1.1.9-g1-correction-memorandum.md`)  
**Audit Serial Notice:** This document is a supporting technical memorandum. It has NO duplicate Report 60 identity and does not reuse the Report 60 serial number. Report 60 is a preserved historical v1.1.8 artifact. The revised closure review is filed separately under the next available audit serial as **Report 61** (`project-audit/61-phase2b-v1.1.9-g1-closure-review.md`).  
**Date:** 2026-11-27T13:45:00+05:30  
**Target Plan Working Copy:** [`docs/phase2b-validation-plan-v1.1.9.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.9.md)  
**Governance Phase:** GATE G1 — PLANNING AND STATIC PREPARATION ONLY  
**Gate Status:**
- **Gate G0:** **PASSED** (Accepted Phase 2A source closure package, manifest, and Report 53)
- **Gate G1:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED / NOT ACCEPTED**
- **Gate G2:** **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED**
- **Gates G3–G6:** **UNAUTHORIZED / BLOCKED**

---

## 1. Executive Summary & Review Background

Following the independent review of the Phase 2B Gate G1 v1.1.8 evidence bundle (`phase2b-v1.1.8-g1-independent-review-bundle.zip`), specific technical deficiencies were identified requiring precision corrections in the static planning documentation.

This memorandum documents the exact implementation of corrections across five core areas in the proposed working copy [`docs/phase2b-validation-plan-v1.1.9.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.9.md):
1. **G1-02 (PostgreSQL Extension Privilege Semantics)**: Implementation of precise PostgreSQL 15/16 extension installation rules, eliminating assumptions regarding maintenance role superuser authority and requiring separately authorized administrative procedures for genuinely superuser-only extensions.
2. **G1-04 (Identifier Quoting API Separation)**: Removal of server-side `format('%I')` from client-side API listings and explicit architectural separation of client-side identifier quoting from server-side formatting.
3. **G1-05 (Recovery Decision Table Status Overclaims)**: Separation of recovery states across all three database entities in the `CREATE TEMPLATE` / `DROP` failure row, and codification of an explicit `RESTORED / VERIFIED` state when the master template is restored to `ALLOW_CONNECTIONS true`.
4. **G1-06 (Template Restoration Flowchart Distinction)**: Correction of the Mermaid lifecycle diagram node 11 to explicitly specify that only the original source/master template may be restored (subject to 5 conditions), while the retained snapshot template remains permanently connection-disabled.
5. **G1-07 (Canonical Baseline Labeling)**: Retaining canonical status on the preserved v1.1.7 baseline (`docs/phase2b-validation-plan.md`) and labeling the v1.1.9 plan as `PROPOSED / CANDIDATE CANONICAL v1.1.9 — PENDING INDEPENDENT ACCEPTANCE`.

---

## 2. Detailed Technical Corrections Implemented in v1.1.9

### Finding G1-02 — PostgreSQL Extension Privilege Semantics (PostgreSQL 15/16)
* **Location in v1.1.9 Plan:** Section 4.4 Step 10 (Lines 427–450).
* **Previous Defect:** v1.1.8 stated that non-superuser installation was permitted specifically when `trusted = true` and `superuser = false`, and assumed `stayhub_maintenance_admin` could install any superuser-required extension.
* **Exact Correction in v1.1.9:**
  - Codified exact PostgreSQL 15/16 extension semantics:
    - `trusted = true`: In PostgreSQL 13+, a setting of `trusted = true` allows a non-superuser possessing database `CREATE` privilege to execute `CREATE EXTENSION`, **even where `superuser = true`** in the extension control file. PostgreSQL executes the installation script with the privileges of the bootstrap superuser.
    - `superuser = false`: When `superuser = false`, the `trusted` property is irrelevant because the extension mechanism itself does not require superuser privileges. However, the installation script's required privileges must be reviewed to ensure the installer has sufficient object-creation permissions.
    - `superuser = true` and `trusted = false`: A genuine database superuser is strictly required to install the extension.
  - Role Authority Boundary: Explicitly documented that `stayhub_maintenance_admin` has `CREATEDB` and role membership, but does **not** have `SUPERUSER`. For any genuinely superuser-only extension (`superuser = true` and `trusted = false`), a separately authorized superuser/DBA procedure is required to pre-install it into the template database prior to test execution.
  - Preserved catalog inspection view `pg_available_extension_versions` querying `name, version, installed, superuser, trusted` with bound parameters `$1, $2`.

---

### Finding G1-04 — Client-Side vs Server-Side Identifier Quoting Architecture
* **Location in v1.1.9 Plan:** Section 4.4 Callout Invariant (Lines 207–215).
* **Previous Defect:** v1.1.8 cited `(e.g., quoteIdentifier(name) or format('%I', ...))` as client-side identifier quoting mechanisms. `format('%I')` is a PostgreSQL server-side engine function, not a client-side driver API.
* **Exact Correction in v1.1.9:**
  - Excised `format('%I', ...)` from client-side driver API specifications.
  - Articulated the architectural distinction: client-side DDL composition must strictly use the client driver's quoting API (`quoteIdentifier(name)` or driver `client.escapeIdentifier(name)`). PostgreSQL's server-side `format('%I', ...)` is an internal engine function used within server-side SQL/PL/pgSQL procedural blocks and cannot be called as a client-side DDL composer.
  - Reaffirmed that ordinary scalar values must be passed exclusively via native wire-protocol parameter binding (`$1, $2`), never concatenated or passed via identifier escaping.

---

### Finding G1-05 — Authoritative Recovery Decision Table Status Precision
* **Location in v1.1.9 Plan:** Section 4.4 Subsection 3 (Lines 597–638).
* **Previous Defect:** Row 7 (`Failure during CREATE TEMPLATE or DROP`) labeled the state as `DISABLED / VERIFIED (Only if 5 criteria met and confirmed)`. If the master template is restored to its captured setting of `ALLOW_CONNECTIONS true`, labeling it `DISABLED / VERIFIED` was a logical contradiction. Furthermore, the row lacked independent per-entity reporting.
* **Exact Correction in v1.1.9:**
  - Updated the Invariant Callout above the table:
    - `DISABLED / VERIFIED` is strictly permitted only when the particular database currently has `datallowconn = false` and exactly zero lingering sessions.
    - An explicit, separate **`RESTORED / VERIFIED`** state was codified. If the master template is restored to `ALLOW_CONNECTIONS true`, it is recorded as `RESTORED / VERIFIED (ALLOW_CONNECTIONS true)`. Under no circumstances is an open database labeled `DISABLED / VERIFIED`.
  - Reconstructed Row 7 with explicit per-database reporting:
    - **Original Master Template (`stayhub_test_disposable_master`)**: **`RESTORED / VERIFIED`** (with captured setting recorded, e.g. `ALLOW_CONNECTIONS true`) if all 5 conditions met and verified; otherwise **`UNKNOWN / UNVERIFIED`**.
    - **Destination Active Database (`stayhub_test_disposable_active`)**: Non-existent or **`DISABLED / VERIFIED`** (only if `datallowconn = false` and 0 sessions confirmed); otherwise **`UNKNOWN / UNVERIFIED`**.
    - **Retained Snapshot Template (`stayhub_test_disposable_snap_*`)**: **`DISABLED / VERIFIED`** (only if `datallowconn = false` and 0 sessions confirmed); otherwise **`UNKNOWN / UNVERIFIED`** (never restored).

---

### Finding G1-06 — Template Restoration Flowchart Distinction
* **Location in v1.1.9 Plan:** Section 4.4 Mermaid Lifecycle Flowchart (Line 312).
* **Previous Defect:** Node 11 read `Restore captured policy on retained template only - Snapshot Permanently Disabled`, which was ambiguous regarding "retained template" vs "snapshot template".
* **Exact Correction in v1.1.9:**
  - Updated Node 11 text to: `11. Restore captured policy on original source/master template ONLY (subject to all 5 conditions) - Snapshot Permanently Disabled`.
  - Aligns the visual workflow with the 3-entity taxonomy and Step 11 text.

---

### Finding G1-07 — Canonical Baseline Integrity & Candidate Labeling
* **Location in v1.1.9 Plan:** Header (Lines 3–7) and Section 1.2 Table (Lines 35–45).
* **Previous Defect:** Previous drafts prematurely labeled working files as canonical or claimed canonical synchronization.
* **Exact Correction in v1.1.9:**
  - Header explicitly notes: `Canonical Document Location Note: The authoritative canonical document on disk currently remains v1.1.7 at docs/phase2b-validation-plan.md pending formal independent G1 acceptance. This working copy is docs/phase2b-validation-plan-v1.1.9.md.`
  - Document version is formally labeled: `1.1.9 (PROPOSED / CANDIDATE CANONICAL v1.1.9 — PENDING INDEPENDENT ACCEPTANCE)`.
  - Section 1.2 clearly distinguishes the preserved canonical v1.1.7 baseline (`HISTORICAL CANONICAL v1.1.7`) from the working candidate copies. Does not claim v1.1.9 is already canonical or synchronized as canonical.

---

## 3. Preservation & Immutability Audit

The following foundational baselines and governance invariants remain strictly preserved and 100% verified:

1. **Phase 2A Baseline Immutability:**
   - Archive [`stayhub-phase2a-source-closure.zip`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/stayhub-phase2a-source-closure.zip) (429,619 B, SHA-256 `DC02E1FD...`) is untouched.
   - Manifest [`phase2a-source-closure-manifest.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/phase2a-source-closure-manifest.md) (18,205 B, SHA-256 `CF15AE21...`) is untouched.
   - Audit Report 53 [`project-audit/53-phase2a-final-source-closure.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/53-phase2a-final-source-closure.md) (25,989 B, SHA-256 `FD113F5E...`) is untouched.
2. **Historical v1.1.7 Baseline Immutability:**
   - Canonical file [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) (108,413 B, SHA-256 `63A279DF...`) is preserved untouched.
   - Preserved copy [`docs/phase2b-validation-plan-v1.1.7.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.7.md) (108,413 B, SHA-256 `63A279DF...`) is preserved untouched.
   - Report 58 [`project-audit/phase2b-v1.1.7-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-g1-correction-report.md) (24,047 B, SHA-256 `E12A99E8...`) is preserved untouched.
3. **Historical v1.1.8 Review Package Preservation:**
   - Working plan [`docs/phase2b-validation-plan-v1.1.8.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.8.md) (120,267 B, SHA-256 `678D159F...`) is preserved untouched.
   - Correction report [`project-audit/phase2b-v1.1.8-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.8-g1-correction-report.md) (21,591 B, SHA-256 `ED5F447E...`) is preserved untouched.
   - Closure report [`project-audit/60-phase2b-v1.1.8-g1-correction-closure.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/60-phase2b-v1.1.8-g1-correction-closure.md) (26,002 B, SHA-256 `B08618CB...`) is preserved untouched.
   - Bundle archive [`phase2b-v1.1.8-g1-independent-review-bundle.zip`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/phase2b-v1.1.8-g1-independent-review-bundle.zip) (92,366 B, SHA-256 `9EA3719B...`) is preserved untouched.
4. **Migration Checkpoints Preserved (CHK-MIG-01 through CHK-MIG-44):**
   - All 44 migration checkpoints are present in source order in Section 5.1 and replay order in Section 5.2.
   - `CHK-MIG-27` (`20260927000001_seamless_demo_guest_qr_access.sql`) executing at Replay Step 31 (`20260927000006_seamless_demo_guest_qr_access.sql`) and its pre-G3 architecture review prerequisite are fully retained.
   - `CHK-MIG-37` timestamp collision resolution (#36 `auto_post_pos_orders` vs #37 `create_hotel_expenses` advancing to `20260928000006`) is fully retained.
5. **Unresolved Governance Items (UNRES-01 through UNRES-07):** All seven items remain actively tracked without modification or premature resolution.
6. **21 Recovery Scenarios:** All 21 scenarios remain intact, with failure default strictly set to `UNKNOWN / UNVERIFIED`.
7. **Financial Governance (POD-06):** Manager-only operational refund boundary is strictly preserved. `FRONT_DESK` remains prohibited from approving, initiating, or executing refunds.

---

## 4. Deliverable Metrics & Physical Verification

| Deliverable Role | Exact Physical Disk Path | Byte Size | SHA-256 Digest | Status |
| :--- | :--- | :---: | :--- | :---: |
| **Proposed Validation Plan v1.1.9** | [`docs/phase2b-validation-plan-v1.1.9.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.9.md) | 123,271 B | `2CECDA765F0543D7B63008D9E6C89796782D85F19B18AF0334A6C3EB61D399C6` | **Candidate v1.1.9 Working Copy** |
| **Canonical v1.1.7 Baseline Document** | [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) | 108,413 B | `63A279DFB7708F6F2B90AC6802F91F78B87C38AF48EEE3B4BA6F4865ADFE7A72` | **Historical Baseline (Untouched)** |
| **Historical Audit Report 60 (v1.1.8)** | [`project-audit/60-phase2b-v1.1.8-g1-correction-closure.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/60-phase2b-v1.1.8-g1-correction-closure.md) | 26,002 B | `B08618CB0AA28CC2BEDC55A3E654995976830B5FB01A2EDEB4382B8685253489` | **Historical Baseline (Untouched)** |
| **Revised Closure Review (Report 61)** | [`project-audit/61-phase2b-v1.1.9-g1-closure-review.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/61-phase2b-v1.1.9-g1-closure-review.md) | Pending Measurement | Pending Measurement | **Filed Separately** |

*Note: Cryptographic hashes and file metrics for this supporting memorandum and Report 61 are independently verified and reported in Audit Report 61 and in the audit response table.*

---

**MEMORANDUM STATUS: CORRECTIONS COMPLETE; PENDING INDEPENDENT REVIEW EVALUATION.**
