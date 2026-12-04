"use client";

import * as React from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth/context";
import { GuestCRM, GuestKPIStats, GuestStatus } from "@/lib/guests/types";
import { GuestKPIGrid, GuestTable } from "@/components/guests";
import { DirectRoomAssignmentModal } from "@/components/front-desk/direct-room-assignment-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/states";
import { UserPlus, Search, RefreshCw, Users, Star, TrendingUp, BedDouble } from "lucide-react";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { getCachedData, invalidateCache } from "@/lib/cache/pms-data-cache";
import {
  DEFAULT_GUEST_FILTERS,
  guestsFilterSubKey,
  loadGuestsSnapshot,
  type GuestsSnapshot,
} from "@/lib/cache/route-loaders";

const STATUS_TABS: { label: string; value: GuestStatus | "ALL"; color: string; activeClass: string }[] = [
  { label: "All Guests", value: "ALL", color: "bg-[#280D14] text-white", activeClass: "bg-[#881326] text-white shadow-sm shadow-black/15" },
  { label: "Active", value: "ACTIVE", color: "bg-emerald-600 text-white", activeClass: "bg-emerald-600 text-white shadow-sm shadow-emerald-900/20" },
  { label: "Inactive", value: "INACTIVE", color: "bg-slate-600 text-white", activeClass: "bg-slate-600 text-white shadow-sm" },
  { label: "Blocked", value: "BLOCKED", color: "bg-red-600 text-white", activeClass: "bg-red-600 text-white shadow-sm shadow-red-900/20" },
];

export default function GuestsPage() {
  return (
    <RoutePermissionGuard permission="guests.view" moduleName="Guests & CRM">
      <GuestsContent />
    </RoutePermissionGuard>
  );
}

