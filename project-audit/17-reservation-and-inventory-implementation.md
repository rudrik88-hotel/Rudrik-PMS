# STAYHUB — RESERVATION & ROOM INVENTORY IMPLEMENTATION EXTRACTION

**Document Version:** 1.0.0 (Senior Hotel PMS Architect & PostgreSQL Transaction Specialist Extraction)  
**Target Codebase:** StayHub PMS (Next.js 16 App Router, TypeScript 5.9, Supabase PostgreSQL AWS `ap-south-1`)  
**Extraction Date:** November 18, 2026  
**Audit Scope:** End-to-End Reservation Creation, Inventory Computation, Concurrency Control, Stay Lifecycle, and Front Desk Views  

---

## Executive Architectural Summary

StayHub's reservation and room inventory architecture operates on a **decoupled, two-tier booking model**:
1. **Tier 1 (Contractual / Inventory Allocation):** The booking commitment is captured in `reservations` and itemized into `reservation_rooms`. Inventory can be booked either as an abstract category block (`room_type_id` with `room_id IS NULL`) or pre-assigned to a specific physical room (`room_id` populated).
2. **Tier 2 (Physical Occupancy & Operational Stay):** Physical check-in activates a row in `stays`, binds the physical room, locks room state to `OCCUPIED`, initializes the guest billing ledger (`guest_folios`), and posts room night charges.

Physical room allocation is protected by a hardware-grade PostgreSQL GiST Exclusion Constraint (`EXCLUDE USING gist`), preventing double-booking of any assigned room. However, unassigned room type bookings rely on application-level read-then-write logic, presenting an overbooking race condition under heavy concurrency.

---

## 1. Reservation Creation

Reservation creation is supported across **four independent entry paths** in the codebase:

| Ingestion Path | Source Entrypoint | File Path | Functions / Actions Involved |
| :--- | :--- | :--- | :--- |
| **1. Front Desk Staff Booking** | Back-office PMS UI | `src/lib/bookings/actions.ts` | `createBookingAction()` |
| **2. Direct Walk-In (Fast Check-in)** | Front Desk Quick Assignment | `supabase/migrations/20260928000004_fix_assign_room_checked_in_status.sql` | `assign_room_and_check_in_guest()` (PL/pgSQL RPC) |
| **3. Public Online Booking** | Web Portal | `src/lib/booking/actions.ts` | `createPublicBookingAction()` |
| **4. Channel Manager OTA Intake** | Aiosell Inbound Webhook | `src/lib/integrations/aiosell/webhook-handler.ts` | `processAiosellWebhook()` |

---

### 1.1 Front Desk Staff Reservation Creation
- **File Path:** `src/lib/bookings/actions.ts` (Lines 102–320)
- **Function Name:** `createBookingAction(input: CreateBookingInput)`
- **Relevant Tables:** `property_memberships`, `room_types`, `rooms`, `guests`, `reservations`, `reservation_rooms`
- **Implementation Trace:**
  1. **RBAC Authentication:** Calls `authenticatePropertySession(input.propertyId, "BOOKING_CREATE")`. Verifies that the acting user has an active membership and permission.
  2. **Date Validation:** Calls `validateDates(input.checkInDate, input.checkOutDate)`. Validates that `checkOutDate > checkInDate` and calculates `nights`.
  3. **Room Availability Verification:** Loops through `input.rooms`. If a physical `roomId` is specified:
     - Verifies room belongs to `propertyId` and matches `roomTypeId`.
     - Validates room is active and not in `OUT_OF_ORDER` or `OUT_OF_SERVICE`.
     - Executes a collision query against `reservation_rooms`:
       ```typescript
       .from("reservation_rooms")
       .select("id")
       .eq("property_id", input.propertyId)
       .eq("room_id", item.roomId)
       .eq("is_cancelled", false)
       .lt("check_in_date", input.checkOutDate)
       .gt("check_out_date", input.checkInDate);
       ```
       If conflicts exist, immediately aborts with an error.
  4. **Guest Profile Resolution:**
     - If `input.guestId` is provided, validates that the guest exists in the property.
     - If not provided, searches by `first_name` and `last_name` in `guests` table. If found, reuses `guestId`.
     - If not found, inserts a new record into `guests` with name, email, phone, and nationality.
  5. **Confirmation Number Generation:** Calls PostgreSQL RPC `generate_reservation_confirmation_number(input.propertyId)`, returning format `STH-YY-XXXXXX`.
  6. **Price Computation:** Iterates rooms: `roomTotal = Number(r.nightlyRate) * nights`. Sums all rooms into `reservationTotal`.
  7. **Transactional Insertion:**
     - Inserts parent row into `reservations` with status `CONFIRMED`.
     - Inserts child rows into `reservation_rooms`.
     - *Rollback mechanism:* If `reservation_rooms` insertion fails, application code explicitly deletes the parent `reservations` record:
       ```typescript
       if (rrErr) {
         await supabase.from("reservations").delete().eq("id", newRes.id);
         return { success: false, error: "Failed to allocate reservation rooms..." };
       }
       ```

