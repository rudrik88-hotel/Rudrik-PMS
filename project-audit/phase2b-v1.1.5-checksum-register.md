# STAYHUB PMS — PHASE 2B (GATE G1) DETACHED CHECKSUM REGISTER

**Document Reference:** `project-audit/phase2b-v1.1.5-checksum-register.md`  
**Associated Canonical Plan:** [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) (Version 1.1.5)  
**Associated Correction Report:** [`project-audit/phase2b-v1.1.5-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-g1-correction-report.md) (Report 56)  
**Associated Separate Attestation:** [`project-audit/phase2b-v1.1.5-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-checksum-attestation.md)  
**Date of Computation:** 2026-11-24T02:25:35.317265  
**Verification Method:** Author-computed cryptographic hashing using Python `hashlib.sha256()` on disk  
**Attestation of Independent Review:** **Hashes recorded herein are author-computed. All hashes remain author-computed until independently recomputed against the actual files. No claim of independent verification by reviewing authorities is made until files have been independently inspected and validated.**  
**Self-Hash Exclusion Note:** In strict adherence to cryptographic hygiene, this register does not contain its own self-hash to prevent circular mutation. The authentic size and SHA-256 digest of this file are certified in the separate detached document `project-audit/phase2b-v1.1.5-checksum-attestation.md`.  
**Governance Phase:** GATE G1 — PLANNING AND STATIC PREPARATION ONLY  
**Approval Status:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED**  
**Gate G2 Status:** **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED**  

---

## 1. Cryptographic Checksum Inventory

The table below records the exact file paths, byte sizes, computed SHA-256 hashes, and mirror parity verification results for all deliverables in the Phase 2B v1.1.5 planning package and preserved Phase 2A baselines:

| Item # | File Role | Exact File Path | File Size (Bytes) | SHA-256 Digest | Mirror Comparison Result |
| :---: | :--- | :--- | :---: | :--- | :--- |
| **1** | **Canonical Validation Plan (v1.1.5)** | `c:\Users\anirb\Downloads\hotel-management-system-main\docs\phase2b-validation-plan.md` | 81,210 | `85EBAECAF22896525A25B3AADF94932E08ADCD93D5D641E0E7E1E4150E96BD21` | Canonical Root Reference |
| **2** | **Workspace Mirror Plan** | `c:\Users\anirb\Downloads\hotel-management-system-main\hotel-management-system-main\docs\phase2b-validation-plan.md` | 81,210 | `85EBAECAF22896525A25B3AADF94932E08ADCD93D5D641E0E7E1E4150E96BD21` | 100% Byte-Identical to Item 1 |
| **3** | **Brain Artifact Mirror Plan** | `C:\Users\anirb\.gemini\antigravity\brain\deca12bd-bd91-4eb5-ab74-8d1c8a0f2d1e\phase2b-validation-plan.md` | 81,210 | `85EBAECAF22896525A25B3AADF94932E08ADCD93D5D641E0E7E1E4150E96BD21` | 100% Byte-Identical to Item 1 |
| **4** | **Canonical Correction Report (Report 56)** | `c:\Users\anirb\Downloads\hotel-management-system-main\project-audit\phase2b-v1.1.5-g1-correction-report.md` | 29,906 | `6567C94B6213DD360B42E088281492352629BDB2842527CF0FE9A949A44CCADC` | Canonical Root Reference |
| **5** | **Workspace Mirror Report** | `c:\Users\anirb\Downloads\hotel-management-system-main\hotel-management-system-main\project-audit\phase2b-v1.1.5-g1-correction-report.md` | 29,906 | `6567C94B6213DD360B42E088281492352629BDB2842527CF0FE9A949A44CCADC` | 100% Byte-Identical to Item 4 |
| **6** | **Brain Artifact Mirror Report** | `C:\Users\anirb\.gemini\antigravity\brain\deca12bd-bd91-4eb5-ab74-8d1c8a0f2d1e\phase2b-v1.1.5-g1-correction-report.md` | 29,906 | `6567C94B6213DD360B42E088281492352629BDB2842527CF0FE9A949A44CCADC` | 100% Byte-Identical to Item 4 |
| **7** | **Preserved Phase 2A Archive** | `c:\Users\anirb\Downloads\hotel-management-system-main\stayhub-phase2a-source-closure.zip` | 429,619 | `DC02E1FD40F3151DBF5ED5680C8C8A95B659D2E9D4F451C053EDE14F4ED61266` | Preserved Baseline (Untouched) |
| **8** | **Preserved Standalone Manifest** | `c:\Users\anirb\Downloads\hotel-management-system-main\phase2a-source-closure-manifest.md` | 18,205 | `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17` | Preserved Baseline (Untouched) |
| **9** | **Archive Internal Manifest Entry** | `phase2a-source-closure-manifest.md` inside ZIP | 18,205 | `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17` | 100% Byte-Identical to Item 8 |
| **10** | **Preserved Phase 2A Audit Report 53** | `c:\Users\anirb\Downloads\hotel-management-system-main\project-audit\53-phase2a-final-source-closure.md` | 25,989 | `FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080` | Preserved Baseline (Untouched) |

---

## 2. Parity & Baseline Notes

1. **Plan Mirror Parity:** Items 1, 2, and 3 are byte-for-byte identical, each measuring exactly 81,210 bytes with identical SHA-256 hash `85EBAECAF22896525A25B3AADF94932E08ADCD93D5D641E0E7E1E4150E96BD21`.
2. **Report 56 Mirror Parity:** Items 4, 5, and 6 are byte-for-byte identical, each measuring exactly 29,906 bytes with identical SHA-256 hash `6567C94B6213DD360B42E088281492352629BDB2842527CF0FE9A949A44CCADC`.
3. **Phase 2A Manifest Consistency:** The standalone manifest on disk (Item 8) and the internal manifest entry inside the Phase 2A archive (Item 9) each measure exactly 18,205 bytes and share identical SHA-256 hash `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17`.
4. **Historical Summary String Note:** The string `9a35e7dfbbd1c0702cae0ec535f29910d55e3ce884e8832a8264585ccca25b12` appeared in earlier markdown summary logs without a verifiable source location matching physical bytes on disk; it is superseded by the physical digest `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17`.
5. **Phase 2A Deliverables Integrity:** The Phase 2A source closure package, standalone manifest, and Audit Report 53 were not modified during this planning pass and retain their approved baseline hashes.

---

## 3. Strict Governance Assertion

- **GATE G0:** **PASSED** (Phase 2A Source Closure accepted).
- **GATE G1:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED.**
- **GATE G2:** **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED.**
- **GATES G3–G4:** **UNAUTHORIZED / BLOCKED.**
- **GATES G5–G6:** **UNAUTHORIZED / BLOCKED.**
- **Gate Non-Transitivity:** Formal acceptance of Gate G1, when granted upon independent evaluation, does NOT automatically authorize Gate G2 or any subsequent gate. Local database provisioning requires separate, explicit instruction.
