import type { FolioCharge, InvoiceBillScope } from "./types";

export interface SplitChargeBucketTotals {
  count: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
}

export interface SplitFolioChargesResult {
  stayCharges: FolioCharge[];
  restaurantCharges: FolioCharge[];
  allCharges: FolioCharge[];
  stayTotals: SplitChargeBucketTotals;
  restaurantTotals: SplitChargeBucketTotals;
  combinedTotals: SplitChargeBucketTotals;
}

export function isRestaurantFolioCharge(charge: {
  charge_type?: string | null;
  source_type?: string | null;
}): boolean {
  const chargeType = (charge.charge_type || "").toUpperCase();
  const sourceType = (charge.source_type || "").toUpperCase();
  return (
    chargeType === "RESTAURANT" ||
    chargeType === "ROOM_SERVICE" ||
    sourceType === "RESTAURANT_ORDER"
  );
}

function summarizeCharges(list: FolioCharge[]): SplitChargeBucketTotals {
  let subtotal = 0;
  let discount = 0;
  let tax = 0;
  let total = 0;

  for (const item of list) {
    subtotal += Number(item.subtotal ?? Number(item.unit_price || 0) * Number(item.quantity || 1));
    discount += Number(item.discount_amount || 0);
    tax += Number(item.tax_amount || 0);
    total += Number(item.total_amount || 0);
  }

  return {
    count: list.length,
    subtotal: Number(subtotal.toFixed(2)),
    discount: Number(discount.toFixed(2)),
    tax: Number(tax.toFixed(2)),
    total: Number(total.toFixed(2)),
  };
}

export function splitFolioCharges(charges: FolioCharge[]): SplitFolioChargesResult {
  const allCharges = charges.filter((c) => !c.voided_at);
  const restaurantCharges = allCharges.filter((c) => isRestaurantFolioCharge(c));
  const stayCharges = allCharges.filter((c) => !isRestaurantFolioCharge(c));

  return {
    stayCharges,
    restaurantCharges,
    allCharges,
    stayTotals: summarizeCharges(stayCharges),
    restaurantTotals: summarizeCharges(restaurantCharges),
    combinedTotals: summarizeCharges(allCharges),
  };
}

export function getBillScopeMeta(scope?: InvoiceBillScope | string | null): {
  scope: InvoiceBillScope;
  label: string;
  documentTitle: string;
} {
  const normalized = (scope || "COMBINED").toUpperCase();
  if (normalized === "STAY_ONLY") {
    return {
      scope: "STAY_ONLY",
      label: "Hotel Stay Bill",
      documentTitle: "Hotel Room & Stay Tax Invoice",
    };
  }
  if (normalized === "RESTAURANT_ONLY") {
    return {
      scope: "RESTAURANT_ONLY",
      label: "Restaurant & F&B Bill",
      documentTitle: "Restaurant & Dining Tax Bill",
    };
  }
  return {
    scope: "COMBINED",
    label: "Combined Folio Bill",
    documentTitle: "Official Guest Tax Invoice",
  };
}
