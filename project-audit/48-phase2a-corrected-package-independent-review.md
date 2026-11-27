# STAYHUB PMS — PHASE 2A CORRECTED PACKAGE INDEPENDENT REVIEW
## Report 48: Independent Architectural Audit & Pre-Execution Defect Catalog

> [!IMPORTANT]
> **STRICT EXECUTION BOUNDARY**: This adversarial source-code audit evaluated the deliverables from the Phase 2A Corrective Pass (`stayhub-phase2a-corrected-review.zip`, Report 47, and the repository source tree). Exactly zero database connections were established, zero SQL statements executed, zero migrations applied, and zero live tests executed against a running system. Phase 2B remains strictly **BLOCKED** pending resolution of the findings documented herein.

---

## 1. Executive Summary & Review Verdict

An adversarial audit was conducted on the corrected Phase 2A deliverables. While significant progress was made resolving prior defects (such as restoring `get_folio_balance` JSONB return shape and aligning KMS AAD symmetry), the audit identified **24 specific implementation defects** (`R48-01` through `R48-24`) across SQL parameter preservation, refund idempotency durability, caller response compatibility, webhook identity resolution, single-transition settlement, test harness safety guards, and migration replay sequencing.

```
================================================================================
REPORT 48 INDEPENDENT AUDIT VERDICT:
CONDITIONAL REJECTION — MANDATORY CORRECTIVE PASS REQUIRED IN REPORT 49
================================================================================
Defects Identified:          24 Findings (R48-01 through R48-24)
Phase 2B Gate Status:        STRICTLY BLOCKED / UNAUTHORIZED
Required Action:             Execute Phase 2A Final Defect Closure modifying actual
                             authored migration 44, KMS engine, application callers,
                             test harness, and inventories.
================================================================================
```

---

## 2. Catalog of Findings (R48-01 through R48-24)

