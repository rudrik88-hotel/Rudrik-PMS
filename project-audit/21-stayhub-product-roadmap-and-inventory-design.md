# STAYHUB PMS — PRODUCT ROADMAP & MULTI-PROPERTY INVENTORY ARCHITECTURE
**Document ID:** `project-audit/21-stayhub-product-roadmap-and-inventory-design.md` (also referenced as `22-stayhub-product-roadmap-and-inventory-design.md`)  
**Status:** COMPLETE PRODUCT SPECIFICATION & ENGINEERING BLUEPRINT  
**Version:** 1.0 (Production Release Candidate)  
**Target Enterprise Deployment:** 3 Active Hotel Properties Expanding to 5 Properties (Multi-Chain SaaS Ready)  

---

## 1. Product Modules Overview

To evolve StayHub from a core Front Desk PMS into an enterprise-grade, full-service **Hotel Property Management & Hospitality Resource Planning (HRP)** system, the platform is structured into **12 core operational modules**:

```mermaid
flowchart TD
    subgraph Corporate["Corporate & Governance"]
        M10["10. Org BI & Corporate Analytics"]
        M02["02. Multi-Property Inventory"]
        M03["03. Central Procurement & Vendors"]
    end

    subgraph Operations["Hotel Property Operations"]
        M01["01. Core PMS & Front Desk"]
        M04["04. Housekeeping & Linen"]
        M05["05. Restaurant POS & Kitchen KDS"]
        M06["06. Engineering & Maintenance"]
        M07["07. Fixed Asset Register"]
        M12["12. Banquets & Events"]
    end

    subgraph Financials["Accounting & Guest Journey"]
        M08["08. Billing, Folios & GST Invoicing"]
        M09["09. Automated Daily Night Audit"]
        M11["11. Guest Self-Service & Digital QR"]
    end

    Corporate --> Operations
    Operations --> Financials
```

### Module Breakdown

| Module # | Module Name | Scope & Primary Capabilities |
|---|---|---|
| **01** | **Core PMS & Front Desk** | Room tape chart, reservation calendar, guest profiles, check-in/checkout, walk-ins, room assignment, OTA channel management (Aiosell). |
| **02** | **Multi-Property Inventory** | Central warehouse, property main stores, departmental closets, real-time stock balances, FIFO/MAC valuation, inter-hotel transfers. |
| **03** | **Procurement & Vendors** | Supplier management, purchase requisitions, tiered PO approval workflows, Goods Receipt Notes (GRN), 3-way invoice matching, RTV. |
| **04** | **Housekeeping & Linen** | Room status boards (dirty/clean/inspected), cleaner assignments, linen rotation, laundry tracking, room amenities par replenishment. |
| **05** | **Restaurant & F&B** | Dining table management, POS check billing, room charge integration, KDS kitchen dispatch, recipe Bill-of-Materials (BOM) ingredient deduction. |
| **06** | **Maintenance & Engineering** | Work order dispatch, out-of-order/maintenance room blocking, preventive maintenance schedules, spare parts consumption. |
| **07** | **Fixed Asset Register** | Capital asset registry (HVAC, TVs, DG sets, vehicles), serial tagging, depreciation schedules (SLM/WDV), repair and AMC logs. |
| **08** | **Billing & GST Accounting** | Double-entry guest folios, split payments, Indian GST compliance (tiered slabs, CGST/SGST/IGST, SAC codes), invoices, credit notes. |
| **09** | **Automated Night Audit** | Midnight business date rollover, automated daily room & tax accrual posting, cashier balance reconciliation, trial balance balancing. |
| **10** | **Organization Analytics (BI)**| Portfolio-wide executive command center: RevPAR, ADR, Occupancy %, group procurement volume discounts, cross-property financial rollups. |
| **11** | **Guest Self-Service Portal** | Room QR mobile web ordering, in-room dining, digital concierge amenity requests, digital express check-in and checkout. |
| **12** | **Banquets & Event Planning** | Conference hall and banquet bookings, catering packages, event billing, AV equipment rental, banquet deposit management. |

