import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeRequiredKitQuantity,
  getAllocationBasisLabel,
  resolveEffectiveCheckInRules,
  type CheckInKitRuleInput,
} from "@/lib/inventory/checkin-kit";
import {
  applyCheckInInventoryKitsForStay,
  moveStayReturnablesToLaundryOnCheckout,
} from "@/lib/inventory/checkin-sync";

function createMockSupabase(seed?: {
  kitRows?: Array<Record<string, unknown>>;
  stockRows?: Array<Record<string, unknown>>;
  existingAllocs?: Array<Record<string, unknown>>;
  withGuestRows?: Array<Record<string, unknown>>;
  locations?: Array<Record<string, unknown>>;
}) {
  const insertedAllocs: Array<Record<string, unknown>> = [];
  const insertedMovements: Array<Record<string, unknown>> = [];
  const insertedShortages: Array<Record<string, unknown>> = [];
  const updatedStock: Array<{ id: string; payload: Record<string, unknown> }> = [];
  const updatedAllocs: Array<{ ids: string[]; payload: Record<string, unknown> }> = [];

  const mock = {
    from(table: string) {
      const filters: Record<string, unknown> = {};
      let inIds: string[] | null = null;
      let op: "select" | "update" | "insert" = "select";
      let payload: unknown = null;

      const builder = {
        select() {
          return builder;
        },
        eq(col: string, val: unknown) {
          filters[col] = val;
          return builder;
        },
        in(_col: string, vals: string[]) {
          inIds = vals;
          return builder;
        },
        order() {
          return builder;
        },
        limit() {
          return builder;
        },
        maybeSingle: async () => {
          if (table === "inventory_locations") {
            return { data: seed?.locations?.[0] ?? { id: "loc-main" }, error: null };
          }
          if (table === "stays") {
            return {
              data: {
                room_id: "room-101",
                guest_id: "guest-1",
                adults: 2,
                children: 1,
                room: { room_type_id: "rt-deluxe" },
              },
              error: null,
            };
          }
          return { data: null, error: null };
        },
        update(data: Record<string, unknown>) {
          op = "update";
          payload = data;
          return builder;
        },
        insert(data: unknown) {
          op = "insert";
          payload = data;
          if (table === "inventory_room_allocations") {
            insertedAllocs.push(data as Record<string, unknown>);
          } else if (table === "inventory_stock_movements") {
            if (Array.isArray(data)) {
              insertedMovements.push(...(data as Array<Record<string, unknown>>));
            } else {
              insertedMovements.push(data as Record<string, unknown>);
            }
          } else if (table === "inventory_checkin_shortages") {
            insertedShortages.push(data as Record<string, unknown>);
          }
          return Promise.resolve({ data: null, error: null });
        },
        then(
          onFulfilled: (val: { data: unknown; error: null }) => unknown
        ) {
          let data: unknown = [];
          if (op === "update") {
            if (table === "inventory_stock") {
              updatedStock.push({
                id: String(filters.id),
                payload: payload as Record<string, unknown>,
              });
            } else if (table === "inventory_room_allocations") {
              updatedAllocs.push({
                ids: inIds || [],
                payload: payload as Record<string, unknown>,
              });
            }
            return Promise.resolve({ data: null, error: null }).then(onFulfilled);
          }

          if (table === "inventory_checkin_kits") {
            data = seed?.kitRows || [];
          } else if (table === "inventory_room_allocations") {
            if (filters.status === "WITH_GUEST") {
              data = seed?.withGuestRows || [];
            } else {
              data = seed?.existingAllocs || [];
            }
          } else if (table === "inventory_stock") {
            const itemId = filters.inventory_item_id;
            data = (seed?.stockRows || []).filter(
              (r) => !itemId || r.inventory_item_id === itemId
            );
          }

          return Promise.resolve({ data, error: null }).then(onFulfilled);
        },
      };

      return builder;
    },
  };

  return {
    client: mock as unknown as SupabaseClient,
    insertedAllocs,
    insertedMovements,
    insertedShortages,
    updatedStock,
    updatedAllocs,
  };
}

