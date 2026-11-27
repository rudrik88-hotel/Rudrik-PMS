# STAYHUB PMS — PHASE 2A SOURCE PACKAGE INDEPENDENT REVIEW
## Adversarial Quality Audit & Pre-Execution Defect Catalog

> [!IMPORTANT]
> **STRICT EXECUTION BOUNDARY**: This independent audit evaluated the physical artifacts in `stayhub-phase2a-final-review.zip` and the repository source files. Exactly zero database connections were established, zero SQL statements executed, zero migrations applied, and zero tests run against a live system. Phase 2B remains strictly **BLOCKED** pending defect resolution.

---

## 1. Executive Summary & Defect Overview

An adversarial source-code audit was conducted on the Phase 2A deliverables. While the architectural scope (83 tables, 51 test scenarios, KMS mock provider) was faithfully structured, the review identified **19 specific implementation defects** (`R46-01` through `R46-19`) spanning SQL contract drift, broken RLS drop statements, insecure actor trust, flawed KMS AAD symmetry, and test simulation shortcuts.

### Summary of Findings (R46-01 through R46-19)

| Finding ID | Domain | Severity | Defect Summary |
| :--- | :--- | :---: | :--- |
| **R46-01** | Financial Accounting | **CRITICAL** | `get_folio_balance` altered from JSONB to TABLE, breaking internal callers and application response contract. |
| **R46-02** | Billing Server Actions | **CRITICAL** | `refund_folio_payment` wrapper altered parameter names, order, and added `p_folio_id`, breaking `actions.ts`. |
| **R46-03** | Relational Derivation | **HIGH** | `folio_id` should be derived from the locked `folio_payments` record rather than forced onto callers. |
| **R46-04** | Function Inventory | **HIGH** | Parameter mismatch between `refund_folio_payment_v4` definition and catalog documentation. |
| **R46-05** | Privilege ACLs | **HIGH** | Missing explicit `REVOKE ALL FROM PUBLIC, anon;` grants across privileged SECURITY DEFINER functions. |
| **R46-06** | Actor Attribution | **CRITICAL** | Caller-supplied `p_performed_by` trusted without asserting `auth.uid()` and property membership. |
| **R46-07** | Integration RLS | **CRITICAL** | `DROP POLICY` statements targeted non-existent names, failing to drop the actual legacy policies. |
| **R46-08** | Platform Admin Auth | **HIGH** | Checking `current_user = 'service_role'` in SECURITY DEFINER fails because `current_user` becomes function owner. |
| **R46-09** | Admin Bootstrap | **HIGH** | Missing initial bootstrap procedure and cutover metrics from legacy `SUPER_ADMIN` to `profiles.is_platform_admin`. |
| **R46-10** | Webhook Concurrency | **CRITICAL** | `fail_payment_webhook_event` final UPDATE omitted lease token, status, and expiry checks, risking stale worker overwrite. |
| **R46-11** | Identity Resolution | **HIGH** | Webhook refund resolution lacked independent resolution and mutual identity agreement check. |
| **R46-12** | Settlement Validation | **HIGH** | Missing cross-entity verification between property, payment, folio, gateway, and amount. |
| **R46-13** | Provider Text Sanitization | **MEDIUM** | Missing provider status whitelist and sanitization/bounding on failure reason strings. |
| **R46-14** | KMS AAD Symmetry | **CRITICAL** | `LocalMockKmsProvider` set AAD during DEK encryption but omitted it during decryption, breaking AES-256-GCM. |
| **R46-15** | KMS Key Validation | **HIGH** | Mock KMS lacked key ID assertion and production fail-closed guard. |
| **R46-16** | Cryptographic Tests | **HIGH** | Webhook encryption tests lacked independent AAD tampering assertions. |
| **R46-17** | Retention Architecture | **HIGH** | Destructive raw DELETE labelled as "archive" without storage destination, checksum, or restoration design. |
| **R46-18** | Destructive Purge Guard | **HIGH** | Destructive webhook purge should be disabled/revoked until cold storage export is implemented. |
| **R46-19** | Evidence Protection | **CRITICAL** | `payment_gateway_events` had `ON DELETE CASCADE` on `property_id`, destroying audit evidence on property delete. |

---

## 2. Review Verdict

```
================================================================================
REPORT 46 INDEPENDENT REVIEW VERDICT:
CONDITIONAL REJECTION — MANDATORY CORRECTIVE PASS REQUIRED IN REPORT 47
================================================================================
Defects Identified:          19 (6 Critical, 12 High, 1 Medium)
Phase 2B Gate Status:        STRICTLY BLOCKED
Required Action:             Execute Phase 2A Corrective Pass modifying actual
                             authored migrations, KMS engine, tests, and manifests.
================================================================================
```