# STAYHUB PMS — PLATFORM ADMIN BOOTSTRAP OPERATIONAL RUNBOOK
## Production Standard Operating Procedure (SOP) & Security Protocol (FIX-11)

**Milestone:** Phase 2A Architecture Closure  
**Audience:** Platform Security Engineers, Lead Site Reliability Engineers (SRE), Authorized DevOps Operators  
**Classification:** Internal Restricted — Operational Security Runbook  
**Execution Boundary:** Zero Secrets in Source Control — Out-of-Band Service Role Orchestration Only  

---

## 1. Scope & Objective

This Standard Operating Procedure (SOP) governs the initial provisioning and establishment of the primary Platform Administrator account for StayHub PMS. 

Under the hardened Phase 2A security model:
- No default or placeholder provisioning hashes exist in SQL migrations or source control.
- Initial platform admin elevation cannot be triggered by arbitrary authenticated users.
- The database enforces a two-step cryptographic handshake:
  1. **Arming Phase:** Injection of a SHA-256 token hash via `arm_platform_admin_bootstrap(p_hash)` strictly by `service_role`.
  2. **Cutover Phase:** Execution of `bootstrap_initial_platform_admin(target_user_id, raw_secret)` strictly by `service_role`.
- Upon successful execution, the provisioning hash is permanently retired (`NULL`), and the singleton state is irrevocably locked (`is_bootstrapped = TRUE`).

---

## 2. Operational Roles & Separation of Duties

| Role | Responsibility | Authorized Identity Context |
| :--- | :--- | :--- |
| **Security Lead (Token Generator)** | Generates high-entropy provisioning secret; derives SHA-256 hash; securely transmits secret to Operator via encrypted channel (e.g. 1Password / Secret Manager). | Ephemeral secure environment (air-gapped or memory-only). |
| **Platform Operator (Arming)** | Injects SHA-256 token hash into database via secure deployment pipeline / Supabase CLI using `service_role` credentials. Never sees raw secret. | CI/CD deployment runner or break-glass bastion. |
| **System Provisioner (Cutover)** | Calls `bootstrap_initial_platform_admin` using the raw token to elevate the pre-verified target user profile UUID. | Automated provisioning script or authenticated break-glass operator. |
| **Compliance Auditor** | Verifies immutable audit records in `platform_admin_audit_events`. | Platform Auditor (read-only audit access). |

---

## 3. Step-by-Step Execution Protocol

### Step 1: Trusted Token Generation (CSPRNG)
The Security Lead generates a cryptographically secure random token (minimum 256 bits of entropy) in an ephemeral terminal. **No token or hash is ever committed to source control.**

```bash
# Generate high-entropy 32-byte hexadecimal secret (64 characters)
RAW_SECRET=$(openssl rand -hex 32)

# Compute SHA-256 hash of the raw secret
TOKEN_HASH=$(echo -n "$RAW_SECRET" | sha256sum | awk '{print $1}')

# Verify minimum length requirements (>= 32 chars)
echo "Secret generated in memory. Token hash derived successfully."
```

> [!CAUTION]
> **PREVENTION OF LOG AND SHELL EXPOSURE**:
> Prepend commands with a leading space in bash/zsh to prevent history logging (`HISTCONTROL=ignorespace`), or run within an ephemeral container. Never write raw tokens to disk or shell configuration files.

---

### Step 2: Secure Out-of-Band Arming
The Platform Operator injects the derived hash into the target database using the `service_role` connection:

```sql
-- Executed strictly as service_role in target environment:
SELECT public.arm_platform_admin_bootstrap('<TOKEN_HASH_HEX_STRING>');
```

**Database Invariant Checks:**
- Verifies caller is `service_role` or administrative superuser.
- Asserts `p_provisioning_token_hash` is non-empty and $ge 32$ characters.
- Asserts `is_bootstrapped = FALSE`.
- Updates `platform_admin_bootstrap_state.provisioning_token_hash`.

---

### Step 3: Target Profile Pre-Verification
The System Provisioner confirms the target user has registered and their profile exists in `public.profiles`:

```sql
SELECT id, email, full_name, is_platform_admin 
FROM public.profiles 
WHERE email = 'authorized.platform.lead@stayhub.internal';
```

Record the target user's UUID: `<TARGET_PROFILE_UUID>`.

---

### Step 4: Atomic Bootstrap Cutover
Execute the bootstrap elevation routine using the raw secret and target UUID via `service_role`:

```sql
-- Executed strictly as service_role:
SELECT public.bootstrap_initial_platform_admin(
    '<TARGET_PROFILE_UUID>'::uuid,
    '<RAW_SECRET_STRING>'
);
```