---

## 2. Multi-Property Inventory Management Detailed Design

### A. Product Catalogue & Taxonomy
The inventory catalogue establishes the universal taxonomy for all physical items procured, stored, transferred, and consumed across the hotel chain.

```mermaid
flowchart TD
    Cat[Item Category Hierarchy] --> FB[Food & Beverage]
    Cat --> HK[Housekeeping & Linen]
    Cat --> MT[Maintenance & Engineering]
    Cat --> OS[Office & Administration]
    Cat --> MB[Guest Minibar]

    FB --> FB_Perishable[Perishables: Dairy, Meat, Vegetables]
    FB --> FB_Dry[Dry Stores: Rice, Spices, Flour]
    FB --> FB_Beverage[Beverages: Tea, Coffee, Syrups]

    HK --> HK_Linen[Linen: Bedsheets, Pillowcases, Bath Towels]
    HK --> HK_Toiletries[Guest Amenities: Soaps, Shampoos, Dental Kits]
    HK --> HK_Chemicals[Cleaning Chemicals: Detergents, Sanitizers]

    MT --> MT_HVAC[HVAC Spares: Filters, Refrigerant Gas]
    MT --> MT_Elec[Electrical: LED Bulbs, Switches, Fuses]
    MT --> MT_Plumbing[Plumbing: Washers, Valves, Pipes]
```

#### 1. Universal SKU Structure
Every item is assigned a standardized SKU using the pattern: `[DEPT]-[CATEGORY]-[SUBCLASS]-[ITEM_CODE]`  
- *Example 1:* `HK-AMEN-BATH-SOAP20G` (Housekeeping &rarr; Amenities &rarr; Bath Soap 20g)
- *Example 2:* `FB-DRY-GRAIN-RICEBASM` (Food & Beverage &rarr; Dry Stores &rarr; Basmati Rice 1kg)
- *Example 3:* `MT-ELEC-LIGHT-LEDB9W` (Maintenance &rarr; Electrical &rarr; LED Bulb 9W B22)

#### 2. Unit of Measure (UOM) & Conversion Ratios
Items are frequently purchased in bulk units (e.g., cartons, boxes, 50kg sacks) but issued and consumed in smaller operational units (e.g., bottles, sachets, grams).
- **Base/Issue UOM:** The smallest atomic unit in which stock is deducted (e.g., `PIECE`, `GRAM`, `ML`).
- **Purchase UOM:** The commercial packaging unit from suppliers (e.g., `BOX_100`, `BAG_50KG`, `CASE_24`).
- **Conversion Factor Table:**
  | Purchase UOM | Base UOM | Conversion Factor | Typical Items |
  |---|---|---|---|
  | `CASE_24` | `BOTTLE` | 24 | Packaged Mineral Water 1L |
  | `BOX_100` | `PIECE` | 100 | Dental Kits, Shower Caps |
  | `BAG_50KG` | `KG` | 50 | Basmati Rice, Sugar, Flour |
  | `CAN_5L` | `LITER` | 5 | Housekeeping Floor Cleaner |

#### 3. Reorder Thresholds & Safety Stock
To prevent stockouts without tying up excessive working capital, each property and location configures:
- **Minimum Stock Level (Safety Buffer):** Absolute lowest stock before triggering emergency procurement.
- **Reorder Point (ROP):** `ROP = (Daily Average Consumption * Lead Time in Days) + Safety Buffer`.
- **Maximum Stock Level:** Ceiling to prevent storage congestion and perishable spoilage.
- **Economic Order Quantity (EOQ):** Pre-calculated batch size for optimal supplier purchase discounts.

---

### B. Hierarchical Inventory Locations

