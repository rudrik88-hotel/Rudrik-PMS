// ============================================================
// UNIFIED ROUTE DATA LOADERS, PREFETCHER & CACHE WARMER
// Shared by both page components and background/hover prefetching.
// ============================================================

import { createClient } from "@/lib/supabase/client";
import { getISTDateParts, makeYmdIST } from "@/lib/utils/ist-date";
import {
  buildCacheKey,
  dedupeInFlight,
  getCachedData,
  isCacheFresh,
  markPropertyWarmed,
  setCachedData,
} from "./pms-data-cache";

// Dashboard
import { getDashboardData } from "@/lib/dashboard/metrics";
import type { DashboardData } from "@/lib/dashboard/types";

// Bookings
import {
  fetchBookings,
  fetchBookingKPIStats,
  fetchMonthReservations,
} from "@/lib/bookings/queries";
import type {
  BookingFilterOptions,
  BookingKPIStats,
  Reservation,
} from "@/lib/bookings/types";

// Front Desk
import {
  fetchFrontDeskKPIs,
  fetchInHouseStays,
  fetchRoomAttentionList,
  fetchTodayArrivals,
  fetchTodayDepartures,
} from "@/lib/front-desk/queries";
import type {
  ArrivalRecord,
  DepartureRecord,
  FrontDeskKPIStats,
  InHouseRecord,
  RoomAttentionRecord,
} from "@/lib/front-desk/types";

// Rooms
import {
  fetchFloors,
  fetchRooms,
  fetchRoomStats,
  fetchRoomTypes,
} from "@/lib/rooms/queries";
import type {
  Floor,
  Room,
  RoomFilterOptions,
  RoomStats,
  RoomType,
} from "@/lib/rooms/types";
import {
  fetchRoomPricingWorkspace,
  getLocalTodayDateStr,
  type RoomRateOverride,
} from "@/lib/rooms/pricing";

// Guests
import { fetchGuestKPIs, fetchGuests } from "@/lib/guests/queries";
import type {
  GuestCRM,
  GuestFilterOptions,
  GuestKPIStats,
} from "@/lib/guests/types";

// Housekeeping
import {
  getHousekeepingKPIs,
  getHousekeepingTasks,
  getPropertyStaff as getHousekeepingStaff,
} from "@/lib/housekeeping/queries";
import type {
  HousekeepingKPIs,
  HousekeepingTask,
  StaffOption as HousekeepingStaffOption,
} from "@/lib/housekeeping/types";

// Maintenance
import {
  getMaintenanceKPIs,
  getMaintenanceWorkOrders,
  getPropertyStaff as getMaintenanceStaff,
  type RoomOption as MaintenanceRoomOption,
  type StaffOption as MaintenanceStaffOption,
} from "@/lib/maintenance/queries";
import type {
  MaintenanceKPIs,
  MaintenanceWorkOrder,
} from "@/lib/maintenance/types";

// Guest Services & QR Portal
import { getStaffGuestServiceRequests } from "@/lib/guest-services/queries";
import type { StaffGuestServiceRequest } from "@/lib/guest-services/types";
import { getGuestQrCodes, getGuestSessions } from "@/lib/guest-portal/queries";
import type { GuestQrCode, GuestSession } from "@/lib/guest-portal/types";

// Inventory
import { getInventoryWorkspaceDataAction } from "@/lib/inventory/actions";
import type { InventoryWorkspaceData } from "@/lib/inventory/types";

// Staff
import { getMonthlyAttendanceRecords, getStaffDepartments, getStaffMembers } from "@/lib/staff/queries";
import type { StaffAttendanceRecord, StaffDepartment, StaffMember } from "@/lib/staff/types";

// Billing
import {
  computeUnifiedBillingKPIs,
  getActiveCheckedInRooms,
  getBillingKPIs,
  getPropertyFolios,
  getPropertyInvoices,
  getPropertyPayments,
  getUnifiedBills,
} from "@/lib/billing/queries";
import type {
  ActiveCheckedInRoomSummary,
  FolioPayment,
  GuestFolio,
  Invoice,
  UnifiedBill,
  UnifiedBillingKPIs,
} from "@/lib/billing/types";

// Expenses
import { fetchExpenseWorkspaceBundleAction } from "@/lib/expenses/actions";
import type {
  ExpenseAnalyticsData,
  ExpenseCategory,
  ExpenseFilterParams,
  ExpensePaginationResult,
} from "@/lib/expenses/types";

// POS / Restaurant / KDS
import {
  getMenuCategories,
  getMenuItems,
  getRestaurantAreas,
  getRestaurantOrders,
  getRestaurants,
  getRestaurantTables,
} from "@/lib/restaurant/queries";
import type {
  MenuCategory,
  MenuItem,
  OrderFilterParams,
  Restaurant,
  RestaurantArea,
  RestaurantOrder,
  RestaurantTable,
} from "@/lib/restaurant/types";
import {
  getActiveKitchenTickets,
  getKdsKpis,
  getKitchenStations,
} from "@/lib/kds/queries";
import type {
  KdsKpiSummary,
  KitchenStation,
  KitchenTicket,
} from "@/lib/kds/types";

