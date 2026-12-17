"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import {
  Reservation,
  ReservationRoom,
  BookingKPIStats,
  BookingFilterOptions,
} from "@/lib/bookings/types";
import { getCachedData, invalidateCache } from "@/lib/cache/pms-data-cache";
import {
  DEFAULT_BOOKING_FILTERS,
  bookingsFilterSubKey,
  getMonthWindowKey,
  loadBookingsMonthSnapshot,
  loadBookingsSnapshot,
  type BookingsListSnapshot,
} from "@/lib/cache/route-loaders";

// Light & core view components loaded eagerly for instant preloaded render
import {
  BookingKPIGrid,
  BookingFilters,
  BookingMonthlyCalendar,
  BookingTable,
} from "@/components/bookings";

// Secondary action modals — lazy-loaded until triggered
const CancelBookingModal = dynamic(
  () => import("@/components/bookings").then((m) => ({ default: m.CancelBookingModal })),
  { ssr: false }
);
const StatusChangeModal = dynamic(
  () => import("@/components/bookings").then((m) => ({ default: m.StatusChangeModal })),
  { ssr: false }
);
const AssignRoomModal = dynamic(
  () => import("@/components/bookings").then((m) => ({ default: m.AssignRoomModal })),
  { ssr: false }
);

import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import {
  Plus,
  Calendar as CalendarIcon,
  List,
  LayoutGrid,
  CalendarDays,
  Sparkles,
  TrendingUp,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";

export default function BookingsPage() {
  return (
    <RoutePermissionGuard permission="bookings.view" moduleName="Reservations & Bookings">
      <BookingsContent />
    </RoutePermissionGuard>
  );
}

function BookingsContent() {
  const router = useRouter();
  const { currentProperty, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;

  const initialDate = React.useMemo(() => new Date(), []);
  const initialListCache = activePropertyId
    ? getCachedData<BookingsListSnapshot>(
        "bookings-list",
        activePropertyId,
        bookingsFilterSubKey(DEFAULT_BOOKING_FILTERS)
      )
    : undefined;
  const initialMonthCache = activePropertyId
    ? getCachedData<Reservation[]>(
        "bookings-month",
        activePropertyId,
        getMonthWindowKey(initialDate).subKey
      )
    : undefined;

  // View Mode: calendar (default) or table
  const [viewMode, setViewMode] = React.useState<"calendar" | "table">("calendar");

  const [loading, setLoading] = React.useState(!initialListCache);
  const [calendarLoading, setCalendarLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [reservations, setReservations] = React.useState<Reservation[]>(
    () => initialListCache?.reservations ?? []
  );
  const [monthReservations, setMonthReservations] = React.useState<Reservation[]>(
    () => initialMonthCache ?? []
  );
  const [calendarDate, setCalendarDate] = React.useState<Date>(initialDate);

  const [totalCount, setTotalCount] = React.useState(() => initialListCache?.total ?? 0);
  const [stats, setStats] = React.useState<BookingKPIStats>(
    () =>
      initialListCache?.stats ?? {
        todayArrivals: 0,
        todayDepartures: 0,
        confirmed: 0,
        pending: 0,
        cancelled: 0,
        activeStays: 0,
        totalBookings: 0,
      }
  );

  const [filters, setFilters] = React.useState<BookingFilterOptions>(DEFAULT_BOOKING_FILTERS);

  // Modal states
  const [cancelModalRes, setCancelModalRes] = React.useState<Reservation | null>(null);
  const [statusModalRes, setStatusModalRes] = React.useState<Reservation | null>(null);
  const [assignModalData, setAssignModalData] = React.useState<{
    reservation: Reservation;
    roomItem: ReservationRoom;
  } | null>(null);

  // Load paginated table data & stats cleanly via shared SWR cache
  const loadData = React.useCallback(
    async (force = false) => {
      if (!activePropertyId) {
        setLoading(false);
        return;
      }

      const subKey = bookingsFilterSubKey(filters);
      const cached = !force
        ? getCachedData<BookingsListSnapshot>("bookings-list", activePropertyId, subKey)
        : undefined;

      if (cached) {
        setReservations(cached.reservations);
        setTotalCount(cached.total);
        setStats(cached.stats);
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const snap = await loadBookingsSnapshot(activePropertyId, filters, force);
        setReservations(snap.reservations);
        setTotalCount(snap.total);
        setStats(snap.stats);
      } catch (err: unknown) {
        if (!cached) {
          const msg = err instanceof Error ? err.message : "Failed to load reservations";
          setError(msg);
        }
      } finally {
        setLoading(false);
      }
    },
    [activePropertyId, filters]
  );

  // Load full month reservations for calendar cleanly via shared SWR cache
  const loadMonthData = React.useCallback(
    async (force = false) => {
      if (!activePropertyId) return;
      const { subKey } = getMonthWindowKey(calendarDate);
      const cached = !force
        ? getCachedData<Reservation[]>("bookings-month", activePropertyId, subKey)
        : undefined;

      if (cached) {
        setMonthReservations(cached);
        setCalendarLoading(false);
      } else {
        setCalendarLoading(true);
      }

      try {
        const data = await loadBookingsMonthSnapshot(activePropertyId, calendarDate, force);
        setMonthReservations(data);
      } catch (err) {
        console.error("loadMonthData error:", err);
      } finally {
        setCalendarLoading(false);
      }
    },
    [activePropertyId, calendarDate]
  );

  const handleForceRefresh = React.useCallback(() => {
    invalidateCache(activePropertyId, "bookings-list");
    invalidateCache(activePropertyId, "bookings-month");
    invalidateCache(activePropertyId, "front-desk");
    invalidateCache(activePropertyId, "dashboard");
    void loadData(true);
    void loadMonthData(true);
  }, [activePropertyId, loadData, loadMonthData]);

  React.useEffect(() => {
    let isMounted = true;
    if (!authLoading) {
      if (activePropertyId) {
        void Promise.resolve().then(() => {
          if (!isMounted) return;
          loadData();
          loadMonthData();
        });
      } else {
        setLoading(false);
      }
    }
    return () => {
      isMounted = false;
    };
  }, [authLoading, activePropertyId, loadData, loadMonthData]);

  const handlePageChange = (newPage: number) => {
    setFilters((prev) => ({ ...prev, page: newPage }));
  };

  const handleFilterChange = (newFilters: BookingFilterOptions) => {
    setFilters(newFilters);
  };

  const currency = currentProperty?.currency || "INR";

  if (authLoading) {
    return <LoadingState message="Loading property bookings..." />;
  }

  return (
    <div className="space-y-4">
      {/* ── TOP VIEW SWITCHER & QUICK STATS ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-[#18080C] via-[#280D14] to-[#421420] border border-[#E6CA8B]/20 shadow-lg text-white">
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* View Mode Toggle Switch */}
          <div className="flex items-center bg-black/35 p-1 rounded-xl border border-[#E6CA8B]/20 shadow-inner">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition cursor-pointer",
                viewMode === "calendar"
                  ? "bg-gradient-to-r from-[#881326] to-[#A4243B] text-white shadow-md"
                  : "text-[#F3E7CC]/80 hover:text-white"
              )}
            >
              <CalendarIcon className="h-4 w-4" />
              <span>Monthly Calendar</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition cursor-pointer",
                viewMode === "table"
                  ? "bg-gradient-to-r from-[#881326] to-[#A4243B] text-white shadow-md"
                  : "text-[#F3E7CC]/80 hover:text-white"
              )}
            >
              <List className="h-4 w-4" />
              <span>Booking List</span>
            </button>
          </div>

          <Link href="/bookings/calendar">
            <Button
              variant="ghost"
              size="md"
              className="text-white/95 hover:text-white hover:bg-white/10 border border-white/20 h-10 gap-2 rounded-xl font-bold text-sm"
            >
              <LayoutGrid className="h-4 w-4" />
              <span>Room Timeline</span>
            </Button>
          </Link>

          <Link href="/bookings/new">
            <Button
              variant="primary"
              size="md"
              className="h-10 px-5 gap-2 shadow-md bg-[#E6CA8B] hover:bg-[#D4AF37] text-[#18080C] font-bold rounded-xl text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Book a Room</span>
            </Button>
          </Link>
        </div>

        <div className="flex items-center gap-3 text-sm text-[#F3E7CC]/90 pr-2 flex-wrap">
          <div>
            <span className="font-bold text-white">{totalCount}</span> Total
          </div>
          <span className="text-white/25">·</span>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            <span className="font-bold text-white">{stats.confirmed}</span> Confirmed
          </div>
          <span className="text-white/25">·</span>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            <span className="font-bold text-white">{stats.activeStays}</span> Staying Now
          </div>
        </div>
      </div>

      {/* KPI Section when in table view */}
      {viewMode === "table" && (
        <BookingKPIGrid stats={stats} loading={loading && reservations.length === 0} />
      )}

      {/* ── MAIN CONTENT VIEW (CALENDAR VS TABLE) ── */}
      {viewMode === "calendar" ? (
        <BookingMonthlyCalendar
          reservations={monthReservations.length > 0 ? monthReservations : reservations}
          currentDate={calendarDate}
          onDateChange={setCalendarDate}
          currency={currency}
          loading={calendarLoading}
          onCancelClick={(res) => setCancelModalRes(res)}
          onStatusClick={(res) => setStatusModalRes(res)}
          onAssignRoomClick={(res, item) => setAssignModalData({ reservation: res, roomItem: item })}
        />
      ) : (
        <div className="space-y-4">
          {/* Filters in stayhub-card */}
          <div className="stayhub-card p-4">
            <BookingFilters filters={filters} onFilterChange={handleFilterChange} />
          </div>

          {/* Content Area */}
          {loading && reservations.length === 0 ? (
            <LoadingState message="Loading reservations..." />
          ) : error ? (
            <ErrorState
              title="Error Loading Reservations"
              description={error}
              onRetry={() => loadData(true)}
            />
          ) : totalCount === 0 ? (
            <EmptyState
              title="No reservations found"
              description={
                filters.search || filters.status !== "ALL" || filters.bookingSource !== "ALL" || filters.datePreset !== "ALL"
                  ? "No reservations match your current filter parameters. Try clearing your search or filters."
                  : "No reservations have been recorded for this property yet. Create your first booking to start managing guest stays."
              }
              action={{
                label: "Create First Booking",
                onClick: () => router.push("/bookings/new"),
              }}
            />
          ) : (
            <BookingTable
              reservations={reservations}
              total={totalCount}
              page={filters.page || 1}
              pageSize={filters.pageSize || 10}
              onPageChange={handlePageChange}
              currency={currency}
              onCancelClick={(res) => setCancelModalRes(res)}
              onStatusClick={(res) => setStatusModalRes(res)}
              onAssignRoomClick={(res, item) => setAssignModalData({ reservation: res, roomItem: item })}
            />
          )}
        </div>
      )}

      {/* Modals */}
      <CancelBookingModal
        open={Boolean(cancelModalRes)}
        reservation={cancelModalRes}
        propertyId={activePropertyId || ""}
        onClose={() => setCancelModalRes(null)}
        onSuccess={handleForceRefresh}
      />

      <StatusChangeModal
        open={Boolean(statusModalRes)}
        reservation={statusModalRes}
        propertyId={activePropertyId || ""}
        onClose={() => setStatusModalRes(null)}
        onSuccess={handleForceRefresh}
      />

      {assignModalData && (
        <AssignRoomModal
          open={Boolean(assignModalData)}
          reservationId={assignModalData.reservation.id}
          reservationRoom={assignModalData.roomItem}
          propertyId={activePropertyId || ""}
          onClose={() => setAssignModalData(null)}
          onSuccess={handleForceRefresh}
        />
      )}
    </div>
  );
}