---

### 1.2 Direct Walk-In Room Assignment & Fast Check-In
- **File Path:** `supabase/migrations/20260928000004_fix_assign_room_checked_in_status.sql` (Lines 2–348)
- **Function Name:** `assign_room_and_check_in_guest()` (PL/pgSQL RPC)
- **Relevant Tables:** `properties`, `rooms`, `guests`, `reservations`, `reservation_rooms`, `stays`, `guest_folios`, `folio_charges`
- **Implementation Trace:**
  1. Validates acting user role (`SUPER_ADMIN`, `HOTEL_OWNER`, `GENERAL_MANAGER`, `FRONT_DESK`, `RECEPTIONIST`).
  2. Validates physical room: checks that room is not already occupied (`NOT EXISTS (SELECT 1 FROM stays WHERE room_id = p_room_id AND status = 'CHECKED_IN')`).
  3. Resolves or creates guest in `guests` table (matching by phone or email).
  4. Inserts a reservation with status `CHECKED_IN` and booking source `WALK_IN`.
  5. Inserts a corresponding row in `reservation_rooms`.
  6. Inserts an active row in `stays` with status `CHECKED_IN`.
  7. Updates `rooms.status = 'OCCUPIED'`.
  8. Calls `get_or_create_stay_folio` and `post_room_charges_for_stay` to post room night charges and initialize the billing ledger.

---

### 1.3 Channel Manager OTA Reservation Intake (Aiosell)
- **File Path:** `src/lib/integrations/aiosell/webhook-handler.ts` (Lines 17–280)
- **Function Name:** `processAiosellWebhook(supabase, payload)`
- **Relevant Tables:** `aiosell_property_configs`, `aiosell_room_mappings`, `aiosell_webhook_events`, `guests`, `reservations`, `reservation_rooms`, `guest_folios`
- **Implementation Trace:**
  1. Resolves property using `hotelCode` from `aiosell_property_configs`.
  2. **Idempotency Guard:** Inserts the incoming payload into `aiosell_webhook_events`. If a booking with the same `bookingId` already exists in `reservations`, updates existing booking instead of duplicating.
  3. Resolves guest by email/phone or inserts new guest.
  4. Resolves `room_type_id` by querying `aiosell_room_mappings` using `aiosell_room_code` (e.g. `executive` &rarr; Standard Queen Room UUID).
  5. Inserts reservation with `booking_source = 'OTA'`, `confirmation_number = 'OTA-' + payload.channel + '-' + payload.bookingId`.
  6. If `auto_assign_room` is true, looks for an available physical room of that type and binds it to `reservation_rooms`.
  7. Opens a `guest_folios` record automatically for the reservation.

---

