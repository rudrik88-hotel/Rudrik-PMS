# STAYHUB PMS — PHASE 4: COMPLETE BILLING, FOLIO & NIGHT AUDIT EXTRACTION

**Document Reference:** `project-audit/18-billing-folio-and-night-audit-implementation.md`  
**Classification:** Enterprise Hospitality Financial Audit & Transaction Architecture  
**System Under Audit:** StayHub PMS (Next.js 16.3 + PostgreSQL 16 on Supabase)  
**Audit Scope:** Guest Folio Lifecycle, Charge Posting, Payment Processing, Invoices & GST, Checkout Engine, Night Audit Gaps, and Financial Integrity  
**Date:** November 18, 2026  

---

## 1. Executive Architecture Summary

StayHub's financial subsystem operates on an **event-audited double-entry style ledger** anchored by seven primary tables in PostgreSQL: `guest_folios`, `folio_charges`, `folio_payments`, `folio_refunds`, `invoices`, `invoice_items`, and `folio_events`.

### Core Architectural Discoveries

1. **Transactional Integrity via PL/pgSQL Stored Procedures:**
   All critical financial mutations (creating folios, posting charges, recording payments, issuing refunds, generating invoices, and checking out stays) are encapsulated inside `SECURITY DEFINER` PostgreSQL functions (`public.get_or_create_stay_folio`, `public.post_room_charges_for_stay`, `public.post_restaurant_order_to_folio`, `public.record_folio_payment`, `public.refund_folio_payment`, `public.check_out_stay`, `public.generate_invoice`). Next.js Server Actions act as thin authentication, permission-checking, and cache-revalidation wrappers around these database RPCs.

2. **Trigger-Enforced Immutability & Tenant Scoping:**
   Unlike standard CRUD web apps, StayHub enforces financial immutability at the database engine level via PostgreSQL triggers:
   - `trg_prevent_folio_charges_mutation` blocks any `UPDATE` on posted charge amounts, unit prices, or tax values.
   - `trg_prevent_folio_payments_mutation` blocks any `UPDATE` on payment amounts, currency, or methods.
   - `trg_prevent_folio_events_mutation` blocks any `DELETE` or `UPDATE` on the `folio_events` audit log.
   - `trg_check_guest_folio_tenant`, `trg_check_folio_charge_tenant`, `trg_check_folio_payment_tenant`, and `trg_check_folio_refund_tenant` enforce relational cross-tenant and cross-stay integrity before rows can be written.

3. **Upfront Lump-Sum Room Charge Posting vs. Daily Night Audit Accrual:**
   In enterprise PMS systems (e.g., Oracle Opera, Amadeus), room charges and taxes are accrued on a night-by-night basis during a scheduled midnight **Night Audit**. In StayHub, room charges are posted as a **single upfront lump-sum charge** (`v_nights = GREATEST(1, expected_check_out_date - check_in_date)`) when the guest checks in (`assign_room_and_check_in_guest` or `post_room_charges_for_stay`).

4. **Absence of Night Audit Engine:**
   StayHub has **no automated Night Audit daemon**, no business date rollover table (it relies on PostgreSQL server `CURRENT_DATE`), no end-of-day trial balance closure, and no automated room charge posting cron. If a guest checks out early or extends, staff must manually adjust or void charges.

5. **Atomic Checkout Engine:**
   Front Desk checkout (`check_out_stay`) is fully atomic. In a single PostgreSQL transaction, it verifies that the folio balance is settled (`balance_due <= 0` or authorized via `p_allow_unpaid_override`), updates folio status to `CLOSED` or `SETTLED`, transitions stay status to `CHECKED_OUT`, sets room status to `DIRTY`, schedules an automated housekeeping cleaning task, completes the parent reservation if all rooms are checked out, and revokes active QR guest sessions.

---

## 2. Folio & Financial Data Flow Diagram

```mermaid
flowchart TD
    subgraph S1["1. Check-In & Folio Creation"]
        A["Guest Arrives / Front Desk Check-in"] --> B["RPC: check_in_reservation_room / assign_room_and_check_in_guest"]
        B --> C["RPC: get_or_create_stay_folio"]
        C --> D[("Table: guest_folios<br/>status='OPEN'")]
        D --> E["RPC: post_room_charges_for_stay"]
        E --> F[("Table: folio_charges<br/>type='ROOM', source='STAY'<br/>(Lump Sum: Nights × Rate + GST)")]
        E --> G[("Table: folio_events<br/>type='CHARGE_POSTED'")]
    end

    subgraph S2["2. In-Stay Incidentals & Services"]
        H["Restaurant / In-Room Dining Order"] --> I["RPC: post_restaurant_order_to_folio"]
        J["Spa, Laundry, Extra Bed, Minibar"] --> K["RPC: post_manual_folio_charge"]
        I --> L[("Table: folio_charges<br/>type='RESTAURANT' / 'ROOM_SERVICE'")]
        K --> M[("Table: folio_charges<br/>type='SERVICE' / 'OTHER'")]
    end

    subgraph S3["3. Payments & Settlements"]
        N["Payment Collected<br/>(Cash, UPI, Card, Online)"] --> O["RPC: record_folio_payment"]
        O --> P[("Table: folio_payments<br/>status='COMPLETED'")]
        P --> Q["RPC: get_folio_balance"]
        Q --> R{"balance_due <= 0 ?"}
        R -- Yes --> S["Update guest_folios.status = 'SETTLED'"]
        R -- No --> T["guest_folios remains 'OPEN'"]
        U["Refund Requested"] --> V["RPC: refund_folio_payment"]
        V --> W[("Table: folio_refunds")]
        W --> X["Re-evaluate: update guest_folios.status = 'OPEN'"]
    end

    subgraph S4["4. Checkout & Invoicing"]
        Y["Front Desk Departure Clicked"] --> Z["RPC: check_out_stay"]
        Z --> AA{"Balance Check<br/>(balance_due <= 0 OR override)"}
        AA -- Blocked --> AB["RAISE EXCEPTION: Unsettled Balance"]
        AA -- Allowed --> AC["Atomic Transaction:"]
        AC --> AD["1. guest_folios.status = 'CLOSED' / 'SETTLED'"]
        AC --> AE["2. stays.status = 'CHECKED_OUT'"]
        AC --> AF["3. rooms.status = 'DIRTY'"]
        AC --> AG["4. housekeeping_tasks.create(CLEANING)"]
        AC --> AH["5. reservations.status = 'COMPLETED'"]
        AC --> AI["6. guest_sessions.revoked_at = now()"]
        AC --> AJ["RPC: generate_invoice"]
        AJ --> AK[("Table: invoices")]
        AJ --> AL[("Table: invoice_items (Snapshots)")]
    end

    D -.-> L
    D -.-> M
    L -.-> Q
    M -.-> Q
    F -.-> Q
```