// Reports
import { fetchDashboardReportAction } from "@/lib/reports/actions";
import type {
  ComparisonPreset,
  DashboardReportData,
  DateRangePreset,
} from "@/lib/reports/types";

// ────────────────────────────────────────────────────────────
// SNAPSHOT INTERFACES
// ────────────────────────────────────────────────────────────

export interface BookingsListSnapshot {
  reservations: Reservation[];
  total: number;
  stats: BookingKPIStats;
}

export interface FrontDeskSnapshot {
  stats: FrontDeskKPIStats;
  arrivals: ArrivalRecord[];
  departures: DepartureRecord[];
  inHouse: InHouseRecord[];
  attention: RoomAttentionRecord[];
}

export interface RoomsSnapshot {
  rooms: Room[];
  totalCount: number;
  stats: RoomStats;
  floors: Floor[];
  roomTypes: RoomType[];
}

export interface RoomPricingSnapshot {
  monthYm: string;
  roomTypes: RoomType[];
  rooms: Room[];
  overrides: RoomRateOverride[];
  upcomingOverrides: RoomRateOverride[];
}

export interface GuestsSnapshot {
  kpi: GuestKPIStats;
  guests: GuestCRM[];
  total: number;
}

export interface HousekeepingFloorOption {
  id: string;
  floorNumber: number;
  name: string;
}

export interface HousekeepingRoomOption {
  id: string;
  roomNumber: string;
  roomTypeName: string;
  status: string;
  housekeepingStatus: string;
}

export interface HousekeepingSnapshot {
  stats: HousekeepingKPIs;
  tasks: HousekeepingTask[];
  staffList: HousekeepingStaffOption[];
  guestRequests: StaffGuestServiceRequest[];
  floors: HousekeepingFloorOption[];
  rooms: HousekeepingRoomOption[];
}

export interface MaintenanceSnapshot {
  stats: MaintenanceKPIs;
  workOrders: MaintenanceWorkOrder[];
  staff: MaintenanceStaffOption[];
  rooms: MaintenanceRoomOption[];
  guestRequests: StaffGuestServiceRequest[];
}

export interface GuestRequestsSnapshot {
  requests: StaffGuestServiceRequest[];
  staff: Array<{
    id: string;
    full_name: string;
    email: string;
    department_code?: string;
    department_name?: string;
    designation?: string;
  }>;
}

export interface QrServicesSnapshot {
  qrCodes: GuestQrCode[];
  sessions: GuestSession[];
  rooms: Array<{ id: string; room_number: string; room_type_name?: string }>;
}

export interface StaffSnapshot {
  staff: StaffMember[];
  departments: StaffDepartment[];
}

export interface AttendanceSnapshot {
  staff: StaffMember[];
  departments: StaffDepartment[];
  records: StaffAttendanceRecord[];
}

export interface BillingSnapshot {
  bills: UnifiedBill[];
  kpis: UnifiedBillingKPIs;
  folios: GuestFolio[];
  invoices: Invoice[];
  payments: FolioPayment[];
}

export interface ExpensesSnapshot {
  ledger: ExpensePaginationResult;
  analytics: ExpenseAnalyticsData;
  formOptions: {
    categories: ExpenseCategory[];
    suppliers: Array<{ id: string; name: string; supplier_code: string | null }>;
    departments: Array<{ id: string; name: string; department_code: string | null }>;
  };
}

export interface PosSnapshot {
  restaurant: Restaurant | null;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  tables: RestaurantTable[];
  checkedInRooms: ActiveCheckedInRoomSummary[];
}

export interface KitchenSnapshot {
  restaurants: Restaurant[];
  selectedRestaurant: Restaurant | null;
  stations: KitchenStation[];
  tickets: KitchenTicket[];
  kpis: KdsKpiSummary;
}

export interface RestaurantTablesSnapshot {
  restaurants: Restaurant[];
  selectedRestaurant: Restaurant | null;
  areas: RestaurantArea[];
  tables: RestaurantTable[];
}

export interface RestaurantOrdersSnapshot {
  restaurants: Restaurant[];
  orders: RestaurantOrder[];
  totalCount: number;
}

export interface MenuCatalogSnapshot {
  restaurants: Restaurant[];
  selectedRestaurant: Restaurant | null;
  categories: MenuCategory[];
  menuItems: MenuItem[];
}

// ────────────────────────────────────────────────────────────
// DEFAULT FILTER KEYS & DATE HELPERS
// ────────────────────────────────────────────────────────────

