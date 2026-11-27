# STAYHUB PMS — PHASE 2B (GATE G1) DETACHED CHECKSUM REGISTER

**Document Reference:** `project-audit/phase2b-v1.1.7-checksum-register.md`  
**Associated Canonical Plan:** [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) (Version 1.1.7)  
**Associated Correction Report:** [`project-audit/phase2b-v1.1.7-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-g1-correction-report.md) (Report 58)  
**Associated Separate Attestation:** [`project-audit/phase2b-v1.1.7-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-checksum-attestation.md)  
**Date of Computation:** 2026-11-27T10:15:00+05:30  
**Verification Method:** Physical disk verification and author-computed cryptographic hashing using Python `hashlib.sha256()`  
**Attestation of Independent Review:** **Hashes recorded herein are author-computed, except for independently verified Phase 2A baselines. All Phase 2B candidate hashes remain author-computed until independently recomputed against the actual files. No claim of independent verification by reviewing authorities is made until files have been independently inspected and validated.**  
**Self-Hash Exclusion Note:** In strict adherence to cryptographic hygiene, this register does not contain its own self-hash to prevent circular mutation. The authentic size and SHA-256 digest of this file are certified in the separate detached document `project-audit/phase2b-v1.1.7-checksum-attestation.md`.  
**Governance Phase:** GATE G1 — PLANNING AND STATIC PREPARATION ONLY  
**Approval Status:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED**  
**Gate G2 Status:** **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED**  

---

## 1. Cryptographic Checksum Inventory

The table below records the exact file paths, byte sizes, computed SHA-256 hashes, and mirror parity verification results for all deliverables in the Phase 2B v1.1.7 planning package, preserved v1.1.6 baselines, preserved v1.1.5 baselines, and verified Phase 2A baselines:

| Item # | File Role | Exact File Path | File Size (Bytes) | SHA-256 Digest | Mirror Comparison Result |
| :---: | :--- | :--- | :---: | :--- | :--- |
| **1** | **Canonical Validation Plan (v1.1.7)** | [`docs/phase2b-validation-plan.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan.md) | 108,413 | `63A279DFB7708F6F2B90AC6802F91F78B87C38AF48EEE3B4BA6F4865ADFE7A72` | Canonical Root Reference |
| **2** | **Workspace Mirror Plan** | `hotel-management-system-main/docs/phase2b-validation-plan.md` | 108,413 | `63A279DFB7708F6F2B90AC6802F91F78B87C38AF48EEE3B4BA6F4865ADFE7A72` | 100% Byte-Identical to Item 1 |
| **3** | **Brain Artifact Mirror Plan** | `phase2b-validation-plan.md` | 108,413 | `63A279DFB7708F6F2B90AC6802F91F78B87C38AF48EEE3B4BA6F4865ADFE7A72` | 100% Byte-Identical to Item 1 |
| **4** | **Canonical Correction Report (Report 58)** | [`project-audit/phase2b-v1.1.7-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.7-g1-correction-report.md) | 24,047 | `E12A99E8B65D959364CF6CDB0E3B002FED1BA00A27EE01CF3D78BFB1BA282D60` | Canonical Root Reference |
| **5** | **Workspace Mirror Report 58** | `hotel-management-system-main/project-audit/phase2b-v1.1.7-g1-correction-report.md` | 24,047 | `E12A99E8B65D959364CF6CDB0E3B002FED1BA00A27EE01CF3D78BFB1BA282D60` | 100% Byte-Identical to Item 4 |
| **6** | **Brain Artifact Mirror Report 58** | `phase2b-v1.1.7-g1-correction-report.md` | 24,047 | `E12A99E8B65D959364CF6CDB0E3B002FED1BA00A27EE01CF3D78BFB1BA282D60` | 100% Byte-Identical to Item 4 |
| **7** | **Preserved Validation Plan (v1.1.6)** | [`docs/phase2b-validation-plan-v1.1.6.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.6.md) | 104,949 | `59161BF3FFEFB06458DD2B7CA8F039F5DB2BF2A14A59E2BAECB960527348754A` | Preserved Historical Baseline |
| **8** | **Preserved Correction Report (Report 57)** | [`project-audit/phase2b-v1.1.6-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-g1-correction-report.md) | 45,925 | `7BBC89E206C8DC560F348537670DE41CF8670D56CFEFEFEE19FF8DFB37248B7C` | Preserved Historical Baseline |
| **9** | **Preserved Checksum Register (v1.1.6)** | [`project-audit/phase2b-v1.1.6-checksum-register.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-checksum-register.md) | 7,939 | `328EE919CF39A0121F47F1A622CFD026F4AE1ED3CF84114C272ED864DB21CF06` | Preserved Historical Baseline |
| **10** | **Preserved Checksum Attestation (v1.1.6)** | [`project-audit/phase2b-v1.1.6-checksum-attestation.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.6-checksum-attestation.md) | 4,140 | `FEEF71011EC71E4597018FFCBB2B54241C5BE835DAE5C26DA4081A14CAC8F73E` | Preserved Historical Baseline |
| **11** | **Preserved Validation Plan (v1.1.5)** | [`docs/phase2b-validation-plan-v1.1.5.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/docs/phase2b-validation-plan-v1.1.5.md) | 81,210 | `85EBAECAF22896525A25B3AADF94932E08ADCD93D5D641E0E7E1E4150E96BD21` | Preserved Historical Baseline |
| **12** | **Preserved Correction Report (Report 56)** | [`project-audit/phase2b-v1.1.5-g1-correction-report.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/phase2b-v1.1.5-g1-correction-report.md) | 29,906 | `6567C94B6213DD360B42E088281492352629BDB2842527CF0FE9A949A44CCADC` | Preserved Historical Baseline |
| **13** | **Preserved Phase 2A Archive** | [`stayhub-phase2a-source-closure.zip`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/stayhub-phase2a-source-closure.zip) | 429,619 | `DC02E1FD40F3151DBF5ED5680C8C8A95B659D2E9D4F451C053EDE14F4ED61266` | Preserved Baseline (Independently Verified) |
| **14** | **Preserved Standalone Manifest** | [`phase2a-source-closure-manifest.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/phase2a-source-closure-manifest.md) | 18,205 | `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17` | Preserved Baseline (Independently Verified) |
| **15** | **Archive Internal Manifest Entry** | `phase2a-source-closure-manifest.md` inside ZIP | 18,205 | `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17` | 100% Byte-Identical to Item 14 |
| **16** | **Preserved Standalone Report 53** | [`project-audit/53-phase2a-final-source-closure.md`](file:///c:/Users/anirb/Downloads/hotel-management-system-main/project-audit/53-phase2a-final-source-closure.md) | 25,989 | `FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080` | Preserved Baseline (Independently Verified) |
| **17** | **Archive Internal Report 53 Entry** | `project-audit/53-phase2a-final-source-closure.md` inside ZIP | 25,989 | `FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080` | 100% Byte-Identical to Item 16 |

---

## 2. Parity & Baseline Notes

1. **Plan Mirror Parity:** Items 1, 2, and 3 are byte-for-byte identical, each measuring exactly 108,413 bytes with identical SHA-256 hash `63A279DFB7708F6F2B90AC6802F91F78B87C38AF48EEE3B4BA6F4865ADFE7A72`.
2. **Report 58 Mirror Parity:** Items 4, 5, and 6 are byte-for-byte identical, each measuring exactly 24,047 bytes with identical SHA-256 hash `E12A99E8B65D959364CF6CDB0E3B002FED1BA00A27EE01CF3D78BFB1BA282D60`.
3. **Preserved v1.1.6 Deliverables:** Items 7, 8, 9, and 10 preserve the v1.1.6 baseline deliverables without alteration.
4. **Preserved v1.1.5 Deliverables:** Items 11 and 12 preserve the v1.1.5 baseline deliverables without alteration.
5. **Verified Phase 2A Archive:** Item 13 measures exactly 429,619 bytes with verified SHA-256 `DC02E1FD40F3151DBF5ED5680C8C8A95B659D2E9D4F451C053EDE14F4ED61266`.
6. **Verified Phase 2A Manifest Consistency:** The standalone manifest on disk (Item 14) and internal manifest entry inside the Phase 2A archive (Item 15) each measure exactly 18,205 bytes and share identical SHA-256 hash `CF15AE211A5AD054B00BEB1A0082E1F52E940DEE1AE91F6E26F6D9ABAAE8AE17`.
7. **Verified Phase 2A Audit Report 53 Consistency:** The standalone Audit Report 53 on disk (Item 16) and internal Report 53 entry inside the Phase 2A archive (Item 17) each measure exactly 25,989 bytes and share identical SHA-256 hash `FD113F5ED2A390FD3A4558592AD8E72D1278B1ECA694406D7E00C6150A7E8080`.
8. **Phase 2A Deliverables Integrity:** The Phase 2A source closure package, manifest, and Audit Report 53 were not modified during this planning pass and retain their approved baseline hashes.

---

## 3. Strict Governance Assertion

- **GATE G0:** **PASSED** (Phase 2A Source Closure accepted).
- **GATE G1:** **SUBMITTED FOR INDEPENDENT REVIEW; NOT SELF-APPROVED.**
- **GATE G2:** **STRICTLY LOCKED; NO PROVISIONING AUTHORIZED.**
- **GATES G3–G4:** **UNAUTHORIZED / BLOCKED.**
- **GATES G5–G6:** **UNAUTHORIZED / BLOCKED.**
- **Gate Non-Transitivity:** Formal acceptance of Gate G1, when granted upon independent evaluation, does NOT automatically authorize Gate G2 or any subsequent gate. Local database provisioning requires separate, explicit instruction.