describe("inventory check-in kit rules & quantity calculation", () => {
  it("prioritizes room-type rules over global default rules and skips inactive rules", () => {
    const rules: CheckInKitRuleInput[] = [
      {
        id: "global-towel",
        inventory_item_id: "item-towel",
        room_type_id: null,
        quantity: 1,
        allocation_basis: "PER_GUEST",
        is_active: true,
      },
      {
        id: "suite-towel",
        inventory_item_id: "item-towel",
        room_type_id: "rt-suite",
        quantity: 2,
        allocation_basis: "PER_GUEST",
        is_active: true,
      },
      {
        id: "global-water",
        inventory_item_id: "item-water",
        room_type_id: null,
        quantity: 2,
        allocation_basis: "PER_ROOM",
        is_active: true,
      },
      {
        id: "paused-soap",
        inventory_item_id: "item-soap",
        room_type_id: null,
        quantity: 1,
        allocation_basis: "PER_ROOM",
        is_active: false,
      },
    ];

    const suiteEffective = resolveEffectiveCheckInRules(rules, "rt-suite");
    expect(suiteEffective.map((r) => r.id)).toEqual(["suite-towel", "global-water"]);

    const standardEffective = resolveEffectiveCheckInRules(rules, "rt-standard");
    expect(standardEffective.map((r) => r.id)).toEqual([
      "global-towel",
      "global-water",
    ]);
  });

  it("computes quantities accurately for PER_ROOM, PER_ADULT, and PER_GUEST", () => {
    expect(computeRequiredKitQuantity(2, "PER_ROOM", { adults: 3, children: 2 })).toBe(2);
    expect(computeRequiredKitQuantity(1, "PER_ADULT", { adults: 3, children: 2 })).toBe(3);
    expect(computeRequiredKitQuantity(1, "PER_GUEST", { adults: 3, children: 2 })).toBe(5);
    expect(computeRequiredKitQuantity(2, "PER_GUEST", { adults: 0, children: 0 })).toBe(2);
    expect(getAllocationBasisLabel("PER_ROOM")).toBe("Per Room (Fixed)");
    expect(getAllocationBasisLabel("PER_ADULT")).toBe("Per Adult");
    expect(getAllocationBasisLabel("PER_GUEST")).toBe("Per Guest (Adults + Children)");
  });
});

