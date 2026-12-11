import { describe, it, expect } from "vitest";
import {
  getBillScopeMeta,
  isRestaurantFolioCharge,
  splitFolioCharges,
} from "@/lib/billing/split-bill";
import type { FolioCharge } from "@/lib/billing/types";

function makeCharge(overrides: Partial<FolioCharge>): FolioCharge {
  return {
    id: "chg-1",
    property_id: "prop-1",
    folio_id: "folio-1",
    stay_id: "stay-1",
    guest_id: "guest-1",
    charge_type: "ROOM",
    source_type: "STAY",
    description: "Room Tariff",
    quantity: 1,
    unit_price: 4000,
    subtotal: 4000,
    discount_amount: 0,
    tax_amount: 480,
    total_amount: 4480,
    currency: "INR",
    charge_date: "2026-12-10",
    posted_at: "2026-12-10T10:00:00Z",
    ...overrides,
  };
}

describe("Split Hotel Stay vs Restaurant Billing Helpers", () => {
  it("classifies restaurant, room service, and POS order charges under restaurant", () => {
    expect(isRestaurantFolioCharge({ charge_type: "ROOM", source_type: "STAY" })).toBe(false);
    expect(isRestaurantFolioCharge({ charge_type: "SERVICE", source_type: "MANUAL" })).toBe(false);
    expect(isRestaurantFolioCharge({ charge_type: "RESTAURANT", source_type: "MANUAL" })).toBe(true);
    expect(isRestaurantFolioCharge({ charge_type: "ROOM_SERVICE", source_type: "RESTAURANT_ORDER" })).toBe(true);
    expect(isRestaurantFolioCharge({ charge_type: "OTHER", source_type: "RESTAURANT_ORDER" })).toBe(true);
  });

  it("splits stay and restaurant charges accurately while excluding voided items", () => {
    const charges: FolioCharge[] = [
      makeCharge({ id: "1", charge_type: "ROOM", source_type: "STAY", subtotal: 8400, tax_amount: 1008, total_amount: 9408 }),
      makeCharge({ id: "2", charge_type: "ROOM_SERVICE", source_type: "RESTAURANT_ORDER", description: "Paneer Tikka", subtotal: 640, tax_amount: 32, total_amount: 672 }),
      makeCharge({ id: "3", charge_type: "RESTAURANT", source_type: "MANUAL", description: "Breakfast", subtotal: 300, tax_amount: 15, total_amount: 315 }),
      makeCharge({ id: "4", charge_type: "ROOM_SERVICE", source_type: "RESTAURANT_ORDER", description: "Cancelled Dish", subtotal: 200, tax_amount: 10, total_amount: 210, voided_at: "2026-12-10T12:00:00Z" }),
    ];

    const res = splitFolioCharges(charges);

    expect(res.stayCharges).toHaveLength(1);
    expect(res.stayTotals.total).toBe(9408);
    expect(res.stayTotals.tax).toBe(1008);

    expect(res.restaurantCharges).toHaveLength(2);
    expect(res.restaurantTotals.subtotal).toBe(940);
    expect(res.restaurantTotals.tax).toBe(47);
    expect(res.restaurantTotals.total).toBe(987);

    expect(res.combinedTotals.total).toBe(10395);
  });

  it("maps bill scopes to crisp display titles", () => {
    expect(getBillScopeMeta("STAY_ONLY").label).toBe("Hotel Stay Bill");
    expect(getBillScopeMeta("RESTAURANT_ONLY").label).toBe("Restaurant & F&B Bill");
    expect(getBillScopeMeta("COMBINED").label).toBe("Combined Folio Bill");
    expect(getBillScopeMeta(undefined).scope).toBe("COMBINED");
  });
});