---

## 3. Table-by-Table Relationship Map

### 3.1 `guest_folios`
- **Source Migration:** `supabase/migrations/20260925000018_create_billing_and_folios.sql` (Lines 54–73)
- **Primary Key:** `id` (`uuid`, default `gen_random_uuid()`)
- **Foreign Keys:**
  - `property_id` &rarr; `public.properties(id)` `ON DELETE CASCADE`
  - `stay_id` &rarr; `public.stays(id)` `ON DELETE CASCADE`
  - `guest_id` &rarr; `public.guests(id)` `ON DELETE RESTRICT`
  - `reservation_id` &rarr; `public.reservations(id)` `ON DELETE CASCADE`
  - `created_by` &rarr; `public.profiles(id)` `ON DELETE NO ACTION`
  - `updated_by` &rarr; `public.profiles(id)` `ON DELETE NO ACTION`
- **Unique Constraints:**
  - `uq_guest_folios_property_number`: `UNIQUE (property_id, folio_number)`
  - Partial Unique Index: `idx_guest_folios_single_active_stay` on `(property_id, stay_id) WHERE status IN ('OPEN', 'SETTLED')`
- **Status Enum (CHECK Constraint):**
  - `'OPEN'`: Active guest stay; charges and payments may be posted.
  - `'SETTLED'`: All charges balanced by payments (`balance_due <= 0`), but guest is still in-house or folio not finalized.
  - `'CLOSED'`: Stay checked out; final balance settled or authorized override applied.
  - `'VOID'`: Cancelled folio. No further charges or payments permitted.
- **Can a reservation have multiple folios?**  
  **Yes, across multiple rooms/stays**, but each physical `stay_id` is restricted to **exactly one active folio** at any time by `idx_guest_folios_single_active_stay`. In multi-room reservations (`reservation_rooms`), each room creates an independent `stay_id`, and therefore has its own separate `guest_folio`. Split billing (e.g. Master Company Folio A + Personal Incidentals Folio B for the *same* stay) is **not supported** in the current schema.

---

### 3.2 `folio_charges`
- **Source Migration:** `supabase/migrations/20260925000018_create_billing_and_folios.sql` (Lines 82–111)
- **Primary Key:** `id` (`uuid`)
- **Foreign Keys:**
  - `property_id` &rarr; `public.properties(id)` `ON DELETE CASCADE`
  - `folio_id` &rarr; `public.guest_folios(id)` `ON DELETE CASCADE`
  - `stay_id` &rarr; `public.stays(id)` `ON DELETE CASCADE`
  - `guest_id` &rarr; `public.guests(id)` `ON DELETE RESTRICT`
  - `source_id` &rarr; Polymorphic ID (`uuid`, NULL permitted). Points to `reservation_rooms.id`, `stays.id`, or `restaurant_orders.id`.
  - `created_by` &rarr; `public.profiles(id)`
- **Check Constraints:**
  - `chk_folio_charges_amounts`: `CHECK (unit_price >= 0 AND subtotal >= 0 AND total_amount >= 0)`
  - `charge_type`: `CHECK (charge_type IN ('ROOM', 'RESTAURANT', 'ROOM_SERVICE', 'SERVICE', 'TAX', 'DISCOUNT', 'ADJUSTMENT', 'OTHER'))`
  - `source_type`: `CHECK (source_type IN ('STAY', 'RESTAURANT_ORDER', 'GUEST_SERVICE_REQUEST', 'MANUAL', 'OTHER'))`
  - `quantity > 0` and `discount_amount >= 0` and `tax_amount >= 0`
- **Idempotency Index:**
  - `idx_folio_charges_source_unique`: `UNIQUE (property_id, source_type, source_id) WHERE source_id IS NOT NULL AND voided_at IS NULL`
- **Immutability Enforcement:**
  - Trigger `trg_prevent_folio_charges_mutation` strictly prohibits changing financial terms (`unit_price`, `subtotal`, `discount_amount`, `tax_amount`, `total_amount`, `currency`, `source_id`, `charge_type`) after insertion. Staff must void and recreate or post an adjustment.

---

### 3.3 `folio_payments`
- **Source Migration:** `supabase/migrations/20260925000018_create_billing_and_folios.sql` (Lines 118–135)
- **Primary Key:** `id` (`uuid`)
- **Foreign Keys:**
  - `property_id` &rarr; `public.properties(id)` `ON DELETE CASCADE`
  - `folio_id` &rarr; `public.guest_folios(id)` `ON DELETE CASCADE`
  - `stay_id` &rarr; `public.stays(id)` `ON DELETE CASCADE`
  - `guest_id` &rarr; `public.guests(id)` `ON DELETE RESTRICT`
  - `received_by` &rarr; `public.profiles(id)`
