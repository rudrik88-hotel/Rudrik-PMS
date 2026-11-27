# STAYHUB PMS — PHASE 2B (GATE G1) CHECKSUM REGISTER ATTESTATION

**Document Reference:** `project-audit/phase2b-v1.1.5-checksum-attestation.md`  
**Target Document Certified:** [`project-audit/phase2b-v1.1.5-checksum-register.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-checksum-register.md)  
**Associated Canonical Plan:** [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) (Version 1.1.5)  
**Associated Correction Report:** [`project-audit/phase2b-v1.1.5-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-g1-correction-report.md) (Report 56)  
**Date of Attestation:** 2026-11-24T02:25:35.317265  
**Attestation Scope:** Independent cryptographic certification of the Phase 2B Detached Checksum Register  
**Verification Method:** Author-computed cryptographic hashing using Python `hashlib.sha256()` on disk  
**Governance Phase:** GATE G1 — PLANNING AND STATIC PREPARATION ONLY  
**Approval Status:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED**  
**Gate G2 Status:** **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED**  

---

## 1. Detached Checksum Register Cryptographic Metrics

The detached checksum register at `project-audit/phase2b-v1.1.5-checksum-register.md` contains the inventory of canonical planning files, report deliverables, mirror copies, and preserved Phase 2A baselines. To eliminate circular hash mutations, the register does not record its own checksum.

The authoritative physical metrics for `project-audit/phase2b-v1.1.5-checksum-register.md` are certified as follows:

| Metric | Certified Value |
| :--- | :--- |
| **Target File Path** | `c:\Users\anirb\Downloads\hotel-management-system-main\project-audit\phase2b-v1.1.5-checksum-register.md` |
| **File Size (Bytes)** | 6,668 bytes (6668 bytes) |
| **SHA-256 Digest** | `7060327A04BE971FEC761044C9310816ADBB8A717AC1061312674CA2C19E244A` |
| **Workspace Mirror Path** | `c:\Users\anirb\Downloads\hotel-management-system-main\hotel-management-system-main\project-audit\phase2b-v1.1.5-checksum-register.md` |
| **Workspace Mirror Parity** | 100% Byte-Identical (6,668 bytes; SHA-256: `7060327A04BE971FEC761044C9310816ADBB8A717AC1061312674CA2C19E244A`) |
| **Brain Artifact Mirror Path** | `C:\Users\anirb\.gemini\antigravity\brain\deca12bd-bd91-4eb5-ab74-8d1c8a0f2d1e\phase2b-v1.1.5-checksum-register.md` |
| **Brain Artifact Mirror Parity** | 100% Byte-Identical (6,668 bytes; SHA-256: `7060327A04BE971FEC761044C9310816ADBB8A717AC1061312674CA2C19E244A`) |

---

## 2. Attestation Statements

1. **Author-Computed Classification:** All hashes recorded in this attestation, the detached checksum register, and Report 56 are author-computed using standard SHA-256 implementations against physical disk contents. All hashes remain author-computed until independently recomputed against the actual files. No claim of independent reviewer verification is made.
2. **Zero Runtime Execution:** No database connections, SQL queries, migration replays, automated tests, builds, package installations, or environment provisioning were performed during the generation or verification of these deliverables.
3. **Phase 2A Baseline Preservation:** The accepted Phase 2A deliverables (`stayhub-phase2a-source-closure.zip`, `phase2a-source-closure-manifest.md`, and `53-phase2a-final-source-closure.md`) remain untouched and retain their baseline checksums.
4. **Governance Boundary:**
   - **Gate G0:** PASSED.
   - **Gate G1:** SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED.
   - **Gate G2:** STRICTLY LOCKED; NO PROVISIONING AUTHORIZED.
   - **Gates G3–G6:** UNAUTHORIZED / BLOCKED.
   - **Gate Non-Transitivity:** Formal acceptance of Gate G1 does NOT automatically authorize Gate G2 or any subsequent gate. Local database provisioning requires separate, explicit instruction.