### 1.4 Pricing and Tax Calculations
- **Pricing Implementation:** `src/lib/booking/pricing.ts`
  - Function: `calculateBookingPricing()`
  - Formula:
    $$\text{Nights} = \max(1, \lceil(\text{CheckOut} - \text{CheckIn})\text{ in days}\rceil)$$
    $$\text{Gross Subtotal} = \text{BaseNightlyRate} \times \text{Nights} \times \text{RoomsCount}$$
    $$\text{Room Subtotal} = \text{Gross Subtotal} - \text{DiscountAmount}$$
    $$\text{Tax Amount} = \frac{\text{Room Subtotal} \times \text{TaxRatePercent}}{100}$$
    $$\text{Total Amount} = \text{Room Subtotal} + \text{Tax Amount} + \text{OtherCharges}$$
- **Tax Rates:**
  - Online Public Booking: Default 18% GST (`taxRatePercent = 18`) + ₹4.00 eco-cess.
  - Front Desk Room Charges: `post_room_charges_for_stay()` in `supabase/migrations/20260925000018_create_billing_and_folios.sql` (line 740) applies standard 12% hotel room GST (`v_tax_rate NUMERIC(12,4) := 0.12`).
- **Confirmation Numbers:**
  - Generated via PostgreSQL RPC `generate_reservation_confirmation_number(p_property_id)` (`supabase/migrations/20260925000007_create_reservations_schema.sql`, line 221).
  - Format: `STH-YY-XXXXXX` (e.g., `STH-26-8K2F94`).
  - Utilizes a `LOOP` with collision detection against `reservations.confirmation_number`.

---

## 2. Availability Calculation

### 2.1 Calculation Methodology: Physical Rooms vs. Room Types

| Operational Context | Calculation Basis | Implementation Logic | Code Location |
| :--- | :--- | :--- | :--- |
| **Search & Online Booking** | **Room Type (Aggregate)** | Total rooms of type minus unusable rooms minus overlapping reservations | `src/lib/booking/availability.ts` |
| **Tape Chart / Visual Timeline** | **Physical Room (Unit-level)** | Checks individual room cells for dates where `checkInDate <= date < checkOutDate` | `src/components/bookings/booking-calendar-view.tsx` |
| **Front Desk Real-time KPIs** | **Physical Room (Unit-level)** | Counts current status (`AVAILABLE`, `OCCUPIED`, `DIRTY`, `OUT_OF_ORDER`) | `src/lib/front-desk/queries.ts` |
| **Dashboard Inventory Summary** | **Physical Room (Unit-level)** | Real-time scan of active rooms grouped by status | `src/lib/dashboard/queries.ts` |

---

### 2.2 Date Range Evaluation & The Half-Open Interval Rule
Availability evaluation strictly implements the **standard half-open interval** $[T_{\text{in}}, T_{\text{out}})$:

$$\text{Overlap Condition} \iff (\text{Reservation.check\_in\_date} < \text{SearchCheckOut}) \land (\text{Reservation.check\_out\_date} > \text{SearchCheckIn})$$

**Evidence from Code:**
1. `src/lib/booking/availability.ts` (Lines 71–72):
   ```typescript
   .lt("check_in_date", checkOutDate)
   .gt("check_out_date", checkInDate);
   ```
2. `src/lib/bookings/actions.ts` (Lines 173–174):
   ```typescript
   .lt("check_in_date", input.checkOutDate)
   .gt("check_out_date", input.checkInDate);
   ```
3. PostgreSQL Exclusion Constraint (`reservation_rooms`):
   ```sql
   daterange(check_in_date, check_out_date, '[)') WITH &&
   ```

**Operational Consequence:** Same-day room turnover is fully supported. If Guest A checks out on November 20 and Guest B checks in on November 20:
- Guest A's interval is $[17, 20)$
- Guest B's interval is $[20, 23)$
- Their intersection $[17, 20) \cap [20, 23) = \emptyset$ (No conflict). The room is recognized as available for Guest B.

---

### 2.3 Status Inclusions and Exclusions