- **Payment Methods (CHECK Constraint):**
  - `'CASH'`, `'CARD'`, `'UPI'`, `'BANK_TRANSFER'`, `'ONLINE'`, `'WALLET'`, `'OTHER'`
- **Payment Status (CHECK Constraint):**
  - `'PENDING'`, `'COMPLETED'`, `'VOIDED'`, `'REFUNDED'`, `'PARTIALLY_REFUNDED'`
- **Unique Constraint:**
  - `uq_folio_payments_property_ref`: `UNIQUE (property_id, payment_reference)`
- **Immutability Enforcement:**
  - Trigger `trg_prevent_folio_payments_mutation` prohibits modifying `amount`, `currency`, `payment_reference`, or `payment_method` once written.

---

### 3.4 `folio_refunds`
- **Source Migration:** `supabase/migrations/20260925000018_create_billing_and_folios.sql` (Lines 142–153)
- **Primary Key:** `id` (`uuid`)
- **Foreign Keys:**
  - `payment_id` &rarr; `public.folio_payments(id)` `ON DELETE RESTRICT`
  - `folio_id` &rarr; `public.guest_folios(id)` `ON DELETE CASCADE`
  - `property_id` &rarr; `public.properties(id)` `ON DELETE CASCADE`
  - `processed_by` &rarr; `public.profiles(id)`
- **Refund Constraints:**
  - Enforced in `refund_folio_payment` RPC: Total completed refunds for a `payment_id` cannot exceed the original payment amount: `v_max_refundable := v_payment.amount - v_prior_refunds`.

---

### 3.5 `invoices` & `invoice_items`
- **Source Migration:** `supabase/migrations/20260925000018_create_billing_and_folios.sql` (Lines 160–205)
- **Primary Key:** `id` (`uuid`)
- **Foreign Keys:**
  - `invoices.folio_id` &rarr; `guest_folios(id)` `ON DELETE CASCADE`
  - `invoice_items.invoice_id` &rarr; `invoices(id)` `ON DELETE CASCADE`
  - `invoice_items.folio_charge_id` &rarr; `folio_charges(id)` `ON DELETE SET NULL`
- **Invoice Status (CHECK Constraint):**
  - `'DRAFT'`, `'ISSUED'`, `'PARTIALLY_PAID'`, `'PAID'`, `'VOID'`
- **Unique Constraint:**
  - `uq_invoices_property_number`: `UNIQUE (property_id, invoice_number)`
- **Historical Snapshotting:**
  - `invoice_items` copies `description`, `quantity`, `unit_price`, `subtotal`, `tax_amount`, and `total_amount` from active `folio_charges` at the moment of generation, insulating the invoice from any downstream changes.

---

### 3.6 `folio_events` (Financial Audit Log)
- **Source Migration:** `supabase/migrations/20260925000018_create_billing_and_folios.sql` (Lines 212–223)
- **Primary Key:** `id` (`uuid`)
- **Columns:** `property_id`, `folio_id`, `event_type`, `actor_type` (`STAFF`, `SYSTEM`, `GUEST`), `actor_profile_id`, `event_data` (`jsonb`), `created_at`.
- **Event Types Recorded:**
  - `'FOLIO_OPENED'`, `'CHARGE_POSTED'`, `'CHARGE_VOIDED'`, `'PAYMENT_RECORDED'`, `'REFUND_PROCESSED'`, `'INVOICE_GENERATED'`, `'INVOICE_VOIDED'`, `'CHECKOUT_SETTLEMENT'`.
- **Strict Immutability:**
  - Trigger `trg_prevent_folio_events_mutation` raises an exception on ANY `DELETE` or `UPDATE` of event metadata.

---

## 4. Function, RPC & Trigger Inventory