export const DEFAULT_BOOKING_FILTERS: BookingFilterOptions = {
  search: "",
  status: "ALL",
  bookingSource: "ALL",
  datePreset: "ALL",
  page: 1,
  pageSize: 10,
};

export const DEFAULT_ROOM_FILTERS: RoomFilterOptions = {
  status: "ALL",
  housekeepingStatus: "ALL",
  floorId: "ALL",
  roomTypeId: "ALL",
  isActive: "ALL",
  search: "",
  page: 1,
  pageSize: 24,
};

export const DEFAULT_GUEST_FILTERS: GuestFilterOptions = {
  page: 1,
  pageSize: 10,
  status: "ALL",
  search: "",
};

export const DEFAULT_EXPENSE_FILTERS: ExpenseFilterParams = {
  preset: "THIS_MONTH",
  page: 1,
  pageSize: 20,
  sortBy: "expense_date",
  sortOrder: "desc",
};

export function getMonthWindowKey(date: Date): { start: string; end: string; subKey: string } {
  const { year: y, month } = getISTDateParts(date);
  const start = makeYmdIST(y, month - 1, 20);
  const end = makeYmdIST(y, month + 2, 10);
  return { start, end, subKey: `${y}-${String(month).padStart(2, "0")}` };
}

export function bookingsFilterSubKey(f: BookingFilterOptions): string {
  return `${f.status || "ALL"}:${f.bookingSource || "ALL"}:${f.datePreset || "ALL"}:${f.page || 1}:${f.pageSize || 10}:${f.search || ""}`;
}

export function roomsFilterSubKey(f: RoomFilterOptions): string {
  return `${f.status || "ALL"}:${f.housekeepingStatus || "ALL"}:${f.floorId || "ALL"}:${f.roomTypeId || "ALL"}:${String(f.isActive ?? "ALL")}:${f.page || 1}:${f.pageSize || 24}:${f.search || ""}`;
}

export function guestsFilterSubKey(f: GuestFilterOptions): string {
  return `${f.status || "ALL"}:${f.page || 1}:${f.pageSize || 10}:${f.search || ""}`;
}

export function expensesFilterSubKey(f: ExpenseFilterParams): string {
  return `${f.preset || "THIS_MONTH"}:${f.startDate || ""}:${f.endDate || ""}:${f.categoryId || ""}:${f.paymentMethod || ""}:${f.status || ""}:${f.page || 1}:${f.pageSize || 20}:${f.searchQuery || ""}`;
}

export function ordersFilterSubKey(f: OrderFilterParams): string {
  return `${f.restaurantId || "ALL"}:${f.status || "ALL"}:${f.orderType || "ALL"}:${f.date || ""}:${f.search || ""}:${f.limit || 100}`;
}

export function reportsSubKey(
  preset: DateRangePreset,
  comparison: ComparisonPreset,
  startDate = "",
  endDate = ""
): string {
  return `${preset}:${comparison}:${startDate}:${endDate}`;
}

// ────────────────────────────────────────────────────────────
// GENERIC DEDUPED SWR LOADER HELPER
// ────────────────────────────────────────────────────────────

async function loadWithCache<T>(
  namespace: string,
  propertyId: string,
  subKey: string,
  fetcher: () => Promise<T>,
  options?: { force?: boolean; staleTimeMs?: number }
): Promise<T> {
  const staleTimeMs = options?.staleTimeMs ?? 45_000;
  if (!options?.force && isCacheFresh(namespace, propertyId, subKey, staleTimeMs)) {
    const cached = getCachedData<T>(namespace, propertyId, subKey);
    if (cached !== undefined) return cached;
  }

  const key = buildCacheKey(namespace, propertyId, subKey);
  return dedupeInFlight(key, async () => {
    const result = await fetcher();
    return setCachedData(namespace, propertyId, result, subKey);
  });
}

// ────────────────────────────────────────────────────────────
// ROUTE / MODULE DATA LOADERS
// ────────────────────────────────────────────────────────────

export function loadDashboardSnapshot(propertyId: string, force = false): Promise<DashboardData> {
  return loadWithCache(
    "dashboard",
    propertyId,
    "default",
    async () => {
      const res = await getDashboardData(propertyId);
      if (!res.success || !res.data) {
        throw new Error(res.error || "Failed to load dashboard overview");
      }
      return res.data;
    },
    { force, staleTimeMs: 30_000 }
  );
}

export function loadBookingsSnapshot(
  propertyId: string,
  filters: BookingFilterOptions = DEFAULT_BOOKING_FILTERS,
  force = false
): Promise<BookingsListSnapshot> {
  return loadWithCache(
    "bookings-list",
    propertyId,
    bookingsFilterSubKey(filters),
    async () => {
      const supabase = createClient();
      const [resData, statsData] = await Promise.all([
        fetchBookings(supabase, propertyId, filters),
        fetchBookingKPIStats(supabase, propertyId),
      ]);
      return {
        reservations: resData.reservations,
        total: resData.total,
        stats: statsData,
      };
    },
    { force, staleTimeMs: 30_000 }
  );
}