function GuestsContent() {
  const { currentProperty, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;

  const initialCache = activePropertyId
    ? getCachedData<GuestsSnapshot>(
        "guests",
        activePropertyId,
        guestsFilterSubKey(DEFAULT_GUEST_FILTERS)
      )
    : undefined;

  const [loading, setLoading] = React.useState(!initialCache);
  const [error, setError] = React.useState<string | null>(null);
  const [guests, setGuests] = React.useState<GuestCRM[]>(() => initialCache?.guests ?? []);
  const [total, setTotal] = React.useState(() => initialCache?.total ?? 0);
  const [page, setPage] = React.useState(1);
  const [pageSize] = React.useState(10);
  const [statusFilter, setStatusFilter] = React.useState<GuestStatus | "ALL">("ALL");
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [isAssignModalOpen, setIsAssignModalOpen] = React.useState(false);
  const [kpiStats, setKpiStats] = React.useState<GuestKPIStats>(
    () =>
      initialCache?.kpi ?? {
        totalGuests: 0,
        activeGuests: 0,
        returningGuests: 0,
        currentlyInHouse: 0,
        arrivingToday: 0,
        departingToday: 0,
      }
  );

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 150);
    return () => clearTimeout(timer);
  }, [search]);

  const loadData = React.useCallback(async (force = false) => {
    if (!activePropertyId) return;

    const filterObj = { page, pageSize, status: statusFilter, search: debouncedSearch };
    const subKey = guestsFilterSubKey(filterObj);
    const cached = !force
      ? getCachedData<GuestsSnapshot>("guests", activePropertyId, subKey)
      : undefined;

    if (cached) {
      setKpiStats(cached.kpi);
      setGuests(cached.guests);
      setTotal(cached.total);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const snap = await loadGuestsSnapshot(activePropertyId, filterObj, force);
      setKpiStats(snap.kpi);
      setGuests(snap.guests);
      setTotal(snap.total);
    } catch (err: unknown) {
      if (!cached) {
        setError(err instanceof Error ? err.message : "Failed to load guest records.");
      }
    } finally {
      setLoading(false);
    }
  }, [activePropertyId, page, pageSize, statusFilter, debouncedSearch]);

  React.useEffect(() => {
    let isMounted = true;
    void Promise.resolve().then(() => { if (isMounted) loadData(); });
    return () => { isMounted = false; };
  }, [loadData]);

  if (authLoading) return <LoadingState message="Authenticating session..." />;

  return (
    <div className="space-y-6">
      {/* ── HERO HEADER ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#18080C] via-[#34101A] to-[#4A1522] px-7 pt-7 pb-6 shadow-xl border border-[#E6CA8B]/20">
        {/* Decorative orbs */}
        <div className="absolute -top-10 -right-10 w-56 h-56 bg-[#881326]/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-20 w-40 h-40 bg-[#C59B4E]/15 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute top-4 left-1/2 w-72 h-16 bg-[#A4243B]/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            {/* Tag */}
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#E6CA8B] bg-amber-400/10 border border-[#E6CA8B]/30 px-2.5 py-1 rounded-full mb-3">
              <Star className="h-3 w-3" />
              Guest Relationship Management
            </div>

            <h1 className="text-3xl sm:text-4xl font-serif font-black text-white tracking-tight leading-tight">
              Guest Profiles
              <span className="block text-[#E6CA8B]/90 text-xl font-semibold mt-0.5">& CRM Intelligence</span>
            </h1>

            <div className="flex items-center gap-4 mt-4">
              <div className="flex items-center gap-1.5">
                <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center">
                  <Users className="h-3 w-3 text-white/70" />
                </div>
                <span className="text-white/70 text-xs"><span className="font-bold text-white">{total}</span> guest profiles</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center">
                  <TrendingUp className="h-3 w-3 text-emerald-400" />
                </div>
                <span className="text-white/70 text-xs"><span className="font-bold text-emerald-400">{kpiStats.currentlyInHouse}</span> in-house</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => loadData(true)}
              disabled={loading}
              className="h-10 px-4 rounded-xl flex items-center gap-2 text-sm font-semibold text-white/90 bg-white/10 hover:bg-white/15 border border-white/20 transition-all cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              onClick={() => setIsAssignModalOpen(true)}
              className="h-10 px-4 rounded-xl flex items-center gap-2 text-sm font-bold text-[#18080C] bg-gradient-to-r from-[#E6CA8B] to-[#F3E7CC] hover:from-[#D4AF37] hover:to-[#E6CA8B] shadow-md transition-all cursor-pointer"
            >
              <BedDouble className="h-4 w-4" />
              Walk-In Check-In
            </button>
            <Link href="/guests/new">
              <button className="h-10 px-5 rounded-xl flex items-center gap-2 text-sm font-bold text-white bg-gradient-to-r from-[#881326] to-[#A4243B] hover:from-[#6E0F1E] hover:to-[#881326] border border-[#E6CA8B]/30 shadow-md transition-all cursor-pointer">
                <UserPlus className="h-4 w-4" />
                Add Guest
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* ── KPI GRID ── */}
      <GuestKPIGrid stats={kpiStats} />

      {/* ── FILTER + SEARCH BAR ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs p-3.5">
        {/* Status tabs */}
        <div className="flex flex-wrap items-center gap-2 overflow-x-auto pb-0.5">
          {STATUS_TABS.map((tab) => {
            const isActive = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => { setStatusFilter(tab.value); setPage(1); }}
                className={`px-4 py-2 min-h-[40px] text-[13.5px] font-bold rounded-xl transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? tab.activeClass
                    : "bg-[var(--secondary)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--foreground-subtle)] pointer-events-none" />
          <input
            type="text"
            placeholder="Search guest by name, phone, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-11 pl-10 pr-4 text-sm bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--ring)] transition-all text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)]"
          />
        </div>
      </div>

      {/* ── CONTENT ── */}
      {error ? (
        <ErrorState title="Failed to Load Guest Data" description={error} onRetry={loadData} />
      ) : loading && guests.length === 0 ? (
        <LoadingState message="Loading guest database..." />
      ) : (
        <GuestTable
          guests={guests}
          total={total}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      )}

      {/* Direct Room Assignment Modal */}
      <DirectRoomAssignmentModal
        isOpen={isAssignModalOpen}
        propertyId={activePropertyId || ""}
        onClose={() => setIsAssignModalOpen(false)}
        onSuccess={() => void loadData(true)}
      />
    </div>
  );
}