| Object Name | Type | Source File & Lines | Security Mode | Description / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `generate_folio_number()` | SQL Function | `20260925000018` L11–23 | `VOLATILE` | Generates random folio identifier: `'FOL-' \|\| UPPER(SUBSTRING(MD5(...) FROM 1 FOR 6))` |
| `generate_invoice_number(property_id)` | SQL Function | `20260925000018` L25–37 | `VOLATILE` | Generates formatted invoice number: `'INV-' \|\| TO_CHAR(CURRENT_DATE, 'YYYYMMDD') \|\| '-' \|\| UPPER(SUBSTRING(...))` |
| `generate_payment_reference()` | SQL Function | `20260925000018` L39–51 | `VOLATILE` | Generates payment reference: `'PAY-' \|\| TO_CHAR(CURRENT_DATE, 'YYYYMMDD') \|\| '-' \|\| UPPER(SUBSTRING(...))` |
| `check_guest_folio_tenant()` | Trigger Function | `20260925000018` L231–263 | `VOLATILE` | Validates that `property_id`, `guest_id`, and `reservation_id` match the parent `stays` record |
| `check_folio_charge_tenant()` | Trigger Function | `20260925000018` L271–303 | `VOLATILE` | Enforces that charges belong to the same property, stay, and guest as the parent folio |
| `check_folio_payment_tenant()` | Trigger Function | `20260925000018` L311–343 | `VOLATILE` | Enforces that payments belong to the same property, stay, and guest as the parent folio |
| `check_folio_refund_tenant()` | Trigger Function | `20260925000018` L351–378 | `VOLATILE` | Enforces that refunds match property and folio of the original payment |
| `prevent_folio_charges_mutation()` | Trigger Function | `20260925000018` L386–404 | `VOLATILE` | Blocks updates to financial amounts on charges once posted |
| `prevent_folio_payments_mutation()` | Trigger Function | `20260925000018` L411–425 | `VOLATILE` | Blocks updates to payment amounts or payment method |
| `prevent_folio_events_mutation()` | Trigger Function | `20260925000018` L432–451 | `VOLATILE` | Rejects any `DELETE` or `UPDATE` on the `folio_events` audit trail |
| `get_folio_balance(folio_id, prop_id)` | PL/pgSQL RPC | `20260925000018` L551–620 | `SECURITY DEFINER` | Calculates dynamic totals: `gross_charges - (payments - refunds) = balance_due` |
| `get_or_create_stay_folio(...)` | PL/pgSQL RPC | `20260925000018` L623–718 | `SECURITY DEFINER` | Resolves existing `OPEN` or `SETTLED` folio for stay; inserts new folio and logs `FOLIO_OPENED` if none exists |
| `post_room_charges_for_stay(...)` | PL/pgSQL RPC | `20260925000018` L722–877 | `SECURITY DEFINER` | Computes stay length (`nights * rate + 12% GST`), verifies idempotency, and inserts `folio_charges` row |
| `post_restaurant_order_to_folio(...)` | PL/pgSQL RPC | `20260927000005` L8–153 | `SECURITY DEFINER` | Posts completed restaurant/room service bill to guest folio with idempotency guard on `p_order_id` |
| `post_manual_folio_charge(...)` | PL/pgSQL RPC | `20260925000018` L1018–1128 | `SECURITY DEFINER` | Staff action to post custom service charges (Minibar, Laundry, Extra Bed, Damage fee) |
| `void_folio_charge(...)` | PL/pgSQL RPC | `20260925000018` L1130–1190 | `SECURITY DEFINER` | Soft-voids a charge by setting `voided_at = now()` and `void_reason`; logs audit event |
| `record_folio_payment(...)` | PL/pgSQL RPC | `20260928000001` L475–595 | `SECURITY DEFINER` | Inserts completed payment, recalculates balance, and auto-settles folio if `balance_due <= 0` |
| `refund_folio_payment(...)` | PL/pgSQL RPC | `20260925000018` L1300–1420 | `SECURITY DEFINER` | Validates refundable limit, records refund, updates payment status, and re-opens folio |
| `generate_invoice(...)` | PL/pgSQL RPC | `20260928000001` L600–748 | `SECURITY DEFINER` | Generates invoice, freezes line items into `invoice_items`, and sets status `PAID` or `ISSUED` |
| `void_invoice(...)` | PL/pgSQL RPC | `20260925000018` L1581–1640 | `SECURITY DEFINER` | Sets `invoice_status = 'VOID'`, timestamps `voided_at`, and logs `INVOICE_VOIDED` audit event |
| `check_out_stay(...)` | PL/pgSQL RPC | `20260928000002` L4–217 | `SECURITY DEFINER` | Atomic front-desk checkout: checks balance, closes folio, dirties room, creates housekeeping task |
| `search_active_room_folio(...)` | PL/pgSQL RPC | `20260928000001` L304–470 | `SECURITY DEFINER` | Searches active folio by room number or guest name for POS counter billing & instant settlement |

---

## 5. Complete Payment & Checkout Lifecycle

### 5.1 Charge Management & Posting Mechanics

#### 1. Room-Night Charges
- Handled by `public.post_room_charges_for_stay` (`supabase/migrations/20260925000018_create_billing_and_folios.sql`, lines 722–877) and `assign_room_and_check_in_guest` (`supabase/migrations/20260928000001_assign_room_and_pos_checkout_engine.sql`, lines 243–284).
- **Calculation Formula:**
  $$\text{nights} = \max(1, \text{expected\_check\_out\_date} - \text{actual\_check\_in\_date})$$
  $$\text{subtotal} = \text{round}(\text{unit\_rate} \times \text{nights}, 2)$$
  $$\text{tax\_amount} = \text{round}(\text{subtotal} \times 0.12, 2) \quad \text{(in post\_room\_charges\_for\_stay)}$$
  $$\text{total\_amount} = \text{subtotal} + \text{tax\_amount}$$
- **Duplicate Posting Protection:** Enforced by unique partial index `idx_folio_charges_source_unique` on `(property_id, source_type, source_id) WHERE source_id IS NOT NULL AND voided_at IS NULL`. Calling `post_room_charges_for_stay` multiple times returns `{"already_posted": true}` without creating duplicate charges.

#### 2. Restaurant & In-Room Dining Charges
- Handled by `public.post_restaurant_order_to_folio` (`supabase/migrations/20260927000005_billing_recovery_and_rpc_repairs.sql`, lines 8–153).
- Triggered automatically in `completeOrderAction` (`src/lib/restaurant/actions.ts`, lines 881–915) when order is marked completed and has a linked `stay_id` or room number note.
- **Duplicate Posting Protection:** Queries `folio_charges` for `source_type = 'RESTAURANT_ORDER'` and `source_id = p_order_id`. If found, returns `{"already_posted": true}`.

#### 3. Manual Incidentals (Minibar, Laundry, Spa, Extra Beds)
- Handled by `public.post_manual_folio_charge` (`supabase/migrations/20260925000018_create_billing_and_folios.sql`, lines 1018–1128).
- Staff inputs quantity, unit price, tax, and discount via `PostChargeModal` (`src/components/billing/post-charge-modal.tsx`).
- **Duplicate Posting Protection:** Manual charges have `source_type = 'MANUAL'` and `source_id = NULL`. Because `source_id` is null, the unique partial index does **not** protect manual charges. A staff member double-clicking "Post Charge" could post duplicate manual charges.