export function loadBookingsMonthSnapshot(
  propertyId: string,
  date: Date = new Date(),
  force = false
): Promise<Reservation[]> {
  const { start, end, subKey } = getMonthWindowKey(date);
  return loadWithCache(
    "bookings-month",
    propertyId,
    subKey,
    async () => {
      const supabase = createClient();
      return fetchMonthReservations(supabase, propertyId, start, end);
    },
    { force, staleTimeMs: 45_000 }
  );
}

export function loadFrontDeskSnapshot(
  propertyId: string,
  force = false
): Promise<FrontDeskSnapshot> {
  return loadWithCache(
    "front-desk",
    propertyId,
    "default",
    async () => {
      const supabase = createClient();
      const [stats, arrivals, departures, inHouse, attention] = await Promise.all([
        fetchFrontDeskKPIs(supabase, propertyId),
        fetchTodayArrivals(supabase, propertyId),
        fetchTodayDepartures(supabase, propertyId),
        fetchInHouseStays(supabase, propertyId),
        fetchRoomAttentionList(supabase, propertyId),
      ]);
      return { stats, arrivals, departures, inHouse, attention };
    },
    { force, staleTimeMs: 25_000 }
  );
}

export function loadRoomsSnapshot(
  propertyId: string,
  filters: RoomFilterOptions = DEFAULT_ROOM_FILTERS,
  force = false
): Promise<RoomsSnapshot> {
  return loadWithCache(
    "rooms",
    propertyId,
    roomsFilterSubKey(filters),
    async () => {
      const supabase = createClient();
      const [roomsResult, stats, floors, roomTypes] = await Promise.all([
        fetchRooms(supabase, propertyId, filters),
        fetchRoomStats(supabase, propertyId),
        fetchFloors(supabase, propertyId),
        fetchRoomTypes(supabase, propertyId),
      ]);
      return {
        rooms: roomsResult.rooms,
        totalCount: roomsResult.totalCount,
        stats,
        floors,
        roomTypes,
      };
    },
    { force, staleTimeMs: 45_000 }
  );
}

