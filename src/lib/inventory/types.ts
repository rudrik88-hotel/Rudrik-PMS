export type InventoryTrackingMode = "CONSUMABLE" | "RETURNABLE";
export type InventoryAllocationBasis = "PER_ROOM" | "PER_GUEST" | "PER_ADULT";

export type InventoryAllocationStatus =
  | "CONSUMED"
  | "WITH_GUEST"
  | "IN_LAUNDRY"
  | "RETURNED"
  | "DAMAGED_LOST";

export type InventoryStockHealth = "HEALTHY" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface InventoryCategory {
  id: string;
  property_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

export interface InventoryLocation {
  id: string;
  property_id: string;
  name: string;
  location_type: string;
  description: string | null;
  is_active: boolean;
}

export interface InventoryItemSummary {
  id: string;
  property_id: string;
  category_id: string | null;
  category_name: string;
  sku: string | null;
  name: string;
  description: string | null;
  item_type: string;
  tracking_mode: InventoryTrackingMode;
  unit_of_measure: string;
  reorder_level: number;
  reorder_quantity: number;
  par_level: number;
  unit_cost: number;
  is_active: boolean;
  available_quantity: number;
  with_guests_quantity: number;
  in_laundry_quantity: number;
  total_owned_quantity: number;
  stock_health: InventoryStockHealth;
  primary_location_id: string | null;
  primary_location_name: string | null;
  updated_at: string;
}

export interface InventoryRoomAllocation {
  id: string;
  property_id: string;
  inventory_item_id: string;
  item_name: string;
  item_sku: string | null;
  unit_of_measure: string;
  location_id: string;
  stay_id: string | null;
  room_id: string | null;
  room_number: string | null;
  guest_id: string | null;
  guest_name: string | null;
  guest_request_id: string | null;
  quantity: number;
  tracking_mode: InventoryTrackingMode;
  status: InventoryAllocationStatus;
  notes: string | null;
  issued_at: string;
  checked_out_at: string | null;
  cleaned_at: string | null;
}

export interface InventoryStockMovement {
  id: string;
  property_id: string;
  inventory_item_id: string;
  item_name: string;
  unit_of_measure: string;
  location_id: string;
  location_name: string;
  movement_type: string;
  quantity: number;
  unit_cost: number | null;
  reference_type: string | null;
  reference_id: string | null;
  reason: string | null;
  created_at: string;
}

export interface ActiveStayOption {
  stay_id: string;
  room_id: string;
  room_number: string;
  guest_id: string;
  guest_name: string;
}

export interface RoomTypeOption {
  id: string;
  name: string;
  code: string;
}

export interface InventoryCheckInKitRule {
  id: string;
  property_id: string;
  room_type_id: string | null;
  room_type_name: string;
  inventory_item_id: string;
  item_name: string;
  unit_of_measure: string;
  tracking_mode: InventoryTrackingMode;
  quantity: number;
  allocation_basis: InventoryAllocationBasis;
  is_active: boolean;
  notes: string | null;
}

export interface InventoryCheckInShortage {
  id: string;
  property_id: string;
  stay_id: string | null;
  room_id: string | null;
  room_number: string | null;
  inventory_item_id: string;
  item_name: string;
  unit_of_measure: string;
  required_quantity: number;
  issued_quantity: number;
  shortage_quantity: number;
  status: "OPEN" | "RESOLVED";
  notes: string | null;
  created_at: string;
}

export interface InventoryWorkspaceData {
  categories: InventoryCategory[];
  locations: InventoryLocation[];
  items: InventoryItemSummary[];
  allocations: InventoryRoomAllocation[];
  movements: InventoryStockMovement[];
  activeStays: ActiveStayOption[];
  roomTypes: RoomTypeOption[];
  kitRules: InventoryCheckInKitRule[];
  shortages: InventoryCheckInShortage[];
}