---

### 5.2 Payment Management & Balance Settlement

#### 1. Payment Methods Supported
- Supported in DB check constraint and TypeScript types: `CASH`, `CARD`, `UPI`, `BANK_TRANSFER`, `ONLINE`, `WALLET`, `OTHER`.
- Selected via UI modals in `RecordPaymentModal` (`src/components/billing/record-payment-modal.tsx`) and POS Terminal (`src/components/restaurant/pos-terminal.tsx`).

#### 2. Partial Payments & Split Billing
- Payments can be recorded for any arbitrary positive amount (`p_amount > 0`).
- Guests can make multiple partial payments across different payment methods (e.g. ₹5,000 Cash + ₹3,000 UPI).
- Each payment generates a unique reference via `generate_payment_reference()` (e.g. `PAY-20261118-9F3A1B`) and stores received staff profile ID.

#### 3. Advance Deposits
- If a guest pays before check-in or pays more than the current charges, `folio_payments` records the full amount.
- `get_folio_balance` calculates:
  $$\text{balance\_due} = \text{gross\_charges} - (\text{payments} - \text{refunds})$$
- If payments exceed charges, `balance_due` becomes **negative**, representing hotel credit owed to the guest.

#### 4. Refunds & Reversals
- Handled by `public.refund_folio_payment` (`supabase/migrations/20260925000018_create_billing_and_folios.sql`, lines 1300–1420).
- Requires a mandatory reason (`p_reason`).
- **Refund Boundary Check:** Validates that total refunds do not exceed the payment's net balance:
  ```sql
  SELECT COALESCE(SUM(amount), 0.00) INTO v_prior_refunds
  FROM public.folio_refunds
  WHERE payment_id = p_payment_id AND status = 'COMPLETED';
  
  v_max_refundable := v_payment.amount - v_prior_refunds;
  IF p_amount > v_max_refundable THEN
      RAISE EXCEPTION 'Refund amount exceeds refundable balance';
  END IF;
  ```
- Updates `folio_payments.status` to `'REFUNDED'` (if fully refunded) or `'PARTIALLY_REFUNDED'`.
- If the folio had previously been marked `'SETTLED'`, the refund automatically resets the folio status back to `'OPEN'`.

---

### 5.3 Step-by-Step Front Desk Checkout Engine

The entire checkout operation is encapsulated within `public.check_out_stay` (`supabase/migrations/20260928000002_fix_checkout_profile_fk.sql`, lines 4–217), invoked from Front Desk via `checkOutStayAction` (`src/lib/front-desk/actions.ts`, lines 140–178):

```mermaid
sequenceDiagram
    autonumber
    actor Staff as Front Desk Staff
    participant UI as CheckOutModal (React)
    participant Action as checkOutStayAction (Server)
    participant DB as check_out_stay RPC (PL/pgSQL)
    participant Tables as PostgreSQL Tables

    Staff->>UI: Click "Depart / Check-out"
    UI->>Action: getStayFolioAction(stayId, propertyId)
    Action-->>UI: { balance_due: 4200.00 }
    UI-->>Staff: Display "Outstanding Balance: ₹4,200.00"

    alt Balance Due > 0 and Override NOT Checked
        Staff->>UI: Click "Confirm Departure"
        UI->>Action: checkOutStayAction({ allowUnpaidOverride: false })
        Action->>DB: check_out_stay(p_allow_unpaid_override := false)
        DB-->>Action: RAISE EXCEPTION: 'Outstanding folio balance of INR 4200.00 must be settled'
        Action-->>UI: { success: false, error: "Outstanding balance..." }
        UI-->>Staff: Red Error Banner Displayed
    else Settle Folio First OR Override Checked
        opt Settle First
            Staff->>UI: Record Payment (₹4,200.00 via UPI)
            UI->>Action: recordFolioPaymentAction(...)
            Action->>DB: record_folio_payment(...)
            DB->>Tables: INSERT INTO folio_payments, UPDATE guest_folios status='SETTLED'
        end
        Staff->>UI: Click "Confirm Departure"
        UI->>Action: checkOutStayAction({ allowUnpaidOverride: true/false })
        Action->>DB: check_out_stay(...)
        
        critical Single Database Transaction
            DB->>Tables: UPDATE guest_folios SET status = 'CLOSED', closed_at = now()
            DB->>Tables: INSERT INTO folio_events (type = 'CHECKOUT_SETTLEMENT')
            DB->>Tables: UPDATE stays SET status = 'CHECKED_OUT', actual_check_out_at = now()
            DB->>Tables: UPDATE rooms SET status = 'DIRTY', housekeeping_status = 'DIRTY'
            DB->>Tables: INSERT INTO housekeeping_tasks (type = 'CLEANING', status = 'PENDING')
            DB->>Tables: Check all reservation rooms -> UPDATE reservations SET status = 'COMPLETED'
            DB->>Tables: UPDATE guest_sessions SET revoked_at = now() (QR invalidated)
        end
        DB-->>Action: { success: true, stay_id, status: 'CHECKED_OUT' }
        Action-->>UI: { success: true }
        UI-->>Staff: Departure Modal Closes, Room Turns Orange (DIRTY)
    end
```

---

## 6. Night Audit Implementation Status & Gap Analysis

An enterprise hotel Property Management System depends on the **Night Audit** to transition the hotel from one business date to the next, freeze daily ledgers, and post room and tax charges.

### Verification of StayHub Codebase Against Night Audit Requirements

