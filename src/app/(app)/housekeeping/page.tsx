"use client";

import * as React from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/states";
import {
  HousekeepingKPIGrid,
  HousekeepingBoard,
  NewTaskModal,
} from "@/components/housekeeping";
import {
  getHousekeepingKPIs,
  getHousekeepingTasks,
  getPropertyStaff,
} from "@/lib/housekeeping/queries";
import {
  HousekeepingKPIs,
  HousekeepingTask,
  StaffOption,
} from "@/lib/housekeeping/types";
import { getStaffGuestServiceRequests } from "@/lib/guest-services/queries";
import { StaffGuestServiceRequest } from "@/lib/guest-services/types";
import { GuestRequestsBoard } from "@/components/guest-requests/guest-requests-board";
import {
  ClipboardCheck,
  Plus,
  RotateCcw,
  Sparkles,
  BellRing,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getCachedData } from "@/lib/cache/pms-data-cache";
import {
  loadHousekeepingSnapshot,
  type HousekeepingFloorOption,
  type HousekeepingRoomOption,
  type HousekeepingSnapshot,
} from "@/lib/cache/route-loaders";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";

type FloorOption = HousekeepingFloorOption;
type RoomOption = HousekeepingRoomOption;

export default function HousekeepingPage() {
  return (
    <RoutePermissionGuard permission="housekeeping.view" moduleName="Housekeeping Hub">
      <HousekeepingPageContent />
    </RoutePermissionGuard>
  );
}

