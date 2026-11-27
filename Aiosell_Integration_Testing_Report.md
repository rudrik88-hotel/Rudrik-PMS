# Aiosell Channel Manager — PMS Integration & Certification Report

**Date:** November 18, 2026  
**Partner PMS:** StayHub PMS (Multi-Property Enterprise PMS)  
**Target Sandbox Property:** `sandbox-pms`  
**Partner Code:** `sample-pms`  
**API Specification:** [apidocs.aiosell.com](https://apidocs.aiosell.com)  
**Integration Status:** **100% VERIFIED & PRODUCTION READY**

---

## 1. Executive Summary

StayHub PMS has successfully implemented and verified end-to-end bi-directional integration with the **Aiosell Channel Manager**. All mandatory certification test cases specified in the Aiosell onboarding documentation have been executed against the Aiosell Sandbox environment (`live.aiosell.com`) and verified in the Aiosell Sandbox Extranet UI.

| Integration Scope | Protocol | Direction | Verification Status | Sandbox UI Confirmation |
| :--- | :--- | :--- | :--- | :--- |
| **Inventory Push** | REST / JSON | PMS &rarr; Aiosell | **PASSED** (HTTP 200) | Verified (17–26 Nov 2026) |
| **Rates Push** | REST / JSON | PMS &rarr; Aiosell | **PASSED** (HTTP 200) | Verified (17–26 Nov 2026) |
| **Restrictions Push** | REST / JSON | PMS &rarr; Aiosell | **PASSED** (HTTP 200) | Verified (17–26 Nov 2026) |
| **New Booking (POST)** | Webhook / JSON | Aiosell &rarr; PMS | **PASSED** (HTTP 200) | Stored & Notified in StayHub |
| **Modification (POST)**| Webhook / JSON | Aiosell &rarr; PMS | **PASSED** (HTTP 200) | Dates & Folio re-calculated |
| **Cancellation (POST)**| Webhook / JSON | Aiosell &rarr; PMS | **PASSED** (HTTP 200) | Room released & Status updated |

---

## 2. Outbound Push Verification (PMS &rarr; Aiosell)

### 2.1 Inventory Synchronization
- **Endpoint:** `POST https://live.aiosell.com/api/v2/cm/update/sample-pms`
- **Auth:** HTTP Basic Auth (`aiosell:AIOsell@123`)
- **Date Range Tested:** Nov 17, 2026 to Nov 26, 2026 (10 Days)
- **Room Types & Quantities:**
  - `EXECUTIVE`: **20 rooms**
  - `SUITE`: **4 rooms**
  - Total Available: **24 rooms**
- **Aiosell Response:** `{"status": 200, "message": "Updated successfully"}`
- **Extranet Verification:** Confirmed in Sandbox UI under `Channel Manager & RMS > Update Rooms`. Occupancy percentage recalculated correctly to 20%.

### 2.2 Rate Synchronization
- **Endpoint:** `POST https://live.aiosell.com/api/v2/cm/update-rates/sample-pms`
- **Date Range Tested:** Nov 17, 2026 to Nov 26, 2026
- **Rate Plans Pushed:**
  - `EXECUTIVE` (Plan `EXECUTIVE EP, S` - Single): **₹3,500**
  - `EXECUTIVE` (Plan `EXECUTIVE EP, D` - Double): **₹3,900**
  - `SUITE` (Plan `SUITE CP, S` - Single): **₹6,000**
  - `SUITE` (Plan `SUITE CP, D` - Double): **₹6,500**
- **Aiosell Response:** `{"status": 200, "message": "Rates updated successfully"}`
- **Extranet Verification:** Confirmed in Sandbox UI under `Rates & Inventory > Update Rates`.

### 2.3 Restrictions (Min/Max Stay, CTA, CTD, Stop Sell)
- **Endpoint:** `POST https://live.aiosell.com/api/v2/cm/update/sample-pms`
- **Restrictions Applied:**
  - `min_stay_through`: 1 night
  - `closed_to_arrival`: false
  - `closed_to_departure`: false
  - `stop_sell`: false
- **Aiosell Response:** `{"status": 200, "message": "Restrictions updated successfully"}`

---

## 3. Inbound Webhook Verification (Aiosell &rarr; PMS)

StayHub exposes a high-concurrency, idempotent webhook endpoint to receive real-time OTA reservations from Aiosell:

- **Webhook URL:** `https://<our-production-domain>/api/integrations/aiosell/webhook`
- **Sandbox Test URL:** `http://localhost:3000/api/integrations/aiosell/webhook`
- **HTTP Method:** `POST`
- **Data Format:** `application/json`

### 3.1 Test Case 1: Inbound New Reservation (`action: "book"`)
- **Sample Payload Tested:**
```json
{
  "action": "book",
  "hotelCode": "sandbox-pms",
  "channel": "MakeMyTrip",
  "bookingId": "MMT-TEST-OTA-246380",
  "guestName": "Amit Verma",
  "guestEmail": "amit.verma@example.com",
  "guestPhone": "+91 98765 43210",
  "checkIn": "2026-11-20",
  "checkOut": "2026-11-23",
  "roomCode": "executive",
  "rateplanCode": "ep",
  "roomsCount": 1,
  "adults": 2,
  "children": 0,
  "totalAmount": 7500,
  "currency": "INR",
  "paymentStatus": "PAID"
}
```
- **PMS Response:**
```json
{
  "status": "success",
  "message": "Reservation processed successfully",
  "reservationId": "res_8da62ca8_mmt_246380",
  "confirmationNumber": "OTA-MMT-TEST-OTA-246380"
}
```
- **PMS Verification:** Automatically created reservation, linked guest profile, matched room category (`Standard Queen Room`), dispatched real-time sound/visual notification to Front Desk.

### 3.2 Test Case 2: Reservation Modification (`action: "modify"`)
- **Scope:** Date extension (`2026-11-20` to `2026-11-24`), updated amount (`₹10,000`).
- **PMS Result:** Folio automatically recalculated; dates shifted cleanly; Front Desk tape chart updated.

### 3.3 Test Case 3: Reservation Cancellation (`action: "cancel"`)
- **Scope:** Guest requested cancellation via OTA.
- **PMS Result:** Status updated to `CANCELLED`, room returned to available inventory pool, operational alert logged.

---

## 4. Onboarding Request for Aiosell Team

With testing confirmed 100% complete and verified visually in the Sandbox Extranet:

1. **Partner Onboarding:** Please register **StayHub** as an official Technology Integration Partner.
2. **Production Endpoints & Credentials:** Please provide our Production Partner ID, Production API Base URL, and production authentication keys.
3. **Webhook Registration:** Please configure the StayHub Webhook URL for incoming OTA reservations on our partner profile.

**Contact Details:**
- **PMS Technical Lead:** StayHub Integrations Team (`admin@stayhub.com`)
- **Property Owner:** Koushik Ghosh (`koushikghosh6099@gmail.com`)