| Finding ID | Domain | Severity | Defect Summary | Required Remediation |
| :--- | :--- | :---: | :--- | :--- |
| **R48-01** | Schema Identity | **HIGH** | `is_platform_super_admin` renamed input parameter from `check_user_id` to `lookup_user_id`. | Preserve existing `check_user_id UUID` parameter name in Migration 44. |
| **R48-02** | Concurrency & Idempotency | **CRITICAL** | 5-parameter refund wrapper generated random idempotency key on each call, breaking retry safety. | Implement durable request-identity mechanism; reject empty keys in v4; support client request token. |
| **R48-03** | Application Compatibility | **CRITICAL** | Server action caller in `actions.ts` expects `data.refund` and `data.payment_status`. | Restore exact response keys; return explicit PENDING/PROCESSING for async refunds; add regression tests. |
| **R48-04** | Tenant Authorization | **HIGH** | `assert_payment_refund_capacity` was a broadly callable SECURITY DEFINER without tenant authorization. | Enforce strict property-scoped membership checks using `auth.uid()`; revoke PUBLIC/anon execute. |
| **R48-05** | Platform Admin Auth | **CRITICAL** | `bootstrap_initial_platform_admin` lacked singleton state table; risk of repeated or multi-admin races. | Create dedicated singleton bootstrap table; permanently close cutover; log elevation audit event. |
| **R48-06** | Audit Attribution | **HIGH** | `system_set_platform_admin_status` trusted caller-supplied `p_initiator_admin_id`. | Bind actor to authenticated user `auth.uid()`; validate actor platform admin rights; sanitize reason. |
| **R48-07** | Privilege ACLs | **HIGH** | Blanket function revokes risked breaking guest-facing RPCs (`get_guest_food_orders`, etc.). | Reconcile role/grant matrix; explicitly preserve intentional anon/guest RPCs; revoke privileged helpers. |
| **R48-08** | Financial Settlement | **CRITICAL** | Webhook refund finalizer did not cross-validate gateway identity across event, callback, refund, payment. | Bind and assert all 4 gateway identities; validate property, amounts, currencies, and provider status. |
| **R48-09** | SQL Safety | **HIGH** | Webhook finalizer contained uninitialized `RECORD` dereferences risking runtime null pointer errors. | Use explicit typed UUID candidate variables with found flags; test all candidate resolution branches. |
| **R48-10** | Concurrency & Ledger | **CRITICAL** | Refund settlement lacked row-level lock revalidation and conditional state transition. | Lock refund and payment deterministically; revalidate state; conditional UPDATE; single folio event post. |
| **R48-11** | Observability | **MEDIUM** | `fail_payment_webhook_event` silently discarded `p_error_code` and diagnostic metadata. | Persist diagnostics into append-only `payment_webhook_attempts` table (bounded, no secrets). |
| **R48-12** | Distributed Fencing | **CRITICAL** | Batch claim assigned one shared lease token to all rows in batch instead of unique per-event token. | Generate unique UUID lease token per claimed row; validate batch/lease bounds; fence final UPDATE. |
| **R48-13** | SQL Table Grants | **HIGH** | `property_tax_settings` lacked matching table privileges for authenticated managers. | Reconcile table grants with RLS policies; grant required INSERT/UPDATE/DELETE to authenticated. |
| **R48-14** | PO Workflow Auth | **HIGH** | `delete_draft_purchase_order` allowed any active property member to delete POs. | Restrict deletion to manager/purchasing roles; assert DRAFT status and zero goods receipts. |
| **R48-15** | Test Harness Safety | **CRITICAL** | `test/helpers/db.ts` used weak `url.includes('localhost')` check vulnerable to deceptive hostnames. | Parse with `URL` class; exact loopback validation (`127.0.0.1`, `::1`); test database name & role check. |
| **R48-16** | Test Verification | **HIGH** | Concurrency and integration tests simulated locks rather than calling real authored SQL functions. | Author real integration tests exercising RPCs, locks, and state transitions across separate connections. |
| **R48-17** | Dependency Lockfile | **MEDIUM** | `package.json` and `package-lock.json` synchronization unverified without `npm ci` consistency. | Synchronize package manifest and lockfile for all declared dependencies without node_modules install. |
| **R48-18** | Migration Sequencing | **CRITICAL** | Duplicate version timestamps in legacy migrations (`20260927000001`, `20260928000005`) prevent clean replay. | Create derived local replay inventory with collision-free timestamps; preserve originals untouched. |
| **R48-19** | Catalog Verification | **HIGH** | Function inventory count (138) lacked reproducible mechanical classification and grant matrix. | Mechanically inventory all functions across 44 migrations; categorize triggers, RPCs, helpers, stubs. |
| **R48-20** | Placeholder Code | **HIGH** | Phase 3 stubs returned pseudo-success or uninformative responses. | Ensure stubs fail explicitly with `NOT_IMPLEMENTED` exceptions or stable machine-readable errors. |
| **R48-21** | Outbound Dispatch | **HIGH** | Outbound refund dispatch gap: online gateway refunds described as operational without worker runtime. | Gate online gateway refund UI/actions; define outbox, worker runtime, and dead-letter architecture. |
| **R48-22** | PO Authorization Policy | **HIGH** | `FRONT_DESK` refund permission silently removed without Product Owner sign-off. | Frame formal Product Owner decision (Option A vs Option B) and mark BLOCKED pending PO approval. |
| **R48-23** | Audit Security | **HIGH** | `platform_admin_audit_events` had RLS/grant mismatch between admin visibility and ordinary users. | Enforce Option A: SELECT restricted to authenticated platform administrators via strict RLS policy. |
| **R48-24** | Schema Compatibility | **HIGH** | `get_public_booking_settings` assumed `properties.is_active` which does not exist (`status` used). | Correct query to check `status = 'active'`; validate booking slug; protect private settings. |

---

## 3. Mandatory Remediation Directives

The findings must be resolved through physical source code, migration script, test harness, inventory, and manifest corrections in Report 49. Zero SQL may be executed, zero live connections established, and Phase 2B remains strictly unauthorized.
