# STAYHUB PMS — PHASE 1.3.9 REPORT 41 INDEPENDENT TECHNICAL REVIEW
## Adversarial Architecture Review & Pre-Implementation Gap Analysis

> [!IMPORTANT]
> **STRICT DESIGN-ONLY ARTIFACT**: This adversarial review evaluates Report 41 (`41-phase1-3-9-source-aligned-design-reconciliation.md`) against the physical StayHub source codebase (43 migrations, TypeScript application code, runtime configurations). In accordance with strict architectural governance, zero SQL migrations were executed or modified, zero database connections established, and zero application code files modified.

---

## 1. Executive Summary & Review Scope

Following the publication of Report 41 (Source-Aligned Design Reconciliation), an independent adversarial architectural review was conducted to test the design against concrete edge cases, deployment realities, and statutory financial constraints.

While Report 41 successfully grounded the financial model in the dynamic `get_folio_balance()` ledger and cataloged the 129 legacy signatures, this review identified **19 critical and high-priority technical gaps** (cataloged as `R42-01` through `R42-19`). These findings demonstrate that authorizing Phase 2A without resolving these 19 items would introduce data corruption, race conditions during gateway outages, security bypasses in administrative audit trails, and broken application workflows.

### Summary of Findings (R42-01 through R42-19)

| Finding ID | Severity | Architecture Domain | Finding Summary |
| :--- | :---: | :--- | :--- |
| **R42-01** | **CRITICAL** | Financial Accounting | Incomplete `folio_refunds.status` CHECK constraint & premature `refunded_at` timestamping. |
| **R42-02** | **CRITICAL** | Gateway Concurrency | Ambiguous gateway timeout releases capacity prematurely, risking over-refunding double-spend. |
| **R42-03** | **HIGH** | Idempotency Engine | Potential race condition and 409 errors on rapid concurrent client retries with identical keys. |
| **R42-04** | **HIGH** | Gateway Data Model | Overloading internal `payment_reference` for gateway payment/refund IDs corrupts receipt numbering. |
| **R42-05** | **CRITICAL** | Statutory Auditing | `prevent_folio_events_mutation()` only checks 3 columns, allowing silent mutation of property/actor IDs. |
| **R42-06** | **CRITICAL** | Platform Security | `trg_prevent_platform_audit_mutation` invokes undefined function `public.prevent_audit_mutation()`. |
| **R42-07** | **CRITICAL** | Cryptographic Security | `ingest_payment_gateway_event` accepts `JSONB` parameter, violating zero-plaintext ingestion rules. |
| **R42-08** | **HIGH** | Webhook Infrastructure | Missing explicit RLS policies, table ACL grants, online retention windows, and archival pruning. |
| **R42-09** | **CRITICAL** | Multi-Tenant Security | Wide-open `property_integrations` policies require replacement without breaking `src/` server actions. |
| **R42-10** | **HIGH** | Authorization Model | Replacing property role `SUPER_ADMIN` immediately breaks 34 application call sites in `src/`. |
| **R42-11** | **HIGH** | Identity Provisioning | Overly rigid `profiles` triggers risk breaking self-service onboarding and background profile sync. |
| **R42-12** | **MEDIUM** | Schema Architecture | Undefined statutory tax slab DDL and lack of formal trade-off analysis between 82 vs 83 tables. |
| **R42-13** | **HIGH** | Database Catalog | Target function signature inventory requires explicit categorization of extension triggers & RPCs. |
| **R42-14** | **HIGH** | Quality Assurance | Suite-level test grouping obscured individual test fixtures, inputs, layers, and assertion criteria. |
| **R42-15** | **HIGH** | Database Operations | Renaming migration files with duplicate prefixes breaks existing deployed Supabase environments. |
| **R42-16** | **HIGH** | Envelope Encryption | Missing provider-specific SDK implementation contracts (AWS KMS vs GCP KMS vs Local Mock). |
| **R42-17** | **HIGH** | Financial Precision | Absence of explicit gateway integer-to-decimal conversion adapter contracts and ISO 4217 validation. |
| **R42-18** | **HIGH** | Application Audit | Lack of an exhaustive inventory of all 34 `SUPER_ADMIN` and integration call sites in `src/`. |
| **R42-19** | **MEDIUM** | Test Infrastructure | Missing test runner dependencies (`vitest`), KMS client packages, and test scripts in `package.json`. |