| Requirement | StayHub Implementation Status | File & Line Evidence | Gap Severity | Operational Impact |
| :--- | :--- | :--- | :---: | :--- |
| **1. Daily Room Charge Posting** | **MISSING** (Replaced with upfront lump-sum) | `20260925000018` L801–806: `v_nights := GREATEST(1, expected_out - check_in)` | **HIGH** | All room nights are charged on Day 1. Early checkouts require manual charge voiding; stay extensions require manual charge posting. |
| **2. Automatic Tax Posting** | **MISSING** (Bundled with upfront charge) | `20260925000018` L805: `v_tax_amount := ROUND(v_subtotal * 0.12, 2)` | **HIGH** | GST is not accrued daily. Monthly GST returns cannot cleanly reflect daily occupancy tax liability. |
| **3. Business Date Management** | **MISSING** (No `hotel_business_date` table) | Codebase uses `CURRENT_DATE` / `now()` across all migrations | **CRITICAL** | A guest checking in at 02:00 AM is stamped with the next calendar day rather than the current hotel business night. |
| **4. Daily Revenue Aggregation** | **ON-THE-FLY QUERY ONLY** (No frozen snapshots) | `src/lib/billing/queries.ts` L30–88: `getBillingKPIs` | **MEDIUM** | Dynamic queries scan entire history. Retroactive adjustments alter historical reported daily revenue. |
| **5. End-of-Day Closing (Day Close)** | **MISSING** (No day-lock mechanism) | No day-close procedure in SQL or TypeScript | **CRITICAL** | Staff can post, void, or edit charges for past dates with zero restriction. No financial period lock exists. |
| **6. Reconciliation Reports (Trial Balance)** | **PARTIAL** (Basic UI reports exist) | `src/lib/reports/queries.ts` L784–1000 | **HIGH** | `getRevenueReport` contains broken column selection (`c.amount`); no formal cashier shift reconciliation exists. |
| **7. Duplicate Posting Protection** | **PRESENT FOR LUMP-SUM ONLY** | `20260925000018` L113: `idx_folio_charges_source_unique` | **HIGH** | If converted to daily posting, `source_id = stay_id` would collide on Day 2 due to the unique index constraint. |
| **8. Recovery from Failed Audit** | **N/A** (No night audit exists) | No audit logs, no transaction retry tables | **MEDIUM** | Cannot recover or resume a failed audit because no audit orchestrator exists. |

---

## 7. Invoicing & GST Architecture

### 7.1 Invoice Generation & Numbering
- **Function:** `public.generate_invoice(p_folio_id, p_property_id, p_billing_name, ...)` (`supabase/migrations/20260928000001_assign_room_and_pos_checkout_engine.sql`, lines 600–748).
- **Numbering Pattern:** `'INV-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || UPPER(SUBSTRING(MD5(...) FROM 1 FOR 6))` (e.g. `INV-20261118-8A2D1F`).
- **Data Snapshotting:**
  When `generate_invoice` executes, it copies every active charge from `folio_charges` into `public.invoice_items`:
  ```sql
  FOR v_charge IN 
      SELECT * FROM public.folio_charges 
      WHERE folio_id = p_folio_id AND voided_at IS NULL 
  LOOP
      INSERT INTO public.invoice_items (
          property_id, invoice_id, folio_charge_id, description,
          quantity, unit_price, subtotal, tax_amount, total_amount
      ) VALUES (...);
  END LOOP;
  ```
  If charges are voided or adjusted on the folio *after* invoice generation, the invoice retains its original line-item snapshot.

### 7.2 GST Compliance Gaps (Indian Context)

1. **Hardcoded Single Tax Rate (12%):**
   - In `post_room_charges_for_stay` (`20260925000018`, line 740), `v_tax_rate` is hardcoded to `0.12`.
   - In Indian GST law:
     - Room tariff $\le$ ₹7,500/night attracts **12% GST** (6% CGST + 6% SGST).
     - Room tariff $>$ ₹7,500/night attracts **18% GST** (9% CGST + 9% SGST).
     - StayHub does not evaluate room tariff thresholds. Luxury suites priced above ₹7,500 are illegally taxed at 12% instead of 18%.

2. **Inconsistent Tax Posting in Direct Walk-In RPC:**
   - In `assign_room_and_check_in_guest` (`supabase/migrations/20260928000001_assign_room_and_pos_checkout_engine.sql`, lines 275–277), the initial room charge is inserted with:
     ```sql
     discount_amount = 0, tax_amount = 0, total_amount = v_total_room_cost
     ```
     Walk-in guests assigned via Front Desk quick check-in have **0% tax recorded**, while reservations checked in via `post_room_charges_for_stay` have **12% tax recorded**.

3. **No IGST (Interstate) Support:**
   - `src/lib/billing/tax.ts` (lines 56–73) always splits tax into equal 50/50 parts:
     ```ts
     const halfTaxRate = taxRate / 2;
     const cgst = Math.round(taxableAmount * halfTaxRate * 100) / 100;
     const sgst = Math.round(taxableAmount * halfTaxRate * 100) / 100;
     ```
   - If a business traveler from Maharashtra stays in a Goa hotel and provides their corporate GSTIN, interstate IGST rules apply. StayHub lacks state-code comparison logic and cannot issue IGST invoices.

4. **Missing GSTIN & SAC/HSN Codes:**
   - Neither `properties` nor `guests` table stores GSTIN numbers.
   - `invoice_items` has no `sac_code` or `hsn_code` column (e.g., SAC 996311 for Hotel Accommodation, SAC 996331 for Restaurant Services). Invoices generated cannot serve as legal Indian GST B2B tax invoices.

5. **No Credit Note Mechanism:**
   - In `public.void_invoice` (`20260925000018`, lines 1581–1640), voiding an invoice simply sets `invoice_status = 'VOID'`. Under Indian GST regulations, an issued tax invoice cannot simply be deleted or flipped to VOID; a formal **Credit Note** with its own sequence number and GST linkage must be issued.