function HousekeepingPageContent() {
  const { currentProperty, loading: authLoading } = useAuth();
  const propertyId = currentProperty?.property_id;
  const cached = propertyId
    ? getCachedData<HousekeepingSnapshot>("housekeeping", propertyId, "default")
    : undefined;

  const [loading, setLoading] = React.useState(!cached);
  const [error, setError] = React.useState<string | null>(null);

  const [stats, setStats] = React.useState<HousekeepingKPIs>(
    () =>
      cached?.stats ?? {
        dirtyRooms: 0,
        cleaningInProgress: 0,
        inspectionPending: 0,
        readyClean: 0,
        priorityTasks: 0,
        outOfServiceOrOrder: 0,
        totalRooms: 0,
      }
  );

  const [tasks, setTasks] = React.useState<HousekeepingTask[]>(() => cached?.tasks ?? []);
  const [guestRequests, setGuestRequests] = React.useState<StaffGuestServiceRequest[]>(
    () => cached?.guestRequests ?? []
  );
  const [activeTab, setActiveTab] = React.useState<"tasks" | "guest_requests">("guest_requests");
  const [floors, setFloors] = React.useState<FloorOption[]>(() => cached?.floors ?? []);
  const [rooms, setRooms] = React.useState<RoomOption[]>(() => cached?.rooms ?? []);
  const [staffList, setStaffList] = React.useState<StaffOption[]>(() => cached?.staffList ?? []);
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = React.useState(false);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "guest_requests" || params.get("tab") === "qr-requests") {
        setActiveTab("guest_requests");
      }
    }
  }, []);

  const mappedStaff = React.useMemo(() => {
    return staffList.map((s) => ({
      id: s.userId,
      full_name: s.fullName || s.email,
      email: s.email,
    }));
  }, [staffList]);

  const pendingGuestRequests = React.useMemo(() => {
    return guestRequests.filter(
      (r) =>
        r.status === "SUBMITTED" ||
        r.status === "ACKNOWLEDGED" ||
        r.status === "ASSIGNED" ||
        r.status === "IN_PROGRESS"
    ).length;
  }, [guestRequests]);

  const loadHousekeepingData = React.useCallback(async () => {
    if (!propertyId) {
      setLoading(false);
      return;
    }
    const existingCache = getCachedData<HousekeepingSnapshot>("housekeeping", propertyId, "default");
    if (existingCache) {
      setGuestRequests(existingCache.guestRequests);
      setStats(existingCache.stats);
      setTasks(existingCache.tasks);
      setStaffList(existingCache.staffList);
      setFloors(existingCache.floors);
      setRooms(existingCache.rooms);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const snap = await loadHousekeepingSnapshot(propertyId, Boolean(existingCache));
      setGuestRequests(snap.guestRequests);
      setStats(snap.stats);
      setTasks(snap.tasks);
      setStaffList(snap.staffList);
      setFloors(snap.floors);
      setRooms(snap.rooms);
    } catch (err: unknown) {
      if (!existingCache) {
        const msg = err instanceof Error ? err.message : "Failed to load housekeeping operations";
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  React.useEffect(() => {
    let isMounted = true;
    if (!authLoading) {
      if (propertyId) {
        void Promise.resolve().then(() => {
          if (!isMounted) return;
          loadHousekeepingData();
        });
      } else {
        setLoading(false);
      }
    }
    return () => {
      isMounted = false;
    };
  }, [authLoading, propertyId, loadHousekeepingData]);

  // Real-time updates & background sync for housekeeping tasks
  React.useEffect(() => {
    if (!propertyId) return;

    const supabase = createClient();
    const channelName = `stayhub:housekeeping:${propertyId}:${Math.random().toString(36).slice(2, 7)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "housekeeping_tasks" },
        (payload) => {
          const rec = (payload.new || payload.old) as { property_id?: string };
          if (rec?.property_id && rec.property_id !== propertyId) return;
          void loadHousekeepingData();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "guest_service_requests" },
        (payload) => {
          const rec = (payload.new || payload.old) as { property_id?: string; category?: string };
          if (rec?.property_id && rec.property_id !== propertyId) return;
          void loadHousekeepingData();
        }
      )
      .subscribe();

    // Safety fallback only: realtime subscription handles instant changes.
    const poll = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void loadHousekeepingData();
    }, 45000);

    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [propertyId, loadHousekeepingData]);

  if (authLoading) {
    return <LoadingState message="Loading housekeeping operations console..." />;
  }

  return (
    <div className="space-y-6">
      {/* ── LUXURY HERO HEADER ── */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-2xl)] px-7 pt-7 pb-6 border border-[#E6CA8B]/20"
        style={{
          background: "linear-gradient(155deg, #18080C 0%, #280D14 55%, #421420 100%)",
          boxShadow: "0 16px 48px rgba(7,23,18,0.28), 0 4px 12px rgba(7,23,18,0.16)",
        }}
      >
        {/* Ambient radial lighting */}
        <div
          className="absolute -top-20 -right-20 h-64 w-64 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(16,185,129,0.24) 0%, transparent 70%)" }}
        />
        <div
          className="absolute bottom-0 left-0 h-40 w-80 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(212,175,55,0.12) 0%, transparent 70%)" }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border mb-3"
              style={{
                color: "var(--brand-gold)",
                borderColor: "rgba(214,168,90,0.25)",
                background: "rgba(214,168,90,0.08)",
              }}
            >
              <Sparkles className="h-3 w-3" />
              <span>Housekeeping Command Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-heading">
              Housekeeping &amp; Room Readiness
            </h1>
            <p className="text-sm text-slate-200/85 mt-1 max-w-xl">
              Real-time cleaning board, room inspections, and guest service requests.
            </p>
          </div>

          {/* Quick Metrics & Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="hidden sm:flex items-center gap-4 px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-md text-xs text-slate-200">
              <div className="text-center">
                <span className="block font-bold text-white font-mono text-base">{stats.dirtyRooms}</span>
                <span className="text-[11px] text-rose-300 uppercase tracking-wider font-semibold">Dirty</span>
              </div>
              <div className="h-6 w-px bg-white/15" />
              <div className="text-center">
                <span className="block font-bold text-white font-mono text-base">{stats.cleaningInProgress}</span>
                <span className="text-[11px] text-amber-300 uppercase tracking-wider font-semibold">Cleaning</span>
              </div>
              <div className="h-6 w-px bg-white/15" />
              <div className="text-center">
                <span className="block font-bold text-white font-mono text-base">{stats.readyClean}</span>
                <span className="text-[11px] text-emerald-300 uppercase tracking-wider font-semibold">Ready</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <Link href="/maintenance">
                <Button
                  variant="outline"
                  size="md"
                  className="gap-2 bg-white/10 hover:bg-white/15 text-white border-white/20 h-10 px-4"
                >
                  <span>Repairs &amp; Issues</span>
                </Button>
              </Link>
              <Link href="/housekeeping/inspections">
                <Button
                  variant="outline"
                  size="md"
                  className="gap-2 bg-white/10 hover:bg-white/15 text-white border-white/20 h-10 px-4"
                >
                  <ClipboardCheck className="h-4 w-4 text-emerald-300" />
                  <span>Room Checks</span>
                  {stats.inspectionPending > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs bg-amber-400 text-slate-950 font-black ml-1">
                      {stats.inspectionPending}
                    </span>
                  )}
                </Button>
              </Link>

              <Button
                variant="primary"
                size="md"
                onClick={() => setIsNewTaskModalOpen(true)}
                className="gap-2 h-10 px-5 font-bold bg-[#E6CA8B] hover:bg-[#D4AF37] text-[#18080C]"
              >
                <Plus className="h-4 w-4" />
                <span>Add Cleaning Job</span>
              </Button>

              <Button
                variant="outline"
                size="icon"
                onClick={loadHousekeepingData}
                title="Refresh Cleaning Board"
                className="bg-white/10 hover:bg-white/15 text-white border-white/20 h-10 w-10 p-0"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Guest QR Request Notification Bar */}
      {pendingGuestRequests > 0 && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs backdrop-blur-xs">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold shrink-0">
              <BellRing className="w-4.5 h-4.5 animate-bounce" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                <span>{pendingGuestRequests} Live Guest QR Request{pendingGuestRequests > 1 ? "s" : ""}</span>
                <span className="text-[10px] bg-amber-500 text-slate-950 font-black px-2 py-0.5 rounded-full uppercase">
                  Action Required
                </span>
              </h4>
              <p className="text-xs text-muted-foreground">
                In-room guests have requested housekeeping services (Towels, Cleaning, Toiletries, Linens).
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setActiveTab("guest_requests")}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shrink-0 h-9 px-4"
          >
            View Requests ({pendingGuestRequests})
          </Button>
        </div>
      )}

      {/* Operational Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-card border border-border/80 shadow-xs max-w-fit">
        <button
          type="button"
          onClick={() => setActiveTab("tasks")}
          className={cn(
            "px-5 py-2.5 min-h-[44px] rounded-lg text-sm font-bold transition-all duration-150 flex items-center gap-2 cursor-pointer",
            activeTab === "tasks"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <Sparkles className={cn("w-4 h-4", activeTab === "tasks" ? "text-primary-foreground" : "text-emerald-500")} />
          <span>Room Cleaning Board</span>
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-xs font-mono font-bold",
              activeTab === "tasks"
                ? "bg-white/20 text-primary-foreground"
                : "bg-muted text-muted-foreground"
            )}
          >
            {tasks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("guest_requests")}
          className={cn(
            "px-5 py-2.5 min-h-[44px] rounded-lg text-sm font-bold transition-all duration-150 flex items-center gap-2 cursor-pointer",
            activeTab === "guest_requests"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <BellRing className={cn("w-4 h-4", activeTab === "guest_requests" ? "text-primary-foreground" : "text-amber-500")} />
          <span>Guest QR Requests</span>
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-xs font-mono font-bold",
              activeTab === "guest_requests"
                ? "bg-white/20 text-primary-foreground"
                : pendingGuestRequests > 0
                ? "bg-rose-500 text-white animate-pulse"
                : "bg-muted text-muted-foreground"
            )}
          >
            {guestRequests.length}
          </span>
        </button>
      </div>

      {/* Main Board View */}
      {loading && tasks.length === 0 && guestRequests.length === 0 ? (
        <LoadingState message="Loading housekeeping operations..." />
      ) : error ? (
        <ErrorState
          title="Error Loading Housekeeping"
          description={error}
          onRetry={loadHousekeepingData}
        />
      ) : activeTab === "tasks" ? (
        <div className="space-y-4">
          {/* Room Cleaning KPI Grid */}
          <HousekeepingKPIGrid stats={stats} loading={loading && tasks.length === 0} />
          <HousekeepingBoard
            tasks={tasks}
            floors={floors}
            rooms={rooms}
            staffList={staffList}
            propertyId={propertyId || ""}
          />
        </div>
      ) : (
        <GuestRequestsBoard
          propertyId={propertyId || ""}
          requests={guestRequests}
          staffMembers={mappedStaff}
          onRefresh={loadHousekeepingData}
        />
      )}

      {/* New Task Modal */}
      <NewTaskModal
        isOpen={isNewTaskModalOpen}
        onClose={() => setIsNewTaskModalOpen(false)}
        propertyId={propertyId || ""}
        rooms={rooms}
        staffList={staffList}
        onSuccess={loadHousekeepingData}
      />
    </div>
  );
}
