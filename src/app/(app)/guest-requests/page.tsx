"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/shared/page-header";
import { LoadingState, ErrorState } from "@/components/ui/states";
import { getStaffGuestServiceRequests } from "@/lib/guest-services/queries";
import { StaffGuestServiceRequest } from "@/lib/guest-services/types";
import { GuestRequestsBoard } from "@/components/guest-requests/guest-requests-board";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { getCachedData } from "@/lib/cache/pms-data-cache";
import { loadGuestRequestsSnapshot, type GuestRequestsSnapshot } from "@/lib/cache/route-loaders";
import { BellRing, Clock, Inbox, QrCode, RefreshCw } from "lucide-react";

export default function GuestRequestsPage() {
  return (
    <RoutePermissionGuard permission="guest_requests.view" moduleName="Guest Service Requests">
      <React.Suspense fallback={<LoadingState message="Loading guest requests..." />}>
        <GuestRequestsContent />
      </React.Suspense>
    </RoutePermissionGuard>
  );
}

function GuestRequestsContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category")?.toUpperCase() || undefined;
  const initialGroup = searchParams.get("group")?.toUpperCase() || undefined;
  const { currentProperty, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;
  const initialCache = activePropertyId
    ? getCachedData<GuestRequestsSnapshot>("guest-requests", activePropertyId, "default")
    : undefined;

  const [loading, setLoading] = React.useState(!initialCache);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [requests, setRequests] = React.useState<StaffGuestServiceRequest[]>(
    () => initialCache?.requests ?? []
  );
  const [staff, setStaff] = React.useState<GuestRequestsSnapshot["staff"]>(
    () => initialCache?.staff ?? []
  );

  const loadData = React.useCallback(
    async (force = false) => {
      if (!activePropertyId) {
        setLoading(false);
        return;
      }
      const cached = !force
        ? getCachedData<GuestRequestsSnapshot>("guest-requests", activePropertyId, "default")
        : undefined;
      if (cached) {
        setRequests(cached.requests);
        setStaff(cached.staff);
        setLoading(false);
      } else if (!force) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);
      try {
        const snap = await loadGuestRequestsSnapshot(activePropertyId, force || Boolean(cached));
        setRequests(snap.requests);
        setStaff(snap.staff);
      } catch (err: unknown) {
        if (!cached) {
          setError(err instanceof Error ? err.message : "Failed to load guest requests.");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activePropertyId]
  );

  React.useEffect(() => {
    let isMounted = true;
    if (!authLoading) {
      if (activePropertyId) {
        void Promise.resolve().then(() => {
          if (!isMounted) return;
          void loadData();
        });
      } else {
        void Promise.resolve().then(() => {
          if (isMounted) setLoading(false);
        });
      }
    }
    return () => {
      isMounted = false;
    };
  }, [authLoading, activePropertyId, loadData]);

  // Silent background refresh (no loading spinner -> no board flicker).
  const refreshQuiet = React.useCallback(async () => {
    if (!activePropertyId) return;
    try {
      const reqData = await getStaffGuestServiceRequests(activePropertyId);
      setRequests(reqData);
    } catch (err) {
      console.error("Guest requests background refresh failed:", err);
    }
  }, [activePropertyId]);

  // Real-time subscription to auto-update board on any QR request change.
  React.useEffect(() => {
    if (!activePropertyId) return;

    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (cancelled) return;
      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token);
      }

      channel = supabase
        .channel(`stayhub:guest-requests-board:${activePropertyId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "guest_service_requests",
            filter: `property_id=eq.${activePropertyId}`,
          },
          () => {
            void refreshQuiet();
          }
        )
        .subscribe();
    });

    const pollInterval = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refreshQuiet();
    }, 4000);

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        void refreshQuiet();
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      cancelled = true;
      clearInterval(pollInterval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [activePropertyId, refreshQuiet]);

  if (authLoading || (loading && !requests.length)) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Guest Requests"
          description="Unified dispatch center for all QR requests across housekeeping, maintenance, concierge, and guest services."
          breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Guest Requests" }]}
        />
        <LoadingState message="Loading guest requests..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Guest Requests"
          description="Unified dispatch center for all QR requests across housekeeping, maintenance, concierge, and guest services."
          breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Guest Requests" }]}
        />
        <ErrorState description={error} onRetry={() => void loadData(true)} />
      </div>
    );
  }

  const submittedCount = requests.filter((r) => r.status === "SUBMITTED").length;
  const activeCount = requests.filter(
    (r) =>
      r.status === "IN_PROGRESS" ||
      r.status === "ASSIGNED" ||
      r.status === "ACKNOWLEDGED"
  ).length;

  return (
    <div className="space-y-6">
      {/* ── HERO HEADER (Aligned with Guests & CRM Intelligence) ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#18080C] via-[#34101A] to-[#4A1522] px-7 pt-7 pb-6 shadow-xl border border-[#E6CA8B]/20">
        <div className="absolute -top-10 -right-10 w-56 h-56 bg-[#881326]/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-20 w-40 h-40 bg-[#C59B4E]/15 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute top-4 left-1/2 w-72 h-16 bg-[#A4243B]/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#E6CA8B] bg-amber-400/10 border border-[#E6CA8B]/30 px-2.5 py-1 rounded-full mb-3">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              Unified Guest QR Request Center
            </div>

            <h1 className="text-3xl sm:text-4xl font-serif font-black text-white tracking-tight leading-tight">
              Guest Requests
              <span className="block text-[#E6CA8B]/90 text-xl font-semibold mt-0.5">
                &amp; QR Service Dispatch
              </span>
            </h1>

            <div className="flex flex-wrap items-center gap-4 mt-4">
              <div className="flex items-center gap-1.5">
                <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center">
                  <Inbox className="h-3 w-3 text-white/75" />
                </div>
                <span className="text-white/75 text-xs">
                  <span className="font-bold text-white">{requests.length}</span> total requests
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center">
                  <BellRing className="h-3 w-3 text-amber-400" />
                </div>
                <span className="text-white/75 text-xs">
                  <span className="font-bold text-amber-400">{submittedCount}</span> new triage
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center">
                  <Clock className="h-3 w-3 text-emerald-400" />
                </div>
                <span className="text-white/75 text-xs">
                  <span className="font-bold text-emerald-400">{activeCount}</span> active in progress
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadData(true)}
              disabled={refreshing}
              className="h-10 px-4 rounded-xl flex items-center gap-2 text-sm font-semibold text-white/90 bg-white/10 hover:bg-white/15 border border-white/20 transition-all cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <Link href="/qr-services">
              <button
                type="button"
                className="h-10 px-4 rounded-xl flex items-center gap-2 text-sm font-bold text-[#18080C] bg-gradient-to-r from-[#E6CA8B] to-[#F3E7CC] hover:from-[#D4AF37] hover:to-[#E6CA8B] shadow-md transition-all cursor-pointer"
              >
                <QrCode className="h-4 w-4" />
                <span>QR Access Points</span>
              </button>
            </Link>
          </div>
        </div>
      </div>

      <GuestRequestsBoard
        propertyId={activePropertyId || ""}
        requests={requests}
        staffMembers={staff}
        onRefresh={() => void loadData(true)}
        initialCategory={initialCategory}
        initialGroup={initialGroup}
      />
    </div>
  );
}