function getMonthBoundsIso(monthYm: string): { fromDate: string; toDate: string } {
  const [yStr, mStr] = monthYm.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    fromDate: `${yStr}-${mStr}-01`,
    toDate: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function loadRoomTypesSnapshot(
  propertyId: string,
  force = false
): Promise<RoomType[]> {
  return loadWithCache(
    "room-types",
    propertyId,
    "default",
    async () => {
      const supabase = createClient();
      return fetchRoomTypes(supabase, propertyId);
    },
    { force, staleTimeMs: 45_000 }
  );
}

export function loadRoomPricingSnapshot(
  propertyId: string,
  monthYm: string = getLocalTodayDateStr().slice(0, 7),
  force = false
): Promise<RoomPricingSnapshot> {
  return loadWithCache(
    "room-pricing",
    propertyId,
    monthYm,
    async () => {
      const supabase = createClient();
      const { fromDate, toDate } = getMonthBoundsIso(monthYm);
      const data = await fetchRoomPricingWorkspace(supabase, propertyId, fromDate, toDate);
      return { monthYm, ...data };
    },
    { force, staleTimeMs: 45_000 }
  );
}

export function loadGuestsSnapshot(
  propertyId: string,
  filters: GuestFilterOptions = DEFAULT_GUEST_FILTERS,
  force = false
): Promise<GuestsSnapshot> {
  return loadWithCache(
    "guests",
    propertyId,
    guestsFilterSubKey(filters),
    async () => {
      const supabase = createClient();
      const [kpi, guestData] = await Promise.all([
        fetchGuestKPIs(supabase, propertyId),
        fetchGuests(supabase, propertyId, filters),
      ]);
      return {
        kpi,
        guests: guestData.guests,
        total: guestData.total,
      };
    },
    { force, staleTimeMs: 45_000 }
  );
}

export function loadHousekeepingSnapshot(
  propertyId: string,
  force = false
): Promise<HousekeepingSnapshot> {
  return loadWithCache(
    "housekeeping",
    propertyId,
    "default",
    async () => {
      const supabase = createClient();
      const [stats, taskRes, staffList, allGuestReqs, floorsRes, roomsRes] = await Promise.all([
        getHousekeepingKPIs(supabase, propertyId),
        getHousekeepingTasks(supabase, propertyId, { pageSize: 100 }),
        getHousekeepingStaff(supabase, propertyId),
        getStaffGuestServiceRequests(propertyId),
        supabase
          .from("floors")
          .select("id, floor_number, name")
          .eq("property_id", propertyId)
          .order("floor_number", { ascending: true }),
        supabase
          .from("rooms")
          .select(`
            id,
            room_number,
            status,
            housekeeping_status,
            room_types:room_type_id ( name )
          `)
          .eq("property_id", propertyId)
          .eq("is_active", true)
          .order("room_number", { ascending: true }),
      ]);

      const guestRequests = (allGuestReqs || []).filter(
        (r) => r.category === "HOUSEKEEPING" || r.category === "LAUNDRY"
      );
      const floors: HousekeepingFloorOption[] = (floorsRes.data || []).map((f) => ({
        id: f.id,
        floorNumber: f.floor_number,
        name: f.name || `Floor ${f.floor_number}`,
      }));
      const rooms: HousekeepingRoomOption[] = (roomsRes.data || []).map((r) => {
        const rt = r.room_types as unknown as { name?: string } | null;
        return {
          id: r.id,
          roomNumber: r.room_number,
          roomTypeName: rt?.name || "Room",
          status: r.status,
          housekeepingStatus: r.housekeeping_status,
        };
      });

      return {
        stats,
        tasks: taskRes.tasks,
        staffList,
        guestRequests,
        floors,
        rooms,
      };
    },
    { force, staleTimeMs: 30_000 }
  );
}

export function loadMaintenanceSnapshot(
  propertyId: string,
  force = false
): Promise<MaintenanceSnapshot> {
  return loadWithCache(
    "maintenance",
    propertyId,
    "default",
    async () => {
      const supabase = createClient();
      const [stats, workOrders, staff, roomsRes, guestRequests] = await Promise.all([
        getMaintenanceKPIs(supabase, propertyId),
        getMaintenanceWorkOrders(supabase, propertyId),
        getMaintenanceStaff(supabase, propertyId),
        supabase
          .from("rooms")
          .select("id, room_number, room_types(name)")
          .eq("property_id", propertyId)
          .eq("is_active", true)
          .order("room_number", { ascending: true }),
        getStaffGuestServiceRequests(propertyId, { category: "MAINTENANCE" }),
      ]);

      const rooms: MaintenanceRoomOption[] = (
        (roomsRes.data || []) as unknown as Array<{
          id: string;
          room_number: string;
          room_types: { name: string } | null;
        }>
      ).map((r) => ({
        id: r.id,
        room_number: r.room_number,
        room_type: r.room_types,
      }));

      return {
        stats,
        workOrders,
        staff,
        rooms,
        guestRequests: guestRequests || [],
      };
    },
    { force, staleTimeMs: 30_000 }
  );
}

export function loadGuestRequestsSnapshot(
  propertyId: string,
  force = false
): Promise<GuestRequestsSnapshot> {
  return loadWithCache(
    "guest-requests",
    propertyId,
    "default",
    async () => {
      const supabase = createClient();
      const [requests, staffData] = await Promise.all([
        getStaffGuestServiceRequests(propertyId),
        getMaintenanceStaff(supabase, propertyId),
      ]);
      return {
        requests,
        staff: staffData.map((s) => ({
          id: s.id,
          full_name: s.fullName,
          email: s.email,
          department_code: s.departmentCode,
          department_name: s.departmentName,
          designation: s.designation,
        })),
      };
    },
    { force, staleTimeMs: 25_000 }
  );
}

export function loadQrServicesSnapshot(
  propertyId: string,
  force = false
): Promise<QrServicesSnapshot> {
  return loadWithCache(
    "qr-services",
    propertyId,
    "default",
    async () => {
      const supabase = createClient();
      const [qrCodes, sessions, roomsRes] = await Promise.all([
        getGuestQrCodes(propertyId),
        getGuestSessions(propertyId),
        supabase
          .from("rooms")
          .select("id, room_number, room_type:room_type_id(name)")
          .eq("property_id", propertyId)
          .eq("is_active", true)
          .order("room_number", { ascending: true }),
      ]);

      const rooms = (
        (roomsRes.data || []) as unknown as Array<{
          id: string;
          room_number: string;
          room_type?: { name: string } | null;
        }>
      ).map((r) => ({
        id: r.id,
        room_number: r.room_number,
        room_type_name: r.room_type?.name,
      }));

      return { qrCodes, sessions, rooms };
    },
    { force, staleTimeMs: 45_000 }
  );
}

export function loadInventorySnapshot(
  propertyId: string,
  force = false
): Promise<InventoryWorkspaceData> {
  return loadWithCache(
    "inventory",
    propertyId,
    "default",
    async () => {
      const res = await getInventoryWorkspaceDataAction(propertyId);
      if (!res.success || !res.data) {
        throw new Error(res.error || "Failed to load inventory workspace");
      }
      return res.data;
    },
    { force, staleTimeMs: 45_000 }
  );
}

export function loadStaffSnapshot(
  propertyId: string,
  force = false
): Promise<StaffSnapshot> {
  return loadWithCache(
    "staff",
    propertyId,
    "default",
    async () => {
      const [staff, departments] = await Promise.all([
        getStaffMembers(propertyId),
        getStaffDepartments(propertyId),
      ]);
      return { staff, departments };
    },
    { force, staleTimeMs: 60_000 }
  );
}

export function loadAttendanceSnapshot(
  propertyId: string,
  force = false
): Promise<AttendanceSnapshot> {
  return loadWithCache(
    "attendance",
    propertyId,
    "default",
    async () => {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const mm = String(month + 1).padStart(2, "0");
      const startDate = `${year}-${mm}-01`;
      const endDate = `${year}-${mm}-${String(daysInMonth).padStart(2, "0")}`;

      const [staff, departments, records] = await Promise.all([
        getStaffMembers(propertyId),
        getStaffDepartments(propertyId),
        getMonthlyAttendanceRecords(propertyId, startDate, endDate),
      ]);
      return { staff, departments, records };
    },
    { force, staleTimeMs: 30_000 }
  );
}

export function loadBillingSnapshot(
  propertyId: string,
  force = false
): Promise<BillingSnapshot> {
  return loadWithCache(
    "billing",
    propertyId,
    "default",
    async () => {
      const [bills, folios, invoices, payments, baseKpis] = await Promise.all([
        getUnifiedBills(propertyId),
        getPropertyFolios(propertyId),
        getPropertyInvoices(propertyId),
        getPropertyPayments(propertyId),
        getBillingKPIs(propertyId),
      ]);

      // Also prime folios ALL cache so /billing/folios renders instantaneously
      setCachedData("billing-folios", propertyId, folios, "ALL");

      return {
        bills,
        kpis: computeUnifiedBillingKPIs(baseKpis, bills),
        folios,
        invoices,
        payments,
      };
    },
    { force, staleTimeMs: 30_000 }
  );
}

export function loadFoliosSnapshot(
  propertyId: string,
  statusFilter: string = "ALL",
  force = false
): Promise<GuestFolio[]> {
  return loadWithCache(
    "billing-folios",
    propertyId,
    statusFilter,
    () => getPropertyFolios(propertyId, { status: statusFilter }),
    { force, staleTimeMs: 30_000 }
  );
}

export function loadExpensesSnapshot(
  propertyId: string,
  filters: ExpenseFilterParams = DEFAULT_EXPENSE_FILTERS,
  force = false
): Promise<ExpensesSnapshot> {
  return loadWithCache(
    "expenses",
    propertyId,
    expensesFilterSubKey(filters),
    async () => {
      const res = await fetchExpenseWorkspaceBundleAction(propertyId, filters);
      if (!res.success || !res.data) {
        throw new Error(res.error || "Failed to load expenses workspace");
      }
      return res.data;
    },
    { force, staleTimeMs: 45_000 }
  );
}

export function loadPosSnapshot(
  propertyId: string,
  force = false
): Promise<PosSnapshot> {
  return loadWithCache(
    "pos",
    propertyId,
    "default",
    async () => {
      const [rests, checkedInRooms] = await Promise.all([
        getRestaurants(propertyId, false),
        getActiveCheckedInRooms(propertyId),
      ]);
      if (!rests.length) {
        return { restaurant: null, categories: [], menuItems: [], tables: [], checkedInRooms };
      }
      const restaurant = rests[0];
      const [categories, menuItems, tables] = await Promise.all([
        getMenuCategories(restaurant.id, false),
        getMenuItems(restaurant.id, false),
        getRestaurantTables(restaurant.id, false),
      ]);
      return { restaurant, categories, menuItems, tables, checkedInRooms };
    },
    { force, staleTimeMs: 45_000 }
  );
}

export function loadKitchenSnapshot(
  propertyId: string,
  force = false
): Promise<KitchenSnapshot> {
  return loadWithCache(
    "kitchen",
    propertyId,
    "default",
    async () => {
      const restaurants = await getRestaurants(propertyId, true);
      if (!restaurants.length) {
        return {
          restaurants: [],
          selectedRestaurant: null,
          stations: [],
          tickets: [],
          kpis: {
            queuedTickets: 0,
            inProgressTickets: 0,
            readyTickets: 0,
            completedTodayTickets: 0,
            delayedTickets: 0,
            unroutedItemsCount: 0,
            remakeCount: 0,
            avgPrepMinutes: 0,
          },
        };
      }
      const selectedRestaurant = restaurants[0];
      const [stations, tickets, kpis] = await Promise.all([
        getKitchenStations(selectedRestaurant.id, false),
        getActiveKitchenTickets(propertyId, selectedRestaurant.id),
        getKdsKpis(propertyId, selectedRestaurant.id),
      ]);
      return { restaurants, selectedRestaurant, stations, tickets, kpis };
    },
    { force, staleTimeMs: 20_000 }
  );
}

export function loadRestaurantTablesSnapshot(
  propertyId: string,
  force = false
): Promise<RestaurantTablesSnapshot> {
  return loadWithCache(
    "restaurant-tables",
    propertyId,
    "default",
    async () => {
      const restaurants = await getRestaurants(propertyId, true);
      if (!restaurants.length) {
        return { restaurants: [], selectedRestaurant: null, areas: [], tables: [] };
      }
      const selectedRestaurant = restaurants[0];
      const [areas, tables] = await Promise.all([
        getRestaurantAreas(selectedRestaurant.id, true),
        getRestaurantTables(selectedRestaurant.id, true),
      ]);
      return { restaurants, selectedRestaurant, areas, tables };
    },
    { force, staleTimeMs: 45_000 }
  );
}

export function loadRestaurantOrdersSnapshot(
  propertyId: string,
  filters: OrderFilterParams = { limit: 100 },
  force = false
): Promise<RestaurantOrdersSnapshot> {
  return loadWithCache(
    "restaurant-orders",
    propertyId,
    ordersFilterSubKey(filters),
    async () => {
      const [restaurants, ordersRes] = await Promise.all([
        getRestaurants(propertyId, true),
        getRestaurantOrders(propertyId, filters),
      ]);
      return {
        restaurants,
        orders: ordersRes.orders,
        totalCount: ordersRes.count,
      };
    },
    { force, staleTimeMs: 25_000 }
  );
}

export function loadMenuCatalogSnapshot(
  propertyId: string,
  force = false,
  restaurantId?: string
): Promise<MenuCatalogSnapshot> {
  return loadWithCache(
    "menu-catalog",
    propertyId,
    restaurantId || "default",
    async () => {
      const restaurants = await getRestaurants(propertyId, false);
      if (!restaurants.length) {
        return { restaurants: [], selectedRestaurant: null, categories: [], menuItems: [] };
      }
      const selectedRestaurant =
        (restaurantId ? restaurants.find((r) => r.id === restaurantId) : undefined) ||
        restaurants[0];
      const [categories, menuItems] = await Promise.all([
        getMenuCategories(selectedRestaurant.id, true),
        getMenuItems(selectedRestaurant.id, true),
      ]);
      return { restaurants, selectedRestaurant, categories, menuItems };
    },
    { force, staleTimeMs: 60_000 }
  );
}

export function loadReportsSnapshot(
  propertyId: string,
  preset: DateRangePreset = "LAST_30_DAYS",
  comparison: ComparisonPreset = "PREVIOUS_PERIOD",
  startDate: string = "",
  endDate: string = "",
  force = false
): Promise<DashboardReportData | null> {
  return loadWithCache(
    "reports-dashboard",
    propertyId,
    reportsSubKey(preset, comparison, startDate, endDate),
    async () => {
      const res = await fetchDashboardReportAction(propertyId, {
        preset,
        comparison,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (res.error) throw new Error(res.error);
      return res.data ?? null;
    },
    { force, staleTimeMs: 60_000 }
  );
}

// ────────────────────────────────────────────────────────────
// ROUTE PREFETCH DISPATCHER + STAGGERED BACKGROUND WARMER
// ────────────────────────────────────────────────────────────

export async function prefetchRouteData(
  href: string,
  propertyId: string | undefined | null
): Promise<void> {
  if (!propertyId) return;
  const path = href.split("?")[0];

  try {
    if (path === "/dashboard") {
      await loadDashboardSnapshot(propertyId);
    } else if (path === "/bookings") {
      await Promise.all([
        loadBookingsSnapshot(propertyId, DEFAULT_BOOKING_FILTERS),
        loadBookingsMonthSnapshot(propertyId, new Date()),
      ]);
    } else if (path === "/front-desk") {
      await loadFrontDeskSnapshot(propertyId);
    } else if (path === "/rooms") {
      await loadRoomsSnapshot(propertyId, DEFAULT_ROOM_FILTERS);
    } else if (path === "/rooms/pricing") {
      await loadRoomPricingSnapshot(propertyId);
    } else if (path === "/rooms/types") {
      await loadRoomTypesSnapshot(propertyId);
    } else if (path === "/bookings/calendar" || path === "/rooms/calendar") {
      await Promise.all([
        loadRoomsSnapshot(propertyId, DEFAULT_ROOM_FILTERS),
        loadBookingsMonthSnapshot(propertyId, new Date()),
      ]);
    } else if (path === "/guests") {
      await loadGuestsSnapshot(propertyId, DEFAULT_GUEST_FILTERS);
    } else if (path === "/housekeeping") {
      await loadHousekeepingSnapshot(propertyId);
    } else if (path === "/maintenance") {
      await loadMaintenanceSnapshot(propertyId);
    } else if (path === "/inventory") {
      await loadInventorySnapshot(propertyId);
    } else if (path === "/guest-requests") {
      await loadGuestRequestsSnapshot(propertyId);
    } else if (path === "/qr-services") {
      await loadQrServicesSnapshot(propertyId);
    } else if (path === "/staff") {
      await loadStaffSnapshot(propertyId);
    } else if (path === "/staff/attendance") {
      await loadAttendanceSnapshot(propertyId);
    } else if (path === "/billing") {
      await loadBillingSnapshot(propertyId);
    } else if (path === "/billing/folios") {
      await loadFoliosSnapshot(propertyId, "ALL");
    } else if (path === "/expenses") {
      await loadExpensesSnapshot(propertyId, DEFAULT_EXPENSE_FILTERS);
    } else if (path === "/pos") {
      await loadPosSnapshot(propertyId);
    } else if (path === "/kitchen" || path === "/restaurant/kds") {
      await loadKitchenSnapshot(propertyId);
    } else if (path === "/restaurant/tables") {
      await loadRestaurantTablesSnapshot(propertyId);
    } else if (path === "/restaurant/orders") {
      await loadRestaurantOrdersSnapshot(propertyId, { limit: 100 });
    } else if (path === "/pos-configuration" || path === "/menu-configuration") {
      await loadMenuCatalogSnapshot(propertyId);
    } else if (path === "/reports") {
      await loadReportsSnapshot(propertyId);
    }
  } catch {
    // Background prefetch failures are silent; foreground page load shows errors if needed
  }
}

const WARMUP_WAVES: Array<Array<{ href: string; permission?: string }>> = [
  [
    { href: "/bookings", permission: "bookings.view" },
    { href: "/front-desk", permission: "front_desk.view" },
    { href: "/rooms", permission: "rooms.view" },
  ],
  [
    { href: "/rooms/pricing", permission: "rooms.view" },
    { href: "/rooms/types", permission: "rooms.view" },
    { href: "/guests", permission: "guests.view" },
  ],
  [
    { href: "/guest-requests", permission: "guest_requests.view" },
    { href: "/inventory", permission: "inventory.view" },
    { href: "/billing", permission: "billing.view" },
  ],
  [
    { href: "/pos", permission: "pos.view" },
    { href: "/kitchen", permission: "kitchen.view" },
    { href: "/bookings/calendar", permission: "bookings.view" },
  ],
  [
    { href: "/staff", permission: "staff.view" },
    { href: "/staff/attendance", permission: "attendance.view" },
    { href: "/expenses", permission: "expenses.view" },
  ],
  [
    { href: "/qr-services", permission: "qr_services.view" },
    { href: "/reports", permission: "reports.view" },
    { href: "/restaurant/orders", permission: "pos.view" },
  ],
  [
    { href: "/restaurant/tables", permission: "pos.view" },
    { href: "/pos-configuration", permission: "pos.config" },
  ],
];

/**
 * Quietly warms all accessible PMS module caches in polite background waves
 * once the active property is resolved, so switching pages shows table data
 * immediately with zero waiting spinner.
 */
export function schedulePropertyWarmup(options: {
  propertyId: string;
  currentPath?: string | null;
  roleCode?: string | null;
  hasPermission?: (perm: string) => boolean;
  prefetchRouter?: (href: string) => void;
}): () => void {
  const { propertyId, currentPath, roleCode, hasPermission, prefetchRouter } = options;
  if (!propertyId || !markPropertyWarmed(propertyId)) {
    return () => {};
  }

  let cancelled = false;
  const timers: Array<ReturnType<typeof setTimeout>> = [];

  const canAccess = (perm?: string) => {
    if (!perm) return true;
    if (roleCode === "SUPER_ADMIN" || roleCode === "HOTEL_OWNER") return true;
    return hasPermission ? hasPermission(perm) : true;
  };

  const runWaves = async () => {
    for (const wave of WARMUP_WAVES) {
      if (cancelled) return;
      const targets = wave.filter(
        (item) => item.href !== currentPath && canAccess(item.permission)
      );
      if (targets.length > 0) {
        if (prefetchRouter) {
          targets.forEach((item) => prefetchRouter(item.href));
        }
        await Promise.allSettled(
          targets.map((item) => prefetchRouteData(item.href, propertyId))
        );
      }
      if (cancelled) return;
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, 50);
        timers.push(t);
      });
    }
  };

  // Delay slightly so the active page's own data finishes painting first
  const kickoff = setTimeout(() => {
    if (!cancelled) {
      void runWaves();
    }
  }, 150);
  timers.push(kickoff);

  return () => {
    cancelled = true;
    timers.forEach((t) => clearTimeout(t));
  };
}