| Reservation Status | Included in Booked Count? | Rationale |
| :--- | :---: | :--- |
| `CONFIRMED` | **YES** | Active contractual reservation holding inventory |
| `CHECKED_IN` / `IN_HOUSE` | **YES** | Guest currently physically occupying the room |
| `PENDING` | **YES** | Temporary lock awaiting payment confirmation |
| `CANCELLED` | **NO** | Room released back to available pool |
| `NO_SHOW` | **NO** | Room released; guest failed to arrive |
| `CHECKED_OUT` | **NO** | Stay completed; room vacated |

---

### 2.4 Handling of Blocked and Out-of-Order Rooms
In `src/lib/booking/availability.ts` (lines 51–55 and 95–96):
```typescript
if (r.status === "OUT_OF_ORDER" || r.status === "OUT_OF_SERVICE") {
  const unusable = unusableByType.get(r.room_type_id) || 0;
  unusableByType.set(r.room_type_id, unusable + 1);
}
...
const sellableTotal = Math.max(0, totalRooms - unusable);
const availableCount = Math.max(0, sellableTotal - booked);
```
Rooms marked `OUT_OF_ORDER` or `OUT_OF_SERVICE` are completely removed from sellable capacity prior to evaluating booked reservation counts.

---

## 3. Concurrency Protection & Double-Booking Analysis

### 3.1 Protection Layer 1: PostgreSQL Exclusion Constraint (Hardware-Grade)
The database enforces a mathematical exclusion constraint on `reservation_rooms` established in migration `20260925000007_create_reservations_schema.sql`:

```sql
ALTER TABLE public.reservation_rooms
ADD CONSTRAINT uq_no_overlapping_room_bookings
EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in_date, check_out_date, '[)') WITH &&
)
WHERE (room_id IS NOT NULL AND is_cancelled = false);
```

- **Mechanism:** Leverages PostgreSQL GiST (Generalized Search Tree) index on the discrete date range.
- **Verification:** Verified in live database catalog (`contype: 'x'`).
- **Effectiveness:** **100% immune to race conditions for assigned rooms.** If two concurrent transactions attempt to bind Room 101 to overlapping dates, PostgreSQL blocks or terminates the second transaction with error `23P01 (exclusion_violation)`.

---

### 3.2 Protection Layer 2: Active Stay Partial Unique Index
On the physical occupancy table (`stays`), migration `20260925000009_create_stays_schema.sql` establishes:

```sql
CREATE UNIQUE INDEX idx_stays_unique_active_room 
ON public.stays (room_id) 
WHERE (status = 'CHECKED_IN');
```

- **Effectiveness:** Guarantees that at the database engine level, **no room can ever have two simultaneous active checked-in guests**.

---

### 3.3 Protection Layer 3: Room Occupancy Constraint Trigger
Established in `20260925000009_create_stays_schema.sql` (lines 112–136):

```sql
CREATE OR REPLACE FUNCTION public.check_room_occupancy_invariant()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'OCCUPIED' THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.stays 
            WHERE room_id = NEW.id AND status = 'CHECKED_IN'
        ) THEN
            RAISE EXCEPTION 'Occupancy invariant violation: cannot mark room % as OCCUPIED without an active CHECKED_IN stay',
                NEW.room_number;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trg_check_room_occupancy_invariant
AFTER INSERT OR UPDATE OF status ON public.rooms
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.check_room_occupancy_invariant();
```

- **Effectiveness:** Ensures relational integrity: a room cannot be marked `OCCUPIED` unless an active `CHECKED_IN` stay row is committed.

---

