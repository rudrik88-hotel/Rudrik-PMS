// ============================================================
// INVENTORY CHECK-IN KIT RULES & QUANTITY CALCULATION HELPERS
// Pure functions for resolving effective Room Type vs Global
// rules and calculating Per-Room, Per-Adult, or Per-Guest qtys.
// ============================================================

export type InventoryAllocationBasis = "PER_ROOM" | "PER_GUEST" | "PER_ADULT";

export interface CheckInKitRuleInput {
  id: string;
  inventory_item_id: string;
  room_type_id: string | null;
  quantity: number;
  allocation_basis: InventoryAllocationBasis;
  is_active: boolean;
}

/**
 * Resolves the effective kit rules for a specific room type.
 * If both a room-type-specific rule and a global default rule (room_type_id === null)
 * exist for the same inventory_item_id, the room-type-specific rule takes precedence.
 */
export function resolveEffectiveCheckInRules<T extends CheckInKitRuleInput>(
  rules: T[],
  roomTypeId?: string | null
): T[] {
  const byItem = new Map<string, T>();

  // 1. Seed with active global default rules first
  for (const r of rules) {
    if (!r.is_active || Number(r.quantity) <= 0) continue;
    if (r.room_type_id === null) {
      byItem.set(r.inventory_item_id, r);
    }
  }

  // 2. Override with active room-type-specific rules where matching
  if (roomTypeId) {
    for (const r of rules) {
      if (!r.is_active || Number(r.quantity) <= 0) continue;
      if (r.room_type_id === roomTypeId) {
        byItem.set(r.inventory_item_id, r);
      }
    }
  }

  return Array.from(byItem.values());
}

/**
 * Computes required inventory quantity on check-in from a kit rule and guest counts.
 */
export function computeRequiredKitQuantity(
  ruleQuantity: number,
  basis: InventoryAllocationBasis,
  party: { adults?: number | null; children?: number | null }
): number {
  const baseQty = Math.max(0, Number(ruleQuantity) || 0);
  if (baseQty <= 0) return 0;

  const adults = Math.max(1, Number(party.adults) || 1);
  const children = Math.max(0, Number(party.children) || 0);

  let multiplier = 1;
  if (basis === "PER_ADULT") {
    multiplier = adults;
  } else if (basis === "PER_GUEST") {
    multiplier = adults + children;
  }

  return Number((baseQty * multiplier).toFixed(2));
}

export function getAllocationBasisLabel(basis: InventoryAllocationBasis): string {
  switch (basis) {
    case "PER_ADULT":
      return "Per Adult";
    case "PER_GUEST":
      return "Per Guest (Adults + Children)";
    case "PER_ROOM":
    default:
      return "Per Room (Fixed)";
  }
}