```mermaid
flowchart TD
    Org[Hotel Organization Group] --> CW[Central Organization Warehouse]
    
    Org --> Prop1[Property 1: Grand Azure Resort, Goa]
    Org --> Prop2[Property 2: Azure City Suites, Mumbai]
    Org --> Prop3[Property 3: Azure Mountain Lodge, Manali]

    CW -. "Inter-Hotel Transfer" .-> Prop1_MS[Hotel 1 Main Store]
    CW -. "Inter-Hotel Transfer" .-> Prop2_MS[Hotel 2 Main Store]
    CW -. "Inter-Hotel Transfer" .-> Prop3_MS[Hotel 3 Main Store]

    Prop1_MS --> H1_KITCHEN[Central Kitchen Cold & Dry Store]
    Prop1_MS --> H1_BAR[Azure Bistro Bar Store]
    Prop1_MS --> H1_HK[Housekeeping Main Linen Store]
    Prop1_MS --> H1_ENG[Engineering Maintenance Workshop]

    H1_HK --> H1_F1[Floor 1 Linen & Amenity Closet]
    H1_HK --> H1_F2[Floor 2 Linen & Amenity Closet]
    H1_HK --> H1_F3[Floor 3 Linen & Amenity Closet]
```

- **Level 1 — Central Organization Warehouse:** Located centrally for the hotel group. Procures bulk commodities (linen, luxury bath amenities, dry ration grains) directly from manufacturers with corporate volume discounts.
- **Level 2 — Property Main Stores:** Central inventory receiving dock and secure storeroom for each individual hotel.
- **Level 3 — Departmental Sub-Stores & Closets:** Operational holding points (Kitchen stores, Bar racks, Housekeeping floor closets, Maintenance sheds).
- **Virtual Location — In-Transit Stock:** Dedicated virtual store representing goods that have departed one location but have not yet been accepted at the destination.

---

### C. End-to-End Procurement Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Dept as Department Head (HK/FB/Maint)
    actor Store as Store Manager
    actor GM as General Manager / Owner
    actor Supp as Vendor / Supplier
    participant PMS as StayHub Procurement Engine

    Dept->>PMS: Create Purchase Requisition (Items, Quantities, Target Location)
    PMS->>Store: Notify Pending PR for Review
    Store->>PMS: Consolidate PRs into Purchase Order (PO)
    alt PO Total <= ₹10,000
        Store->>PMS: Auto-Approved by Store Manager
    else PO Total <= ₹50,000
        PMS->>GM: Escalate PO to Hotel General Manager
        GM->>PMS: Approve PO
    else PO Total > ₹50,000
        PMS->>GM: Escalate PO to Corporate Owner
        GM->>PMS: Approve PO
    end
    PMS->>Supp: Dispatch Official PO PDF via Email / EDI
    Supp->>Store: Deliver Physical Goods with Delivery Challan
    Store->>PMS: Generate Goods Receipt Note (GRN)
    Note over Store,PMS: Quality inspection: Record accepted/rejected quantities & batch expiry
    PMS->>PMS: Atomically increment stock at receiving location
    PMS->>PMS: Execute 3-Way Match (PO vs GRN vs Vendor Invoice)
    PMS-->>Store: Print GRN & Route Invoice to Accounts Payable