### 3.4 Concurrency Vulnerability: Unassigned Room Type Bookings
- **Vulnerability Type:** Application-level Check-Then-Act Race Condition (Time-of-Check to Time-of-Use - TOCTOU).
- **Location:** `src/lib/booking/actions.ts` (`createPublicBookingAction`, lines 224–330).
- **Analysis:**
  When a guest books a room online or via an OTA without pre-assigning a physical room number (`room_id IS NULL`):
  1. The exclusion constraint `uq_no_overlapping_room_bookings` contains the clause `WHERE (room_id IS NOT NULL)`, so it **does not fire**.
  2. The code checks availability via `calculateRoomTypeAvailability()` (Line 224).
  3. The code inserts into `reservations` (Line 310) and `reservation_rooms` (Line 329).
  4. These statements run in separate client round-trips without an enclosing PostgreSQL transaction or row lock (`SELECT ... FOR UPDATE`).
- **Potential Issue:** If two guests attempt to book the last remaining room of a room type at the exact same second, both read `availableCount = 1`, both pass validation, and both insert reservations, resulting in an **overbooking anomaly**.
- **Architectural Recommendation:** Wrap room-type allocation in a transactional PostgreSQL stored procedure that locks the room type row (`SELECT id FROM room_types WHERE id = $1 FOR UPDATE`) or maintains an atomic inventory counter.

---

## 4. Reservation Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> CONFIRMED: Creation (Front Desk / OTA / Direct Walk-in)
    CONFIRMED --> CHECKED_IN: Check-In (check_in_reservation_room RPC)
    CONFIRMED --> NO_SHOW: No-Show (mark_reservation_no_show RPC)
    CONFIRMED --> CANCELLED: Cancellation (cancelBookingAction / Webhook)
    CONFIRMED --> CONFIRMED: Modification (updateBookingAction)

    CHECKED_IN --> CHECKED_IN: Room Transfer (reassignStayRoomAction)
    CHECKED_IN --> CHECKED_OUT: Checkout (check_out_stay RPC)

    CHECKED_OUT --> [*]
    NO_SHOW --> [*]
    CANCELLED --> [*]