describe("automated check-in kit sync & check-out laundry flow", () => {
  it("deducts available stock, allocates returnables/consumables, and logs shortages without blocking", async () => {
    const mock = createMockSupabase({
      kitRows: [
        {
          id: "rule-towel",
          inventory_item_id: "item-towel",
          room_type_id: null,
          quantity: 1,
          allocation_basis: "PER_GUEST",
          is_active: true,
          item: {
            id: "item-towel",
            name: "Bath Towel",
            tracking_mode: "RETURNABLE",
            unit_of_measure: "PIECES",
            is_active: true,
          },
        },
        {
          id: "rule-water",
          inventory_item_id: "item-water",
          room_type_id: null,
          quantity: 2,
          allocation_basis: "PER_ROOM",
          is_active: true,
          item: {
            id: "item-water",
            name: "Water Bottle",
            tracking_mode: "CONSUMABLE",
            unit_of_measure: "BOTTLES",
            is_active: true,
          },
        },
      ],
      stockRows: [
        {
          id: "stock-towel",
          location_id: "loc-main",
          inventory_item_id: "item-towel",
          quantity: 10,
        },
        {
          id: "stock-water",
          location_id: "loc-main",
          inventory_item_id: "item-water",
          quantity: 1,
        },
      ],
    });

    const result = await applyCheckInInventoryKitsForStay(mock.client, {
      propertyId: "prop-1",
      stayId: "stay-1",
      roomId: "room-101",
      guestId: "guest-1",
      roomTypeId: "rt-deluxe",
      adults: 2,
      children: 1,
      performedBy: "staff-1",
    });

    // 3 guests => 3 towels deducted from 10 -> 7 remaining; 2 water needed -> 1 deducted, 1 short
    expect(result.issuedSummary).toEqual(["3 × Bath Towel", "1 × Water Bottle"]);
    expect(result.shortageWarnings).toEqual([
      "Water Bottle: needed 2, issued 1 (1 short)",
    ]);

    expect(mock.updatedStock).toEqual([
      expect.objectContaining({
        id: "stock-towel",
        payload: expect.objectContaining({ quantity: 7, available_quantity: 7 }),
      }),
      expect.objectContaining({
        id: "stock-water",
        payload: expect.objectContaining({ quantity: 0, available_quantity: 0 }),
      }),
    ]);

    expect(mock.insertedAllocs).toHaveLength(2);
    expect(mock.insertedAllocs[0]).toMatchObject({
      inventory_item_id: "item-towel",
      tracking_mode: "RETURNABLE",
      status: "WITH_GUEST",
      quantity: 3,
    });
    expect(mock.insertedAllocs[1]).toMatchObject({
      inventory_item_id: "item-water",
      tracking_mode: "CONSUMABLE",
      status: "CONSUMED",
      quantity: 1,
    });

    expect(mock.insertedShortages).toHaveLength(1);
    expect(mock.insertedShortages[0]).toMatchObject({
      inventory_item_id: "item-water",
      required_quantity: 2,
      issued_quantity: 1,
      shortage_quantity: 1,
      status: "OPEN",
    });
  });

  it("skips items already allocated to the stay (idempotent check-in protection)", async () => {
    const mock = createMockSupabase({
      kitRows: [
        {
          id: "rule-towel",
          inventory_item_id: "item-towel",
          room_type_id: null,
          quantity: 1,
          allocation_basis: "PER_GUEST",
          is_active: true,
          item: {
            id: "item-towel",
            name: "Bath Towel",
            tracking_mode: "RETURNABLE",
            unit_of_measure: "PIECES",
            is_active: true,
          },
        },
      ],
      existingAllocs: [{ inventory_item_id: "item-towel" }],
      stockRows: [
        {
          id: "stock-towel",
          location_id: "loc-main",
          inventory_item_id: "item-towel",
          quantity: 10,
        },
      ],
    });

    const result = await applyCheckInInventoryKitsForStay(mock.client, {
      propertyId: "prop-1",
      stayId: "stay-1",
      roomId: "room-101",
      guestId: "guest-1",
      roomTypeId: "rt-deluxe",
      adults: 2,
      children: 0,
    });

    expect(result.issuedSummary).toEqual([]);
    expect(result.shortageWarnings).toEqual([]);
    expect(mock.updatedStock).toHaveLength(0);
    expect(mock.insertedAllocs).toHaveLength(0);
  });

  it("moves all WITH_GUEST returnables into IN_LAUNDRY and stamps checked_out_at on checkout", async () => {
    const mock = createMockSupabase({
      withGuestRows: [
        {
          id: "alloc-1",
          inventory_item_id: "item-towel",
          location_id: "loc-main",
          quantity: 3,
          item: { name: "Bath Towel" },
        },
        {
          id: "alloc-2",
          inventory_item_id: "item-sheet",
          location_id: "loc-main",
          quantity: 2,
          item: { name: "Bedsheet" },
        },
      ],
    });

    const res = await moveStayReturnablesToLaundryOnCheckout(mock.client, {
      propertyId: "prop-1",
      stayId: "stay-1",
      performedBy: "staff-1",
    });

    expect(res.movedToLaundryCount).toBe(2);
    expect(res.movedSummary).toEqual(["3 × Bath Towel", "2 × Bedsheet"]);
    expect(mock.updatedAllocs).toHaveLength(1);
    expect(mock.updatedAllocs[0].ids).toEqual(["alloc-1", "alloc-2"]);
    expect(mock.updatedAllocs[0].payload.status).toBe("IN_LAUNDRY");
    expect(typeof mock.updatedAllocs[0].payload.checked_out_at).toBe("string");
    expect(mock.insertedMovements).toHaveLength(2);
    expect(mock.insertedMovements[0]).toMatchObject({
      movement_type: "COLLECTED_TO_LAUNDRY",
      quantity: 3,
      reference_id: "alloc-1",
    });
  });
});