---

## 2. Review Findings Detail

### R42-01: Refund Status Constraints and Timestamp Semantics
- **Condition Observed**: Migration `20260925000018_create_billing_and_folios.sql` (L142–L155) declares `status VARCHAR(50) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('PENDING', 'COMPLETED', 'CANCELLED'))` and `refunded_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- **Deficiency**: The CHECK constraint does not permit `PROCESSING` or `FAILED` states. Defaulting `refunded_at` to `now()` on INSERT records a completion timestamp for refunds that are still pending external gateway submission.
- **Adverse Impact**: Statutory financial reports will record uncompleted refunds as settled disbursements.

### R42-02: Ambiguous Gateway Timeout Handling and Capacity Reservation
- **Condition Observed**: If an asynchronous HTTP request to Stripe/Razorpay times out or fails with a 504 Gateway Timeout, naive error handling marks the refund `FAILED` and releases capacity back to `folio_payments`.
- **Deficiency**: The gateway may have succeeded or may succeed on background retry. Releasing capacity allows hotel staff to issue subsequent refunds, leading to an over-refund when the gateway settlement webhook arrives.
- **Adverse Impact**: Severe financial loss and irreversible over-refund of guest payments.

### R42-03: Stable Idempotency Across Client Retries
- **Condition Observed**: When staff double-click "Refund" or network latency causes Next.js to retry, two identical requests hit the server in parallel.
- **Deficiency**: If the row lock on `folio_payments` occurs after checking idempotency, both requests may attempt insertion, causing unhandled 409 Conflict errors or duplicate records if constraints are missing.
- **Adverse Impact**: Inconsistent user experience and aborted legitimate refund requests.

### R42-04: Gateway Payment and Refund Identifiers
- **Condition Observed**: In `folio_payments`, `payment_reference VARCHAR(50)` is constrained by `UNIQUE (property_id, payment_reference)`. In `folio_refunds`, no gateway transaction ID column exists.
- **Deficiency**: Storing gateway IDs (e.g. `pi_3Mtw...` or `pay_...`) in `payment_reference` overwrites hotel receipt numbers. In refunds, gateway IDs cannot be indexed.
- **Adverse Impact**: Loss of hotel receipt numbering and inability to resolve webhook refund callbacks.

### R42-05: Complete folio_events Immutability
- **Condition Observed**: Trigger `prevent_folio_events_mutation()` only checks `event_type`, `event_data`, and `created_at`.
- **Deficiency**: It fails to check `property_id`, `folio_id`, `actor_type`, and `actor_profile_id`, permitting attackers or rogue scripts to reassign audit logs to different tenants or actors.
- **Adverse Impact**: Catastrophic failure of financial audit trail non-repudiation.

### R42-06: Missing Definition of prevent_audit_mutation()
- **Condition Observed**: Report 41 attaches `trg_prevent_platform_audit_mutation` to `platform_admin_audit_events` executing `public.prevent_audit_mutation()`.
- **Deficiency**: `prevent_audit_mutation()` does not exist anywhere in migrations 1–43.
- **Adverse Impact**: SQL migration execution will fail with `function public.prevent_audit_mutation() does not exist`.

### R42-07: Plaintext Leak in Webhook Ingestion RPC
- **Condition Observed**: Report 41 Section 9.3 line 279 specifies `ingest_payment_gateway_event` with an 11th parameter `JSONB`.
- **Deficiency**: Passing raw JSON payload violates the core mandate of ciphertext-only storage and leaks sensitive cardholder/bank data into PostgreSQL WAL logs.
- **Adverse Impact**: PCI-DSS compliance failure.

### R42-08: Webhook Table RLS, ACL, Retention and Archival
- **Condition Observed**: Report 41 defines table `payment_gateway_events` without explicit RLS policies, ACL revocations, or pruning mechanisms.
- **Deficiency**: Authenticated users could potentially query raw ciphertext; database storage will grow unbounded without an archival retention policy.
- **Adverse Impact**: Security leakage and unbounded database storage growth.

### R42-09: property_integrations Database/Application Compatibility
- **Condition Observed**: Migration 21 contains wide-open `USING (true)` RLS policies. `src/lib/integrations/actions.ts` implements role checks in TypeScript.
- **Deficiency**: Applying naive database RLS without synchronizing with `src/lib/integrations/permissions.ts` will break existing UI configuration screens.
- **Adverse Impact**: Broken application functionality or persistent security vulnerabilities.

### R42-10: Single-Authority Platform-Admin Migration
- **Condition Observed**: `SUPER_ADMIN` is hardcoded across 34 application source files in `src/`.
- **Deficiency**: Immediately dropping `SUPER_ADMIN` in favor of `profiles.is_platform_admin` will crash the entire Next.js frontend.
- **Adverse Impact**: Application-wide operational outage.

### R42-11: Safe Profile Provisioning
- **Condition Observed**: `create_hotel_onboarding()` inserts into `profiles` omitting `is_platform_admin`.
- **Deficiency**: If `profiles` immutability triggers do not explicitly handle default/null values during self-service onboarding, guest or staff registration will fail.
- **Adverse Impact**: Customer onboarding completely blocked.

### R42-12: Correct 82/83 Table Count & Tax-Settings Specification
- **Condition Observed**: Uncertainty between 82 and 83 tables depending on statutory tax settings storage.
- **Deficiency**: Lack of concrete DDL for both relational table `property_tax_settings` and JSONB alternative.
- **Adverse Impact**: Schema ambiguity during migration authoring.

### R42-13: Complete Function Signature Inventory
- **Condition Observed**: Catalog must reconcile 129 legacy signatures, 6 retired overloads, 124 core functions, and Phase 2 extensions.
- **Deficiency**: Need explicit enumeration and security grant validation for every target RPC.
- **Adverse Impact**: Inconsistent database permissions.

### R42-14: Individual Mapping of All 51 Tests
- **Condition Observed**: Test scenarios were presented only at suite-level summaries.
- **Deficiency**: Missing granular test-by-test specifications showing fixtures, assertions, and execution layers.
- **Adverse Impact**: Insufficient verification rigor for Phase 2 implementation.

### R42-15: Safe Migration-History Strategy
- **Condition Observed**: Renaming duplicate timestamp files (`20260927000001`, `20260928000005`) corrupts `supabase_migrations.schema_migrations` in existing environments.
- **Deficiency**: Need dual-strategy handling for greenfield setups vs existing staging environments.
- **Adverse Impact**: Corrupted deployment pipelines.

### R42-16: KMS Provider-Specific Implementation Contract
- **Condition Observed**: Conceptual envelope encryption lacked provider-specific SDK interfaces and memory-wiping logic.
- **Deficiency**: Developers cannot implement encryption without concrete TypeScript provider definitions and local mock capabilities.
- **Adverse Impact**: Delayed implementation or insecure plaintext mock implementations.

### R42-17: Currency and Precision Rules
- **Condition Observed**: Unclear rounding and gateway integer-to-decimal conversion rules.
- **Deficiency**: Stripe and Razorpay send integer cents/paise; database expects `NUMERIC(12,2)`. Lacking explicit adapter logic causes off-by-100x financial calculation errors.
- **Adverse Impact**: Critical financial discrepancies.

### R42-18: Inventory of All Platform-Admin & Integration Call Sites
- **Condition Observed**: No formal audit of where `SUPER_ADMIN` and integration permissions are consumed in `src/`.
- **Deficiency**: Inability to verify frontend compatibility during security migrations.
- **Adverse Impact**: Unidentified regressions in staff workflows.

### R42-19: Correct Test Dependency Inventory
- **Condition Observed**: `package.json` contains zero test dependencies and no KMS client packages.
- **Deficiency**: CI/CD pipelines cannot run the 51 test scenarios without installing required test runners.
- **Adverse Impact**: Inability to execute test suites.

---

## 3. Independent Review Verdict

```
================================================================================
REPORT 41 INDEPENDENT REVIEW VERDICT:
CONDITIONAL REJECTION — MANDATORY REMEDIATION REQUIRED IN REPORT 43
================================================================================
Total Findings Identified:     19 (7 Critical, 10 High, 2 Medium)
Phase 2A Gate Status:          BLOCKED
Mandatory Requirement:         Author Report 43 resolving R42-01 through R42-19
                               individually with executable-grade specifications.
================================================================================
```