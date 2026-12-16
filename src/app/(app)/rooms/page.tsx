"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { deactivateRoomAction } from "@/lib/rooms/actions";
import { getCachedData, invalidateCache } from "@/lib/cache/pms-data-cache";
import {
  DEFAULT_ROOM_FILTERS,
  loadRoomsSnapshot,
  roomsFilterSubKey,
  type RoomsSnapshot,
} from "@/lib/cache/route-loaders";
import type {
  Room,
  RoomStats,
  Floor,
  RoomType,
  RoomFilterOptions,
} from "@/lib/rooms/types";
import {
  RoomKpiGrid,
  RoomFilters,
  RoomTable,
  RoomCardGrid,
  RoomStatusModal,
  RoomLiveDetailsModal,
} from "@/components/rooms";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { SessionRecoveryCard } from "@/components/auth/workspace-state-guard";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/modal";
import {
  Plus,
  BedDouble,
  Layers,
  LayoutGrid,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Home,
  BadgeIndianRupee,
} from "lucide-react";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";

export default function RoomsPage() {
  return (
    <RoutePermissionGuard permission="rooms.view" moduleName="Room Inventory">
      <RoomsContent />
    </RoutePermissionGuard>
  );
}

function RoomsContent() {
  const router = useRouter();
  const { currentProperty, currentRole, isPlatformAdmin, user, authError, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;
  const currency = currentProperty?.currency || "INR";

  const initialCache = activePropertyId
    ? getCachedData<RoomsSnapshot>(
        "rooms",
        activePropertyId,
        roomsFilterSubKey(DEFAULT_ROOM_FILTERS)
      )
    : undefined;

  const [rooms, setRooms] = React.useState<Room[]>(() => initialCache?.rooms ?? []);
  const [totalCount, setTotalCount] = React.useState(() => initialCache?.totalCount ?? 0);
  const [stats, setStats] = React.useState<RoomStats | null>(() => initialCache?.stats ?? null);
  const [floors, setFloors] = React.useState<Floor[]>(() => initialCache?.floors ?? []);
  const [roomTypes, setRoomTypes] = React.useState<RoomType[]>(() => initialCache?.roomTypes ?? []);
  const [loading, setLoading] = React.useState(!initialCache);
  const [error, setError] = React.useState<string | null>(null);
  const [viewMode, setViewMode] = React.useState<"list" | "grid">("grid");
  const [filters, setFilters] = React.useState<RoomFilterOptions>(DEFAULT_ROOM_FILTERS);
  const [selectedRoomForStatus, setSelectedRoomForStatus] = React.useState<Room | null>(null);
  const [selectedRoomForLiveDetails, setSelectedRoomForLiveDetails] = React.useState<Room | null>(null);
  const [roomToDeactivate, setRoomToDeactivate] = React.useState<Room | null>(null);
  const [isDeactivating, setIsDeactivating] = React.useState(false);

  const loadData = React.useCallback(async (force = false) => {
    if (!activePropertyId) { setLoading(false); return; }

    const subKey = roomsFilterSubKey(filters);
    const cached = !force
      ? getCachedData<RoomsSnapshot>("rooms", activePropertyId, subKey)
      : undefined;

    if (cached) {
      setRooms(cached.rooms);
      setTotalCount(cached.totalCount);
      setStats(cached.stats);
      setFloors(cached.floors);
      setRoomTypes(cached.roomTypes);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const snap = await loadRoomsSnapshot(activePropertyId, filters, force);
      setRooms(snap.rooms);
      setTotalCount(snap.totalCount);
      setStats(snap.stats);
      setFloors(snap.floors);
      setRoomTypes(snap.roomTypes);
    } catch {
      if (!cached) {
        setError("Failed to load room inventory data. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [activePropertyId, filters]);

  React.useEffect(() => {
    let isMounted = true;
    if (!authLoading) {
      void Promise.resolve().then(() => {
        if (!isMounted) return;
        if (activePropertyId) loadData();
        else setLoading(false);
      });
    }
    return () => { isMounted = false; };
  }, [authLoading, activePropertyId, loadData]);

  const handleConfirmDeactivate = async () => {
    if (!roomToDeactivate || !activePropertyId) return;
    setIsDeactivating(true);
    try {
      const res = await deactivateRoomAction(activePropertyId, roomToDeactivate.id, roomToDeactivate.is_active);
      if (res.success) {
        setRoomToDeactivate(null);
        invalidateCache(activePropertyId, "rooms");
        void loadData(true);
      }
      else alert(res.error || "Failed to update room activation state.");
    } catch (err) {
      console.error("Deactivate error:", err);
    } finally {
      setIsDeactivating(false);
    }
  };

  const totalPages = Math.ceil(totalCount / (filters.pageSize || 24)) || 1;
  const currentPage = filters.page || 1;

  if (authLoading) return <LoadingState message="Loading room management..." size="lg" />;

  if (!user || authError) {
    return <SessionRecoveryCard />;
  }

  if (!currentProperty) {
    const canProvisionProperty = isPlatformAdmin || currentRole === "SUPER_ADMIN";
    return (
      <EmptyState
        icon={<BedDouble className="h-12 w-12 text-[var(--primary)]" />}
        title="No Active Property Selected"
        description={
          canProvisionProperty
            ? "Select an existing hotel property from the switcher or Platform Admin Console to manage rooms."
            : "No active hotel property is assigned to your account. Contact your Platform Super Administrator."
        }
        action={
          canProvisionProperty
            ? { label: "Open Admin Console", onClick: () => router.push("/admin") }
            : undefined
        }
        className="stayhub-card p-10 max-w-lg mx-auto my-12"
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* ── HERO HEADER ── */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-2xl)] px-4 sm:px-7 pt-5 sm:pt-7 pb-5 sm:pb-6 border border-white/10"
        style={{
          background: "linear-gradient(155deg, #18080C 0%, #200B10 55%, #421420 100%)",
          boxShadow: "0 16px 48px rgba(13,24,48,0.22), 0 4px 12px rgba(13,24,48,0.12)",
        }}
      >
        {/* Decorative ambient radial gradients */}
        <div
          className="absolute -top-20 -right-20 h-64 w-64 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(16,185,129,0.22) 0%, transparent 70%)" }}
        />
        <div
          className="absolute bottom-0 left-0 h-40 w-80 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(212,175,55,0.12) 0%, transparent 70%)" }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            {/* Tag */}
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border mb-3"
              style={{
                color: "var(--brand-gold)",
                borderColor: "rgba(214,168,90,0.30)",
                background: "rgba(214,168,90,0.10)",
              }}
            >
              <Home className="h-3 w-3" />
              Room & Suite Inventory
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
              Rooms &amp; Floors
              <span className="block text-white/70 text-base font-normal mt-1">
                See which rooms are free, occupied, dirty, or under repair
              </span>
            </h1>

            <div className="flex items-center gap-4 mt-4 flex-wrap">
              <div className="flex items-center gap-1.5 text-sm text-white/85">
                <div className="h-6 w-6 rounded-full bg-white/10 flex items-center justify-center">
                  <BedDouble className="h-3.5 w-3.5 text-white/80" />
                </div>
                <span><span className="font-bold text-white">{totalCount}</span> total rooms</span>
              </div>
              {stats && (
                <>
                  <div className="flex items-center gap-1.5 text-sm text-white/85">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: "var(--purple)" }}
                    />
                    <span><span className="font-bold text-white">{stats.occupied ?? 0}</span> staying</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm text-white/85">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: "var(--success)" }}
                    />
                    <span><span className="font-bold text-white">{stats.available ?? 0}</span> free</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm text-white/85">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: "var(--warning)" }}
                    />
                    <span><span className="font-bold text-white">{stats.dirty ?? 0}</span> needs cleaning</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Header actions */}
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <Link href="/rooms/pricing">
              <Button
                variant="ghost"
                size="md"
                className="text-[#E6CA8B] hover:text-white hover:bg-white/10 border border-[#E6CA8B]/35 h-10 font-semibold"
              >
                <BadgeIndianRupee className="h-4 w-4 mr-1.5" />
                Room Pricing
              </Button>
            </Link>
            <Link href="/rooms/calendar">
              <Button
                variant="ghost"
                size="md"
                className="text-white/90 hover:text-white hover:bg-white/10 border border-white/20 h-10"
              >
                <Calendar className="h-4 w-4 mr-1.5" />
                Room Calendar
              </Button>
            </Link>
            <Link href="/rooms/types">
              <Button
                variant="ghost"
                size="md"
                className="text-white/90 hover:text-white hover:bg-white/10 border border-white/20 h-10"
              >
                <BedDouble className="h-4 w-4 mr-1.5" />
                Room Categories ({roomTypes.length})
              </Button>
            </Link>
            <Link href="/rooms/floors">
              <Button
                variant="ghost"
                size="md"
                className="text-white/90 hover:text-white hover:bg-white/10 border border-white/20 h-10"
              >
                <Layers className="h-4 w-4 mr-1.5" />
                Floors ({floors.length})
              </Button>
            </Link>
            <Link href="/guest-requests?category=MAINTENANCE">
              <Button
                variant="ghost"
                size="md"
                className="text-white/90 hover:text-white hover:bg-white/10 border border-white/20 h-10"
              >
                Repair &amp; Service Requests
              </Button>
            </Link>
            <Link href="/rooms/new">
              <Button
                variant="primary"
                size="md"
                className="h-10 px-5 gap-2 shadow-md bg-[#E6CA8B] text-[#18080C] hover:bg-[#D4AF37] font-bold"
              >
                <Plus className="h-4 w-4" />
                Add Room
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* ── KPI GRID (Interactive Filter Cards) ── */}
      <RoomKpiGrid
        stats={stats}
        loading={loading && !stats}
        selectedStatus={filters.status || "ALL"}
        onSelectStatus={(status) =>
          setFilters((prev) => ({ ...prev, status: status as any, page: 1 }))
        }
      />

      {/* ── FILTER BAR ── */}
      <div className="stayhub-card p-4">
        <RoomFilters
          filters={filters}
          onFilterChange={setFilters}
          floors={floors}
          roomTypes={roomTypes}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />
      </div>

      {/* ── ERROR ── */}
      {error && (
        <ErrorState title="Error Loading Inventory" description={error} onRetry={loadData} className="stayhub-card" />
      )}

      {/* ── CONTENT ── */}
      {loading && rooms.length === 0 ? (
        <div className="stayhub-card p-12">
          <LoadingState message="Fetching room records..." />
        </div>
      ) : rooms.length === 0 ? (
        <div className="stayhub-card p-8">
          <EmptyState
            icon={<BedDouble className="h-10 w-10 text-[var(--foreground-subtle)]" />}
            title={
              filters.search || filters.status !== "ALL" || filters.floorId !== "ALL" || filters.roomTypeId !== "ALL"
                ? "No rooms match your filter criteria"
                : "No rooms configured yet"
            }
            description={
              filters.search || filters.status !== "ALL"
                ? "Try clearing your search terms or adjusting the status and floor filters."
                : "Add physical rooms and assign them to room categories to begin tracking inventory."
            }
            action={
              filters.search || filters.status !== "ALL"
                ? {
                    label: "Reset Filters",
                    onClick: () =>
                      setFilters({ search: "", status: "ALL", housekeepingStatus: "ALL", floorId: "ALL", roomTypeId: "ALL", isActive: "ALL", page: 1 }),
                  }
                : { label: "Add First Room", onClick: () => router.push("/rooms/new") }
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {viewMode === "list" ? (
            <RoomTable
              rooms={rooms}
              currency={currency}
              onOpenStatusModal={(room) => setSelectedRoomForStatus(room)}
              onDeactivateRoom={(room) => setRoomToDeactivate(room)}
              onSelectRoom={(room) => setSelectedRoomForLiveDetails(room)}
            />
          ) : (
            <RoomCardGrid
              rooms={rooms}
              currency={currency}
              onOpenStatusModal={(room) => setSelectedRoomForStatus(room)}
              onSelectRoom={(room) => setSelectedRoomForLiveDetails(room)}
            />
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-1 pt-1">
              <span className="text-xs text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-700">
                  {(currentPage - 1) * (filters.pageSize || 24) + 1}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-slate-700">
                  {Math.min(currentPage * (filters.pageSize || 24), totalCount)}
                </span>{" "}
                of <span className="font-semibold text-slate-700">{totalCount}</span> rooms
              </span>

              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={currentPage <= 1}
                  onClick={() => setFilters({ ...filters, page: currentPage - 1 })}
                  className="h-8 px-2.5 text-xs rounded-xl"
                >
                  <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                  Previous
                </Button>
                <span className="text-xs font-bold px-2 text-slate-700">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={currentPage >= totalPages}
                  onClick={() => setFilters({ ...filters, page: currentPage + 1 })}
                  className="h-8 px-2.5 text-xs rounded-xl"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Live Guest & Stay Inspection Modal */}
      <RoomLiveDetailsModal
        open={Boolean(selectedRoomForLiveDetails)}
        room={selectedRoomForLiveDetails}
        propertyId={activePropertyId || ""}
        currency={currency}
        onClose={() => setSelectedRoomForLiveDetails(null)}
        onSuccess={() => {
          loadData();
          // Update the selected room in state if open
          if (selectedRoomForLiveDetails) {
            const updated = rooms.find((r) => r.id === selectedRoomForLiveDetails.id);
            if (updated) setSelectedRoomForLiveDetails(updated);
          }
        }}
      />

      {/* Modals */}
      <RoomStatusModal
        open={Boolean(selectedRoomForStatus)}
        room={selectedRoomForStatus}
        propertyId={activePropertyId || ""}
        onClose={() => setSelectedRoomForStatus(null)}
        onSuccess={loadData}
      />

      <ConfirmModal
        open={Boolean(roomToDeactivate)}
        onClose={() => setRoomToDeactivate(null)}
        onConfirm={handleConfirmDeactivate}
        title={roomToDeactivate?.is_active ? "Deactivate Room" : "Reactivate Room"}
        description={
          roomToDeactivate?.is_active
            ? `Are you sure you want to deactivate Room ${roomToDeactivate?.room_number}? It will be hidden from booking availability.`
            : `Reactivate Room ${roomToDeactivate?.room_number} and return it to operational inventory?`
        }
        confirmLabel={roomToDeactivate?.is_active ? "Deactivate Room" : "Reactivate Room"}
        variant={roomToDeactivate?.is_active ? "danger" : "primary"}
        loading={isDeactivating}
      />
    </div>
  );
}