---

## 8. Financial Integrity Risks & Vulnerabilities

| Priority | Vulnerability / Architectural Gap | Root Cause & Source Location | Risk & Operational Consequence |
| :---: | :--- | :--- | :--- |
| **CRITICAL** | **Cascading Deletion of Financial Ledger** | `20260925000018` L56, L84, L120: `ON DELETE CASCADE` on `property_id`, `stay_id`, and `reservation_id` | If a staff member or admin deletes a completed stay, reservation, or test property, PostgreSQL cascades and permanently erases all associated `guest_folios`, `folio_charges`, `folio_payments`, and `invoices`, destroying financial audit trails. |
| **CRITICAL** | **Broken Column in Revenue Reporting** | `src/lib/reports/queries.ts` L795, L841: `.select("... amount ...")` and `const amt = Number(c.amount \|\| 0)` | `folio_charges` has no `amount` column (`subtotal` and `total_amount` exist). The query fails or `c.amount` evaluates to `undefined`, causing `getRevenueReport` to report ₹0 revenue for room charges. |
| **CRITICAL** | **Unbounded In-Memory Aggregation** | `src/lib/billing/queries.ts` L64–88 (`getBillingKPIs`) | Queries fetch ALL charges and ALL payments across property history into Node.js memory to compute outstanding balance. As transactions grow past 50,000 rows, this will exhaust Node memory and timeout API requests. |
| **HIGH** | **Zero GST on Direct Walk-In RPC** | `20260928000001` L275–277 (`assign_room_and_check_in_guest`) | Front Desk walk-in check-in sets `tax_amount = 0`, creating a massive tax non-compliance discrepancy compared to online bookings. |
| **HIGH** | **Silent Folio Failure on Check-In** | `20260927000005` L312–317: `EXCEPTION WHEN OTHERS THEN RAISE NOTICE` | If `post_room_charges_for_stay` fails during check-in, the error is swallowed silently. The stay is marked `CHECKED_IN`, but the guest has ₹0 room charges on their folio. |
| **HIGH** | **No Night Audit / Upfront Lump-Sum Flaw** | `20260925000018` L801–806 (`post_room_charges_for_stay`) | Upfront lump-sum posting prevents accurate daily RevPAR, daily ADR, and daily revenue reporting. Early checkouts leave phantom revenue that must be manually voided. |
| **HIGH** | **Missing Business Date Rollover** | Use of `CURRENT_DATE` instead of a controlled PMS business date | Auditing is impossible during late night shifts (midnight to 04:00 AM). Stays and revenue are attributed to the wrong operating date. |
| **MEDIUM** | **No Duplicate Check on Manual Charges** | `20260925000018` L1063–1101 (`post_manual_folio_charge`) | `source_id` is NULL for manual charges, bypassing `idx_folio_charges_source_unique`. Staff double-clicking creates duplicate charges. |
| **MEDIUM** | **No Checkout Invoice Auto-Generation** | `20260928000002` L106–112 (`check_out_stay`) | Checkout settles the folio but does NOT generate an invoice. Staff must manually navigate to Invoices tab to create an invoice. |
| **LOW** | **Random Folio Number Collisions** | `20260925000018` L11–23: `generate_folio_number()` | Uses `SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6)` with only 16.7M combinations. Under high concurrency across multiple properties, unique constraint violations can occur. |

---

## 9. UI & Reporting Inventory

| View / Page Route | Primary UI Component | Backend Queries / Server Actions | Data Displayed & Source Tables |
| :--- | :--- | :--- | :--- |
| `/billing` | `UnifiedBillsView` (`src/components/billing/unified-bills-view.tsx`) | `getUnifiedBills`, `getUnifiedBillingKPIs` (`src/lib/billing/queries.ts`) | Real-time KPI strip (Today revenue, outstanding, POS sales, QR orders); Master ledger merging `restaurant_orders`, `folio_charges`, and `invoices`. |
| `/billing/folios` | `FoliosTableView` (`src/app/(app)/billing/folios/page.tsx`) | `getPropertyFolios` (`src/lib/billing/queries.ts`) | Paginated table of all guest folios filtered by status (`OPEN`, `SETTLED`, `CLOSED`, `VOID`); displays guest name, stay dates, and dynamic balance. |
| `/billing/folios/[folioId]` | `FolioDetailView` (`src/components/billing/folio-detail-view.tsx`) | `getFolioDetail`, `getFolioCharges`, `getFolioPayments`, `getFolioRefunds`, `getFolioEvents` | Complete interactive folio ledger; charge itemization, payment timeline, void charge modal, record payment modal, refund modal, and generate invoice trigger. |
| `/billing/invoices` | `InvoicesTableView` (`src/app/(app)/billing/invoices/page.tsx`) | `getPropertyInvoices` (`src/lib/billing/queries.ts`) | List of all tax invoices with status (`PAID`, `ISSUED`, `VOID`), invoice number, guest name, total amount, and balance due. |
| `/billing/invoices/[invoiceId]` | `InvoiceDetailView` (`src/components/billing/invoice-detail-view.tsx`) | `getInvoiceDetail` (`src/lib/billing/queries.ts`) | Printable GST-compliant Tax Invoice bill showing hotel details, billing address, itemized line items from `invoice_items`, tax breakdown, and payment details. |
| `/billing/payments` | `PaymentsTableView` (`src/app/(app)/billing/payments/page.tsx`) | `getPropertyPayments` (`src/lib/billing/queries.ts`) | Chronological transaction ledger of all payments across Cash, Card, UPI, and Online modes; shows payment reference, guest, stay room, and status. |
| `/pos` | `POSTerminal` (`src/components/restaurant/pos-terminal.tsx`) | `searchActiveRoomFolioAction`, `recordFolioPaymentAction`, `completeOrderAction` | Real-time F&B billing; "Post to Room" charging; dedicated "Room Checkout & Folio" tab allowing instant folio search, itemized breakdown, and counter payment collection. |
| `/front-desk` (Check-out) | `CheckOutModal` (`src/components/front-desk/check-out-modal.tsx`) | `getStayFolioAction`, `checkOutStayAction` (`src/lib/front-desk/actions.ts`) | Departure confirmation modal; detects outstanding balance, displays settlement warning, links to folio, or allows authorized unpaid override. |
| `/reports/revenue` | `RevenueReportView` (`src/app/(app)/reports/revenue/page.tsx`) | `fetchRevenueReportAction` &rarr; `getRevenueReport` (`src/lib/reports/queries.ts`) | Financial performance dashboard; gross revenue, room revenue, restaurant revenue, discounts, taxes, and payment method breakdown. |