```

### Transition Detail Audit:

| State Transition | Triggering Function | Database Mutations Executed | Side Effects & Secondary Triggers |
| :--- | :--- | :--- | :--- |
| **Creation &rarr; CONFIRMED** | `createBookingAction()` / `processAiosellWebhook()` | Inserts `reservations`, `reservation_rooms`, and `guests`. | Opens `guest_folios` record; dispatches notification. |
| **CONFIRMED &rarr; CHECKED_IN** | `check_in_reservation_room()` (RPC) | 1. `reservation_rooms.room_id` updated.<br>2. Inserts active row in `stays` (`status = 'CHECKED_IN'`).<br>3. Updates `rooms.status = 'OCCUPIED'`. | Auto-initializes folio via `get_or_create_stay_folio` and posts room charge via `post_room_charges_for_stay`. |
| **CHECKED_IN &rarr; CHECKED_IN (Room Transfer)** | `reassignStayRoomAction()` | 1. Updates `stays.room_id = newRoomId`.<br>2. Updates old room: `rooms.status = 'DIRTY'`.<br>3. Updates new room: `rooms.status = 'OCCUPIED'`. | Triggers housekeeping task on vacated room. |
| **CHECKED_IN &rarr; CHECKED_OUT** | `check_out_stay()` (RPC) | 1. Validates folio balance $\le 0$.<br>2. `stays.status = 'CHECKED_OUT'`.<br>3. `guest_folios.status = 'CLOSED'`.<br>4. `rooms.status = 'DIRTY'`, `housekeeping_status = 'DIRTY'`. | Automatically generates `housekeeping_tasks` (`task_type = 'CLEANING'`, `priority = 'NORMAL'`). |
| **CONFIRMED &rarr; CANCELLED** | `cancelBookingAction()` / Aiosell Webhook | 1. `reservations.status = 'CANCELLED'`.<br>2. `reservation_rooms.is_cancelled = true`. | GiST exclusion constraint predicate `WHERE (NOT is_cancelled)` immediately releases physical room back to inventory. |
| **CONFIRMED &rarr; NO_SHOW** | `mark_reservation_no_show()` (RPC) | 1. `reservations.status = 'NO_SHOW'`.<br>2. `reservation_rooms.is_cancelled = true`. | Room inventory released. |

---

## 5. Front Desk Integration & View Consistency

StayHub surfaces reservation and room state across five synchronized operational views:

### 5.1 View Matrix

| View | Route / Component | Primary Query | Display Elements |
| :--- | :--- | :--- | :--- |
| **Front Desk** | `/front-desk` <br> `FrontDeskPage` | `fetchFrontDeskKPIs()`, `fetchTodayArrivals()`, `fetchTodayDepartures()`, `fetchInHouseStays()` | Arrivals table, Departures table, In-house stays, Attention rooms, Quick check-in modal. |
| **Tape Chart** | `/bookings` (View: `calendar`) <br> `BookingCalendarView` | `fetchMonthReservations()`, `rooms` list | Horizontal 14-day timeline. Y-axis: Rooms. X-axis: Dates. Cells render booking pills. |
| **Booking Calendar** | `/bookings/calendar` <br> `BookingMonthlyCalendar` | `fetchMonthReservations()` | Standard monthly grid aggregating total arrivals and departures per day. |
| **Room Grid** | `/rooms` <br> `RoomCardGrid` | `fetchRoomsWithKPIs()` | Visual room cards grouped by floor with live badges (`AVAILABLE`, `OCCUPIED`, `DIRTY`). |
| **Dashboard** | `/dashboard` <br> `TodayArrivalsDepartures` | `queryRoomInventorySummary()` | Top-level summary: Today's arrivals, departures, occupied count, occupancy %. |

---

### 5.2 Architectural Consistency Audit Between Views
An inspection of the query logic across these five views identified the following architectural nuances:

1. **Physical Status vs. Forward Availability:**
   - The **Room Grid** and **Dashboard** evaluate room status from the physical snapshot in `rooms.status` (`AVAILABLE` vs `OCCUPIED`).
   - The **Tape Chart** evaluates occupancy dynamically from reservation date ranges ($T_{\text{in}} \le \text{date} < T_{\text{out}}$).
   - *Impact:* A room whose current physical status is `AVAILABLE` will correctly appear occupied on next Tuesday's column in the Tape Chart. This is correct behavior for a hotel PMS.
2. **Local Timezone Consistency:**
   - Both `fetchFrontDeskKPIs()` and `fetchTodayArrivals()` utilize `getLocalTodayDateString(timezone)` defaulting to `Asia/Kolkata`.
   - *Impact:* Prevents midnight rollover discrepancies where UTC check-ins roll over at 05:30 AM IST.
3. **Dirty Room Sellability:**
   - `calculateRoomTypeAvailability()` excludes `OUT_OF_ORDER` and `OUT_OF_SERVICE` rooms, but **includes** `DIRTY` rooms in total sellable capacity.
   - *Rationale:* Standard hotel PMS practice. A room checking out at 11:00 AM becomes `DIRTY`, but remains sellable for check-in at 2:00 PM once cleaned by housekeeping.

---

## 6. Recommendations & Technical Hardening

1. **Transactional Stored Procedure for Unassigned Room Bookings:**
   Implement an atomic PL/pgSQL function (`book_room_type_inventory`) for public and OTA bookings when `room_id IS NULL`. The function should lock the `room_types` record (`FOR UPDATE`), evaluate available counts within the same transaction, and commit the reservation atomically to eliminate overbooking race conditions.
2. **Exclusion Constraint on Stays:**
   Add a GiST exclusion constraint on `stays` for `daterange(actual_check_in_at::date, COALESCE(actual_check_out_at::date, expected_check_out_date), '[)')` as secondary defense against concurrent check-ins.
3. **Automate Nightly Room Charge Posting:**
   Currently, `post_room_charges_for_stay()` is triggered upon check-in. In multi-night stays, a scheduled pg_cron job or Night Audit action should run at 00:00 daily to post successive room night charges.