```

#### 1. Vendor / Supplier Profiles
- Master vendor entity: Business Legal Name, Trade Name, GSTIN, PAN, Bank Details (IFSC, Account Number), Default Payment Terms (Net 30, COD, Advance), Vendor Performance Score (calculated from on-time delivery % and reject rate).

#### 2. Tiered Approval Matrix
- **Level 1 (Department Head):** Requisition creation (PR).
- **Level 2 (Store Manager / Purchasing Officer):** Requisition consolidation and PO generation up to ₹10,000.
- **Level 3 (Property General Manager):** Approval of POs between ₹10,001 and ₹50,000.
- **Level 4 (Corporate Owner / CFO):** Approval of capital expenditure and bulk POs exceeding ₹50,000.

#### 3. Goods Receipt Note (GRN) & Quality Inspection
Upon physical delivery at the hotel receiving dock:
- The receiving clerk verifies goods against the open PO.
- System allows **partial delivery**; remaining balances stay open on the PO.
- Physical quality check records:
  - `quantity_received`
  - `quantity_accepted`
  - `quantity_rejected` (with rejection reason: damaged, wrong specification, expired)
  - Batch number, manufacturing date, and expiry date for perishable food and cosmetic toiletries.
- Trigger `process_stock_movement` automatically executes to credit the stock ledger.

#### 4. Three-Way Matching & Return-to-Vendor (RTV)
- The system automatically reconciles: **Purchase Order** &harr; **Goods Receipt Note** &harr; **Supplier Tax Invoice**.
- If variances in unit price or quantity exceed 1%, the invoice is flagged for finance review.
- Rejected goods generate an automated **Return to Vendor (RTV)** voucher and debit note.

---

### D. Stock Valuation & Management

#### 1. Stock Valuation Methods
StayHub supports two industry-standard valuation methodologies:
1. **Moving Weighted Average Cost (MAC) [Default]:**
   Whenever a new batch of goods is received at a different unit price, the average unit cost of that item at the location is recalculated:
   $$	ext{New Cost} = rac{(	ext{Current Qty} 	imes 	ext{Current Cost}) + (	ext{Received Qty} 	imes 	ext{Received Unit Price})}{	ext{Current Qty} + 	ext{Received Qty}}$$
2. **First-In, First-Out (FIFO) Batch Tracking:**
   Critical for F&B perishables. Every GRN creates an `inventory_batches` record with its arrival date and expiry date. Stock deductions consume older batches first.

#### 2. Stock Adjustments & Physical Cycle Counts
- **Daily / Weekly Cycle Counts:** Blind count sheets generated for storekeepers without revealing expected quantities.
- **Variance Reconciliations:** Any deviation between physical count and system balance generates a `stock_adjustments` record:
  - Positive variance: Recorded as stock discovery (credited at current MAC).
  - Negative variance: Categorized by reason code (`BREAKAGE`, `SPOILAGE`, `THEFT_SHRINKAGE`, `EXPIRED`) and posted to the department expense ledger upon GM sign-off.

---

### E. Departmental Stock Consumption Workflows

```mermaid
flowchart LR
    Store[Property Main Store] -->|Internal Stock Transfer| HK_Closet[Floor 2 HK Closet]
    Store -->|Internal Stock Transfer| Kitchen[Central Kitchen Store]
    Store -->|Internal Stock Transfer| Maint[Engineering Workshop]

    HK_Closet -->|Auto Par Deduction on Room Inspection| RoomClean[Room 203 Cleaned: 2 Soaps, 2 Shampoos]
    Kitchen -->|POS Recipe BOM Explosion| DishSale[Order #104: 250g Chicken, 150g Basmati Rice]
    Maint -->|Work Order Issue| Repair[Work Order #52: 1 LED Bulb 9W, 1 Washer]
```

#### 1. Housekeeping Consumption
- **Linen Cycle Management:** Tracks 4-par rotation of linen (1 Par in Room, 1 Par Clean in Floor Closet, 1 Par Soiled in Transit, 1 Par at Commercial Laundry).
- **Guest Amenities Par Depletion:** When a room status is updated from `dirty` to `inspected`, the system records standard consumable depletion against the floor's linen closet (e.g., 2 bath soaps, 2 shampoos, 1 shower cap, 2 tea bags, 2 sugar sachets).

#### 2. Restaurant & Kitchen Recipe Bill of Materials (BOM)
- Each restaurant menu item is mapped to its constituent raw ingredients via `menu_item_inventory_items`.
- When an order is completed at the POS or marked served on the KDS:
  - System executes recipe explosion.
  - Raw materials are decremented from the Kitchen dry/cold store.
  - Spoilage and kitchen wastage are logged separately by chefs at end of shift.

#### 3. Maintenance & Engineering Spare Parts
- Technicians select required spare parts directly within the Maintenance Ticket interface (e.g., Ticket for Room 304: "AC not cooling" &rarr; issue 1 AC Air Filter and 0.5kg R32 Gas).
- Costs are allocated directly to the room maintenance cost center.

---

### F. Inter-Hotel Stock Transfers

To support the 3 to 5 hotel chain, inventory can be transferred between properties or dispatched from the Central Warehouse without risking dual-counting or stock leaks.

```mermaid
stateDiagram-v2
    [*] --> Requested: Hotel A creates Transfer Request
    Requested --> Approved: Corporate / Source Store Approves
    Approved --> Dispatched: Goods physically leave Hotel A
    note right of Dispatched
        Stock decremented from Hotel A.
        Credited to virtual 'In-Transit' location.
        Valuation remains on chain balance sheet.
    end note
    Dispatched --> Received: Hotel B counts physical goods
    Received --> Reconciled: Quantities match; credited to Hotel B Store
    Received --> DiscrepancyReported: Shortage or damage noted
    DiscrepancyReported --> Reconciled: Loss written off to transit loss ledger
    Reconciled --> [*]
```

#### Rules for Inter-Hotel Transfers:
1. **Zero Dual-Counting:** The moment goods are dispatched, they are decremented from the issuing hotel's stock and placed into the `In-Transit` virtual store.
2. **Chain Balance Retention:** During transit, goods remain on the organization's consolidated balance sheet.
3. **Mandatory Delivery Challan & Gate Pass:** System generates a serialized inter-property transit document with vehicle number and driver signature.
4. **Discrepancy Resolution:** If Hotel A dispatches 50 bottles of wine but Hotel B receives 48 intact and 2 broken, Hotel B receives 48 into stock, and an automated transit damage adjustment of 2 units is charged to the logistics cost center.

---

### G. Comprehensive Inventory Reports

1. **Current Stock on Hand:** Real-time quantity, UOM, batch, and expiry date by property and sub-location.
2. **Inventory Valuation Report:** Total asset value by category and department using Weighted Average Cost and FIFO.
3. **Stock Cardex (Audit Movement Trail):** Complete transactional history of every receipt, issue, transfer, and adjustment for any SKU.
4. **Low Stock & Auto-Reorder Report:** Lists all items at or below Reorder Point with suggested purchase quantities.
5. **Consumption Analysis:** Departmental consumption breakdown per occupied room (Cost Per Occupied Room - CPOR).
6. **Perishable Expiry Horizon:** Forward-looking 30/60/90 day expiry report for food, beverages, and cosmetic toiletries.
7. **Vendor Performance & Price Variance:** Comparison of quoted PO prices vs actual invoice charges, and on-time fulfillment rates.
8. **Inter-Hotel Transfer Reconciliation:** Complete ledger of goods in transit between the 3 to 5 properties.

---

## 3. Inventory Database Architecture & Migration Schema

### 3.1 Reuse of Existing 15 Tables
StayHub's migration `supabase/migrations/20260925000019_create_inventory_and_suppliers.sql` already defines the core inventory schema. Below is the mapping of existing tables and the required enhancements:

```mermaid
erDiagram
    organizations ||--o{ inventory_locations : "owns central stores"
    properties ||--o{ inventory_locations : "owns hotel stores"
    inventory_locations ||--o{ inventory_stock : "holds stock"
    inventory_items ||--o{ inventory_stock : "tracked in"
    inventory_categories ||--o{ inventory_items : "classifies"
    suppliers ||--o{ purchase_orders : "receives"
    purchase_orders ||--o{ purchase_order_items : "contains"
    purchase_orders ||--o{ goods_receipts : "fulfilled by"
    goods_receipts ||--o{ goods_receipt_items : "contains"
    inventory_stock ||--o{ inventory_stock_movements : "audited by"
    inventory_transfers ||--o{ inventory_transfer_items : "specifies"
    menu_item_inventory_items }o--|| inventory_items : "consumes"
```

### 3.2 Supplemental Migration Schema (`20261119000005_inventory_enhancements.sql`)
To complete the enterprise multi-property and asset management capabilities, the following supplemental tables and constraints must be added:

```sql
-- 1. Unit of Measure Conversion Table
CREATE TABLE inventory_uom_conversions (
    conversion_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID REFERENCES inventory_items(item_id) ON DELETE CASCADE,
    from_uom TEXT NOT NULL,
    to_uom TEXT NOT NULL,
    conversion_factor NUMERIC(12,4) NOT NULL CHECK (conversion_factor > 0),
    organization_id UUID NOT NULL REFERENCES organizations(organization_id),
    CONSTRAINT unq_item_uom_conversion UNIQUE (item_id, from_uom, to_uom)
);

-- 2. Physical Inventory Cycle Counts
CREATE TABLE inventory_cycle_counts (
    count_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    location_id UUID NOT NULL REFERENCES inventory_locations(location_id),
    count_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status TEXT NOT NULL CHECK (status IN ('draft', 'in_progress', 'completed', 'approved', 'cancelled')),
    initiated_by UUID NOT NULL REFERENCES auth.users(id),
    approved_by UUID REFERENCES auth.users(id),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE inventory_cycle_count_items (
    count_item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    count_id UUID NOT NULL REFERENCES inventory_cycle_counts(count_id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES inventory_items(item_id),
    system_quantity NUMERIC(12,2) NOT NULL,
    counted_quantity NUMERIC(12,2) NOT NULL,
    variance NUMERIC(12,2) GENERATED ALWAYS AS (counted_quantity - system_quantity) STORED,
    unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    variance_value NUMERIC(12,2) GENERATED ALWAYS AS ((counted_quantity - system_quantity) * unit_cost) STORED,
    variance_reason TEXT
);

-- 3. Inter-Property Transfer Status & Logistics
ALTER TABLE inventory_transfers 
ADD COLUMN IF NOT EXISTS source_property_id UUID REFERENCES properties(property_id),
ADD COLUMN IF NOT EXISTS destination_property_id UUID REFERENCES properties(property_id),
ADD COLUMN IF NOT EXISTS vehicle_number TEXT,
ADD COLUMN IF NOT EXISTS driver_name TEXT,
ADD COLUMN IF NOT EXISTS dispatch_timestamp TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS receipt_timestamp TIMESTAMPTZ;

-- 4. Multi-Tenant RLS Policies for Central & Property Stores
CREATE POLICY rls_inventory_locations_org ON inventory_locations
FOR ALL TO authenticated
USING (
    property_id IN (
        SELECT property_id FROM property_memberships 
        WHERE user_id = auth.uid() AND is_active = true
    ) OR (
        property_id IS NULL AND organization_id IN (
            SELECT organization_id FROM organization_memberships 
            WHERE user_id = auth.uid() AND role IN ('OWNER', 'ADMIN', 'GENERAL_MANAGER')
        )
    )
);
```

---

## 4. PMS Integration Touchpoints

1. **Housekeeping Room Status Integration:**
   - When a room transition from `dirty` to `inspected` is saved in `src/app/actions/housekeeping-actions.ts`, the system checks the room type's standard amenity bill of materials.
   - A background stock movement is posted: `source_location` = Floor Closet, `movement_type` = `CONSUMPTION`, `reference_type` = `housekeeping_inspection`.
2. **Front Desk & Minibar Checkout Integration:**
   - During guest stay, minibar replenishment is entered via Front Desk or Mobile HK app.
   - The charge is posted to the guest folio (`charge_type = 'minibar'`), and inventory is automatically deducted from the room minibar stock.
3. **Restaurant POS & Kitchen KDS Integration:**
   - Dispatching a food order triggers recipe explosion: raw ingredients are deducted from Kitchen Store.
   - If an ingredient reaches zero stock, the POS automatically marks that dish as **86'd (Sold Out)** to prevent order taking.
4. **Finance & Supplier Accounts Payable:**
   - Completed Goods Receipt Notes (GRN) automatically generate draft accounts payable bills in the finance ledger, ready for payment voucher creation.

---

## 5. Fixed Asset Management Register

Fixed assets (capital expenditures) are strictly decoupled from consumable inventory to adhere to accounting standards.

```mermaid
classDiagram
    class FixedAsset {
        +UUID asset_id
        +UUID property_id
        +UUID organization_id
        +String asset_tag
        +String serial_number
        +String category (HVAC, TV, Generator, Kitchen, Furniture, Vehicle)
        +String name
        +Date purchase_date
        +Numeric purchase_cost
        +Numeric salvage_value
        +Int useful_life_years
        +String depreciation_method (SLM, WDV)
        +UUID assigned_room_id
        +UUID assigned_department_id
        +String status (active, in_repair, retired, disposed)
    }
    class AssetMaintenanceLog {
        +UUID log_id
        +UUID asset_id
        +Date service_date
        +String service_type (preventive, breakdown, AMC)
        +Numeric cost
        +String vendor_name
        +String technician_notes
        +Date next_scheduled_service
    }
    FixedAsset "1" --> "many" AssetMaintenanceLog
```

### Asset Categories & Depreciation Rules
- **HVAC & Climate Control:** 10-year useful life; quarterly mandatory filter and compressor inspection.
- **Televisions & In-Room AV:** 5-year useful life; tracked by physical room number and serial tag.
- **Diesel Generators & Heavy Electrical:** 15-year useful life; tracked with running hour logs and fuel consumption.
- **Commercial Kitchen Appliances (Ovens, Cold Rooms):** 8-year useful life; semi-annual AMC service contracts.
- **Hotel Fleet & Transport Vehicles:** 8-year useful life; road tax, insurance renewal, and mileage service tracking.

---

## 6. Organization-Level Consolidated Dashboard

Corporate owners and executive directors managing the 3 to 5 hotel properties require an aggregated view across the chain.

```mermaid
flowchart TD
    subgraph CorporateView["Corporate Executive Dashboard (/org/[orgId]/dashboard)"]
        KPI1["Portfolio Occupancy: 84.2% across 3 Hotels"]
        KPI2["Chain RevPAR: ₹4,850 | ADR: ₹5,760"]
        KPI3["Consolidated Inventory Value: ₹38.4 Lakhs"]
        KPI4["Inter-Hotel Stock In-Transit: 4 Transfers Active"]
        KPI5["Group Procurement Spend: ₹12.8L (MTD)"]
    end

    subgraph PropBreakdown["Property Performance Comparison"]
        P1["Grand Azure Resort, Goa: 92% Occ | ₹6,400 ADR"]
        P2["Azure City Suites, Mumbai: 88% Occ | ₹5,800 ADR"]
        P3["Azure Mountain Lodge, Manali: 72% Occ | ₹4,200 ADR"]
    end

    CorporateView --> PropBreakdown
```

### Key Corporate Metrics & Analytics:
1. **Consolidated Chain Financials:** Total portfolio revenue (Room, F&B, Banquets, Services), average occupancy percentage, chain-wide RevPAR and ADR.
2. **Central Procurement & Volume Purchasing:** Aggregated demand across all hotels to negotiate bulk supplier discounts on linens, amenities, and dry food items.
3. **Cross-Property Inventory Valuation:** Instant balance sheet view of total inventory assets held across the Central Warehouse and each individual hotel store.
4. **Maintenance & Asset Reliability Index:** Real-time visibility into out-of-order rooms, pending critical maintenance tickets, and equipment downtime across all properties.

---

## 7. Phased Implementation Roadmap (Phases A through H)

The roadmap is structured into 8 sequential phases to ensure seamless expansion without destabilizing active hotel front desk operations:

```mermaid
gantt
    title StayHub Enterprise Expansion Roadmap
    dateFormat  YYYY-MM-DD
    section Core Hardening
    Phase A: Security & Tenant Isolation      :a1, 2026-12-01, 14d
    Phase B: Booking & Financial Reliability  :a2, after a1, 14d
    Phase C: Night Audit & Daily Accrual      :a3, after a2, 14d
    section Inventory & Procurement
    Phase D: Inventory Foundation (UI & POs)  :b1, after a3, 21d
    Phase E: Department Stock Consumption     :b2, after b1, 14d
    Phase F: Housekeeping & Maintenance Ops   :b3, after b2, 14d
    section Advanced Enterprise
    Phase G: Restaurant & Recipe BOM          :c1, after b3, 21d
    Phase H: Organization BI & Analytics      :c2, after c1, 14d
```

### Phase Summary:
- **Phase A: Security and Tenant Isolation (Weeks 1–2):** Drop anonymous RLS policies, harden `SECURITY DEFINER` RPCs, eliminate hardcoded staff credentials, enforce caller RBAC.
- **Phase B: Booking and Financial Reliability (Weeks 3–4):** Implement room-type advisory locks, fix walk-in GST (12%), fix revenue report column queries, enforce refund boundaries.
- **Phase C: Night Audit and Financial Foundation (Weeks 5–6):** Deploy `night_audit_runs` table, automated midnight room charge posting daemon, cashier balancing, and business date rollover.
- **Phase D: Inventory and Procurement Foundation (Weeks 7–9):** Build complete Next.js operational UI for existing 15 inventory tables: Item Catalogue, Stores, Purchase Orders, Goods Receipt Notes (GRN), and Stock Adjustments.
- **Phase E: Department-Wise Stock Consumption (Weeks 10–11):** Deploy departmental store requisitions, linen cycle tracking, and maintenance spare parts issuance.
- **Phase F: Housekeeping & Maintenance Improvements (Weeks 12–13):** Automatic guest amenity par replenishment on room clean, fixed asset register with AMC logs.
- **Phase G: Restaurant & Recipe-Based Inventory (Weeks 14–16):** Menu item recipe BOM explosion, automatic kitchen dry/cold store deduction on POS order completion.
- **Phase H: Organization Analytics & Advanced Reporting (Weeks 17–18):** Corporate executive multi-property dashboard, portfolio RevPAR/ADR comparisons, group procurement analytics.

---

## 8. Final Recommendations & MVP Scope

### 8.1 Recommended MVP Scope (for 3 to 5 Hotel Group Launch)
To achieve commercial deployment across the initial 3 hotels within 60 days:
1. **Core Front Desk & Reservations:** Maintain active tape chart, bookings grid, guest check-in/checkout, and Aiosell OTA synchronization.
2. **Security & Financial Patches (Phases A & B):** Mandatory prerequisites before processing real guest credit cards or government tax returns.
3. **Daily Night Audit Engine (Phase C):** Essential for accurate daily revenue recognition and GST compliance.
4. **Basic Inventory & Procurement (Phase D):** Product catalogue, property main stores, POs, and GRNs for central purchasing.

### 8.2 Deferred Post-MVP Features
The following advanced features should be scheduled for post-launch releases (Phases G & H):
- Automated Recipe BOM deduction for complex kitchen dishes (implement basic kitchen dry store issues first).
- Automated depreciation accounting journal entries (track fixed assets and maintenance logs first).
- Complex banquet multi-hall event configuration (use standard billing folios initially).

### 8.3 Architecture & Database Strategy Decisions
1. **Database-Enforced Business Rules:** Critical constraints (negative stock prevention, room overlap prevention, refund limits) must reside in PostgreSQL triggers and check constraints, not solely in client-side code.
2. **Server Actions vs RPCs:** Use Next.js Server Actions for UI orchestration and view-model preparation; use PostgreSQL stored procedures for multi-table atomic transactions (booking creation, checkout, night audit accrual).
3. **Statutory Tax Compliance:** Centralize all Indian GST calculations inside a dedicated database function `calculate_gst()` to support future tax slab adjustments without code refactoring.

### 8.4 Exact First Implementation Task
**Immediate Next Action:** Execute **Batch 1 (Security Hotfixes & RPC Hardening)**:
1. Apply migration `20261119000001_security_remediation.sql` to drop anonymous restaurant RLS and secure billing RPCs.
2. Patch `src/lib/staff/actions.ts` to enforce caller RBAC and eliminate default password `StayHub@2026`.
3. Fix the SQL column name error (`fc.amount` &rarr; `fc.total_amount`) in `src/lib/reports/revenue-actions.ts`.