---

## 10. Recommended Fixes (Architectural Roadmap)

*Note: In accordance with audit instructions, these fixes are documented for engineering roadmap planning only; no code or database changes have been implemented.*

### Fix 1: Ledger Foreign Key Deletion Protection (`RESTRICT` instead of `CASCADE`)
- **Current State:** Deleting a stay or property cascades and erases `guest_folios`, `folio_charges`, and `folio_payments`.
- **Target Architecture:** Alter foreign keys on `folio_charges`, `folio_payments`, `folio_refunds`, and `invoices` to `ON DELETE RESTRICT`. A property or stay with financial history must never be hard-deleted; it must be soft-deleted or archived.

### Fix 2: Repair `getRevenueReport` Column Mapping
- **Current State:** `src/lib/reports/queries.ts` (lines 795 & 841) selects non-existent `amount` column from `folio_charges`.
- **Target Architecture:** Change query selection to:
  ```ts
  .select("charge_type, subtotal, tax_amount, discount_amount, total_amount, created_at")
  ```
  And update calculation to `const amt = Number(c.subtotal || 0);`.

### Fix 3: Standardize GST Calculation in `assign_room_and_check_in_guest`
- **Current State:** Direct walk-in RPC posts room charges with ₹0 tax.
- **Target Architecture:** Calculate tax in PL/pgSQL using the same logic as `post_room_charges_for_stay`:
  ```sql
  v_tax_amount := ROUND(v_total_room_cost * 0.12, 2);
  v_total_charge := v_total_room_cost + v_tax_amount;
  ```
  Ensure walk-in folios match reservation folios.

### Fix 4: Transition to Night Audit & Daily Accrual Architecture
- **Current State:** All nights are charged upfront on Day 1.
- **Target Architecture:**
  1. Create a `property_operating_dates` table storing `current_business_date`, `is_audit_in_progress`, and `last_audit_at`.
  2. Implement an automated nightly RPC `perform_night_audit(p_property_id)`:
     - Scans all `stays` with status `'CHECKED_IN'`.
     - Posts exactly **one night** room charge for the current business date.
     - Rolls the property's `current_business_date` forward by +1 day.
     - Generates and freezes a `daily_trial_balance` snapshot record.

### Fix 5: Replace In-Memory KPI Aggregation with SQL Aggregation
- **Current State:** `getBillingKPIs` downloads all historic charges and payments into Node.js memory.
- **Target Architecture:** Create a PostgreSQL function `public.get_property_billing_kpis(p_property_id UUID)` that uses SQL `SUM()` and `COUNT()` with indexed filters, returning an aggregated JSON payload in sub-millisecond time regardless of database size.

---

## 11. Unresolved Questions Requiring Business-Owner Decisions

Before implementing Night Audit, multi-property isolation, and GST enhancements, the following operational decisions must be approved by the hotel brand owner:

1. **GSTIN Configuration for 3-Hotel Chain:**
   - *Question:* Does the hotel chain operate under a single central company GSTIN, or does each property in each city have a separate state-specific GSTIN registration?
   - *Impact:* Determines whether `aiosell_property_configs` and `properties` store unique GSTIN credentials and state codes per hotel.

2. **Night Audit Operating Policy & Cut-off Time:**
   - *Question:* At what time should the PMS execute the Night Audit rollover (e.g. 02:00 AM, 03:00 AM, or 04:00 AM)? Should it run fully automatically via cron, or require manual front-desk manager authorization with shift cash reconciliation?
   - *Impact:* Determines whether an automated pg_cron job or an interactive Front Desk closing wizard is deployed.

3. **Early Departure & Cancellation Penalty Policy:**
   - *Question:* When a guest departs 2 days early on a 4-night stay, does the hotel retain the remaining nights as a retention fee, or refund the unstayed nights?
   - *Impact:* Dictates how automated folio voiding/adjustment functions behave during early checkout.

4. **Corporate / City Ledger Credit Accounts:**
   - *Question:* Will the PMS support direct billing to corporate accounts (City Ledger) where companies pay net-30 days post checkout, or must all balances be settled via Cash/Card/UPI at departure?
   - *Impact:* Determines whether `guest_folios` requires a `company_id` / `billing_account_id` foreign key for Post-Stay Accounts Receivable management.

5. **Tax Slabs on Luxury Tariffs:**
   - *Question:* Are rooms dynamically taxed at 18% when seasonal rates exceed ₹7,500/night?
   - *Impact:* Requires implementing dynamic tariff-tier evaluation inside `tax.ts` and PL/pgSQL billing functions.

---
*End of Audit Report 18. Deliverable saved to `project-audit/18-billing-folio-and-night-audit-implementation.md`.*