**Expected Output:**
```json
{
  "success": true,
  "target_user_id": "<TARGET_PROFILE_UUID>",
  "bootstrapped_at": "2026-11-23T00:00:00.000Z",
  "initial_admin_id": "<TARGET_PROFILE_UUID>",
  "audit_logged": true,
  "message": "Initial platform administrator successfully provisioned and bootstrap permanently closed"
}
```

> [!NOTE]
> **RECONCILED RESPONSE CONTRACT (FIX-E)**:
> The JSON response returned by `bootstrap_initial_platform_admin` contains `success` (true), `target_user_id`, `bootstrapped_at`, `initial_admin_id`, `audit_logged` (true), and `message`. The nonexistent placeholder field `status: PLATFORM_ADMIN_ACTIVATED` has been removed.

**Atomic Cutover Actions Enforced by Database:**
1. Singleton row is locked with `FOR UPDATE`.
2. Verifies `is_bootstrapped = FALSE` (throws `BOOTSTRAP_ALREADY_COMPLETED` if true).
3. Verifies `provisioning_token_hash IS NOT NULL` (throws `BOOTSTRAP_NOT_ARMED` if un-armed).
4. Verifies SHA-256 match between `p_provisioning_secret` and stored hash.
5. Elevates target profile: `UPDATE public.profiles SET is_platform_admin = TRUE`.
6. Sets `is_bootstrapped = TRUE`.
7. **Secret Retirement:** Sets `provisioning_token_hash = NULL` in the same atomic transaction.
8. Writes immutable audit log to `platform_admin_audit_events`.

---

### Step 5: Audit Verification & Accountability
The Compliance Auditor verifies that the bootstrap event was logged with exact system attributes:

```sql
SELECT id, actor_id, target_id, operation, reason, created_at
FROM public.platform_admin_audit_events
WHERE operation = 'BOOTSTRAP';
```

**Verification Invariants:**
- `operation = 'BOOTSTRAP'`.
- `target_id` matches the intended `<TARGET_PROFILE_UUID>`.
- `actor_id` is `NULL` (denoting system-level `service_role` provisioning).
- `reason` contains `INITIAL_BOOTSTRAP`.

---

## 4. Secret Retirement & Rotation Policies

1. **Automatic One-Time Invalidation:**
   The provisioning secret is automatically retired and rendered permanently inert upon cutover because `provisioning_token_hash` is wiped to `NULL`. Replay with the same token will fail with `BOOTSTRAP_ALREADY_COMPLETED`.
2. **Subsequent Administrator Provisioning:**
   Once bootstrapped, all future platform admin elevations must be performed by active platform administrators using the authenticated procedure `system_set_platform_admin_status(target_id, is_admin, reason)`. The bootstrap routine can never be invoked again.
3. **No Re-Opening on Demotion:**
   Even if the initial administrator is later demoted or leaves the organization, the database maintains `is_bootstrapped = TRUE`. Initial bootstrap is permanently closed for the lifecycle of the database instance.

---

## 5. Failure Scenarios & Recovery Procedures

| Failure Scenario | Error Code / Behavior | Root Cause | Recovery Protocol |
| :--- | :--- | :--- | :--- |
| **Un-armed Execution** | `BOOTSTRAP_NOT_ARMED` | Step 2 was skipped or hash was null. | Re-run Step 2 (`arm_platform_admin_bootstrap`) via `service_role`. |
| **Credential Mismatch** | `INVALID_CREDENTIAL` | Raw secret passed in Step 4 does not match the hash provided in Step 2. | Re-arm with correct hash or generate a fresh pair. |
| **Target Missing** | `TARGET_PROFILE_NOT_FOUND` | Target user has not completed initial registration in `public.profiles`. | Ensure user signs up first; re-run Step 4 with valid profile UUID. |
| **Caller Unauthorized** | `PERMISSION_DENIED` | Caller is an ordinary authenticated user or anonymous. | Execute strictly via authenticated `service_role` context. |
| **Already Bootstrapped** | `BOOTSTRAP_ALREADY_COMPLETED` | Database has already completed cutover. | Elevate additional admins via `system_set_platform_admin_status` by existing admins. |

---

## 6. Audit Trail Immutability Guarantee

All bootstrap operations are permanently protected by database triggers:
- `platform_admin_audit_events` cannot be updated or deleted (`trg_lock_platform_admin_audit_events_immutability` via `prevent_audit_mutation()`).
- `platform_admin_bootstrap_state` singleton constraint prevents duplicate states (`singleton_id = TRUE`).
- Table RLS permits `SELECT` exclusively to verified platform administrators.
