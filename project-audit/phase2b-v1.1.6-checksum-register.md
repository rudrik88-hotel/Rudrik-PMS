# STAYHUB PMS — PHASE 2B (GATE G1) DETACHED CHECKSUM REGISTER

**Document Reference:** `project-audit/phase2b-v1.1.6-checksum-register.md`  
**Associated Canonical Plan:** [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) (Version 1.1.6)  
**Associated Correction Report:** [`project-audit/phase2b-v1.1.6-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-g1-correction-report.md) (Report 57)  
**Associated Separate Attestation:** [`project-audit/phase2b-v1.1.6-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-checksum-attestation.md)  
**Date of Computation:** 2026-11-25T02:40:00+05:30  
**Verification Method:** Physical disk verification and author-computed cryptographic hashing using Python `hashlib.sha256()`  
**Attestation of Independent Review:** **Hashes recorded herein are author-computed, except for verified Phase 2A baselines. All Phase 2B candidate hashes remain author-computed until independently recomputed against the actual files. No claim of independent verification by reviewing authorities is made until files have been independently inspected and validated.**  
**Self-Hash Exclusion Note:** In strict adherence to cryptographic hygiene, this register does not contain its own self-hash to prevent circular mutation. The authentic size and SHA-256 digest of this file are certified in the separate detached document `project-audit/phase2b-v1.1.6-checksum-attestation.md`.  
**Governance Phase:** GATE G1 — PLANNING AND STATIC PREPARATION ONLY  
**Approval Status:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED**  
**Gate G2 Status:** **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED**  

---

## 1. Cryptographic Checksum Inventory

The table below records the exact file paths, byte sizes, computed SHA-256 hashes, and mirror parity verification results for all deliverables in the Phase 2B v1.1.6 planning package, preserved v1.1.5 baselines, and verified Phase 2A baselines:

| Item # | File Role | Exact File Path | File Size (Bytes) | SHA-256 Digest | Mirror Comparison Result |
| :---: | :--- | :--- | :---: | :--- | :--- |
| **1** | **Canonical Validation Plan (v1.1.6)** | [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) | 104,949 | `59161BF3FFEFB06458DD2B7CA8F039F5DB2BF2A14A59E2BAECB960527348754A` | Canonical Root Reference |
| **2** | **Workspace Mirror Plan** | `hotel-management-system-main/docs/phase2b-validation-plan.md` | 104,949 | `59161BF3FFEFB06458DD2B7CA8F039F5DB2BF2A14A59E2BAECB960527348754A` | 100% Byte-Identical to Item 1 |
| **3** | **Brain Artifact Mirror Plan** | `phase2b-validation-plan.md` | 104,949 | `59161BF3FFEFB06458DD2B7CA8F039F5DB2BF2A14A59E2BAECB960527348754A` | 100% Byte-Identical to Item 1 |
| **4** | **Canonical Correction Report (Report 57)** | [`project-audit/phase2b-v1.1.6-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-g1-correction-report.md) | 45,925 | `7BBC89E206C8DC560F348537670DE41CF8670D56CFEFEFEE19FF8DFB37248B7C` | Canonical Root Reference |
| **5** | **Workspace Mirror Report 57** | `hotel-management-system-main/project-audit/phase2b-v1.1.6-g1-correction-report.md` | 45,925 | `7BBC89E206C8DC560F348537670DE41CF8670D56CFEFEFEE19FF8DFB37248B7C` | 100% Byte-Identical to Item 4 |
| **6** | **Brain Artifact Mirror Report 57** | `phase2b-v1.1.6-g1-correction-report.md` | 45,925 | `7BBC89E206C8DC560F348537670DE41CF8670D56CFEFEFEE19FF8DFB37248B7C` | 100% Byte-Identical to Item 4 |
| **7** | **Preserved Validation Plan (v1.1.5)** | [`docs/phase2b-validation-plan-v1.1.5.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.5.md) | 81,210 | `85EBAECAF22896525A25B3AADF94932E08ADCD93D5D641E0E7E1E4150E96BD21` | Preserved Historical Baseline |
| **8** | **Preserved Correction Report (Report 56)** | [`project-audit/phase2b-v1.1.5-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-g1-correction-report.md) | 29,906 | `6567C94B6213DD360B42E088281492352629BDB2842527CF0FE9A949A44CCADC` | Preserved Historical Baseline |
| **9** | **Preserved Phase 2A Archive** | [`stayhub-phase2a-source-closure.zip`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/stayhub-phase2a-source-closure.zip) | 429,619 | `DC02E1FD40F3151DBF5ED5680C8C8A95B659D2E9D4F451C053EDE14F4ED61266` | Preserved Baseline (Independently Verified) |
| **10** | **Preserved Standalone Manifest** | [`phase2a-source-closure-manifest.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/phase2a-source-closure-manifest.md) | 18,205 | `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17` | Preserved Baseline (Independently Verified) |
| **11** | **Archive Internal Manifest Entry** | `phase2a-source-closure-manifest.md` inside ZIP | 18,205 | `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17` | 100% Byte-Identical to Item 10 |
| **12** | **Preserved Standalone Report 53** | [`project-audit/53-phase2a-final-source-closure.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/53-phase2a-final-source-closure.md) | 25,989 | `FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080` | Preserved Baseline (Independently Verified) |
| **13** | **Archive Internal Report 53 Entry** | `project-audit/53-phase2a-final-source-closure.md` inside ZIP | 25,989 | `FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080` | 100% Byte-Identical to Item 12 |

---

## 2. Parity & Baseline Notes

1. **Plan Mirror Parity:** Items 1, 2, and 3 are byte-for-byte identical, each measuring exactly 104,949 bytes with identical SHA-256 hash `59161BF3FFEFB06458DD2B7CA8F039F5DB2BF2A14A59E2BAECB960527348754A`.
2. **Report 57 Mirror Parity:** Items 4, 5, and 6 are byte-for-byte identical, each measuring exactly 45,925 bytes with identical SHA-256 hash `7BBC89E206C8DC560F348537670DE41CF8670D56CFEFEFEE19FF8DFB37248B7C`.
3. **Preserved v1.1.5 Deliverables:** Items 7 and 8 preserve the v1.1.5 baseline deliverables without alteration.
4. **Verified Phase 2A Archive:** Item 9 measures exactly 429,619 bytes with verified SHA-256 `DC02E1FD40F3151DBF5ED5680C8C8A95B659D2E9D4F451C053EDE14F4ED61266`.
5. **Verified Phase 2A Manifest Consistency:** The standalone manifest on disk (Item 10) and internal manifest entry inside the Phase 2A archive (Item 11) each measure exactly 18,205 bytes and share identical SHA-256 hash `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17`.
6. **Verified Phase 2A Audit Report 53 Consistency:** The standalone Audit Report 53 on disk (Item 12) and internal Report 53 entry inside the Phase 2A archive (Item 13) each measure exactly 25,989 bytes and share identical SHA-256 hash `FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080`.
7. **Phase 2A Deliverables Integrity:** The Phase 2A source closure package, manifest, and Audit Report 53 were not modified during this planning pass and retain their approved baseline hashes.

---

## 3. Strict Governance Assertion

- **GATE G0:** **PASSED** (Phase 2A Source Closure accepted).
- **GATE G1:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED.**
- **GATE G2:** **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED.**
- **GATES G3–G4:** **UNAUTHORIZED / BLOCKED.**
- **GATES G5–G6:** **UNAUTHORIZED / BLOCKED.**
- **Gate Non-Transitivity:** Formal acceptance of Gate G1, when granted upon independent evaluation, does NOT automatically authorize Gate G2 or any subsequent gate. Local database provisioning requires separate, explicit instruction.
