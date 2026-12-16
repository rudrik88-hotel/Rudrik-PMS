"use client";

import * as React from "react";
import { useAuth } from "@/lib/auth/context";
import type { DashboardData } from "@/lib/dashboard/types";
import { getCachedData, invalidateCache } from "@/lib/cache/pms-data-cache";
import { loadDashboardSnapshot } from "@/lib/cache/route-loaders";
import {
  DashboardHeader,
  DashboardKpiGrid,
  QuickTaskLaunchpad,
  RoomStatusOverview,
  TodayArrivalsDepartures,
  OperationalAttention,
  RecentActivity,
  RevenueOccupancyOverview,
  DashboardGuestRequests,
} from "@/components/dashboard";
import { ErrorState, EmptyState } from "@/components/ui/states";
import { SessionRecoveryCard } from "@/components/auth/workspace-state-guard";
import { Hotel } from "lucide-react";
import { useRouter } from "next/navigation";
import { MyWorkWorkspace } from "@/components/staff/my-work-workspace";

export default function DashboardPage() {
  const router = useRouter();
  const { currentProperty, currentRole, user, authError, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;

  const [dashboardData, setDashboardData] = React.useState<DashboardData | null>(() => {
    return activePropertyId
      ? getCachedData<DashboardData>("dashboard", activePropertyId, "default") ?? null
      : null;
  });

  const [dataLoading, setDataLoading] = React.useState(() => {
    return !(activePropertyId && getCachedData<DashboardData>("dashboard", activePropertyId, "default"));
  });

  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const hasDashboardDataRef = React.useRef(Boolean(dashboardData));
  React.useEffect(() => {
    hasDashboardDataRef.current = Boolean(dashboardData);
  }, [dashboardData]);

  const loadData = React.useCallback(
    async (isManualRefresh = false) => {
      if (!activePropertyId) {
        setDashboardData(null);
        setDataLoading(false);
        return;
      }

      const cached = !isManualRefresh
        ? getCachedData<DashboardData>("dashboard", activePropertyId, "default")
        : undefined;

      if (isManualRefresh) {
        setRefreshing(true);
        invalidateCache(activePropertyId, "dashboard");
      } else if (!cached) {
        setDataLoading(true);
      }
      setError(null);

      try {
        const fresh = await loadDashboardSnapshot(activePropertyId, isManualRefresh);
        setDashboardData(fresh);
      } catch (err) {
        console.error("Dashboard fetch error:", err);
        if (!hasDashboardDataRef.current) {
          setError(
            err instanceof Error
              ? err.message
              : "An unexpected network error occurred while updating the dashboard."
          );
        }
      } finally {
        setDataLoading(false);
        setRefreshing(false);
      }
    },
    [activePropertyId]
  );

  // Property Switch / Initial Load Effect
  React.useEffect(() => {
    if (!authLoading && activePropertyId) {
      const cached = getCachedData<DashboardData>("dashboard", activePropertyId, "default");
      if (cached) {
        setDashboardData(cached);
        setDataLoading(false);
      }
      void loadData();
    } else if (!authLoading && !activePropertyId) {
      setDataLoading(false);
    }
  }, [authLoading, activePropertyId, loadData]);

  // Efficient 30s background refresh + instant on-focus sync
  React.useEffect(() => {
    if (!activePropertyId) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void loadData(false);
    }, 30000);

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        void loadData(false);
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [activePropertyId, loadData]);


  // 1. Initial Auth Loading State
  if (authLoading) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl p-6 h-64 animate-pulse bg-white dark:bg-card border border-slate-200/80 dark:border-border shadow-xs" />
      </div>
    );
  }

  // 2. Operational Staff Dedicated Workspace (Housekeeping, Maintenance, Kitchen, Restaurant, Staff)
  const isExecutive = ["SUPER_ADMIN", "HOTEL_OWNER", "GENERAL_MANAGER"].includes(currentRole || "");
  if (currentRole && !isExecutive) {
    return <MyWorkWorkspace />;
  }

  // 3. Initial Data Loading State for Management
  if (dataLoading && !dashboardData) {
    return (
      <div className="space-y-6">
        <DashboardHeader
          property={
            currentProperty
              ? {
                  id: currentProperty.property_id,
                  name: currentProperty.property_name,
                  slug: currentProperty.property_slug,
                  city: currentProperty.city,
                  state: currentProperty.state,
                  country: currentProperty.country,
                  currency: currentProperty.currency,
                  timezone: currentProperty.timezone || "Asia/Kolkata",
                }
              : null
          }
        />
        <DashboardKpiGrid metrics={null} loading={true} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl p-6 h-64 animate-pulse bg-white dark:bg-card border border-slate-200/80 dark:border-border shadow-xs" />
            <div className="rounded-2xl p-6 h-64 animate-pulse bg-white dark:bg-card border border-slate-200/80 dark:border-border shadow-xs" />
          </div>
          <div className="space-y-6">
            <div className="rounded-2xl p-6 h-48 animate-pulse bg-white dark:bg-card border border-slate-200/80 dark:border-border shadow-xs" />
            <div className="rounded-2xl p-6 h-48 animate-pulse bg-white dark:bg-card border border-slate-200/80 dark:border-border shadow-xs" />
          </div>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated or Connection Recovery State (never mask with fake "No Property")
  if (!user || authError) {
    return <SessionRecoveryCard />;
  }

  // 3. No Active Property Assigned State
  if (!currentProperty) {
    const canProvisionProperty = currentRole === "SUPER_ADMIN";
    return (
      <div className="py-12">
        <EmptyState
          icon={<Hotel className="h-12 w-12 text-[var(--primary)]" />}
          title="No Active Property Assigned"
          description={
            canProvisionProperty
              ? "Select one of your configured properties from the switcher or manage owner & role profiles in the Platform Admin Console."
              : "You are not currently assigned to any active hotel property. Please contact your Platform Super Administrator."
          }
          action={
            canProvisionProperty
              ? {
                  label: "Open Platform Admin Console",
                  onClick: () => {
                    router.push("/admin");
                  },
                }
              : undefined
          }
          className="rounded-2xl bg-white dark:bg-card border border-slate-200 dark:border-border p-10 max-w-lg mx-auto shadow-xs"
        />
      </div>
    );
  }

  // 3. Error State
  if (error && !dashboardData) {
    return (
      <div className="py-12">
        <ErrorState
          title="Dashboard Unavailable"
          description={error}
          onRetry={() => loadData(true)}
          className="rounded-2xl bg-white dark:bg-card border border-slate-200 dark:border-border p-10 max-w-lg mx-auto shadow-xs"
        />
      </div>
    );
  }

  const propertyInfo = dashboardData?.property || {
    id: currentProperty.property_id,
    name: currentProperty.property_name,
    slug: currentProperty.property_slug,
    city: currentProperty.city,
    state: currentProperty.state,
    country: currentProperty.country,
    currency: currentProperty.currency,
    timezone: currentProperty.timezone || "Asia/Kolkata",
  };

  const metrics = dashboardData?.metrics || null;
  const roomStatus = dashboardData?.roomStatus || null;
  const arrivals = dashboardData?.arrivals || [];
  const departures = dashboardData?.departures || [];
  const attentionItems = dashboardData?.attentionItems || [];
  const recentActivity = dashboardData?.recentActivity || [];

  return (
    <div className="space-y-4 relative -mt-3 -mx-4 sm:-mx-6 px-4 sm:px-6 pt-3">
      {/* Hero Ambient Background — Soft warm luxury glow */}
      <div
        className="absolute top-0 left-0 w-full h-[260px] z-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse at top left, rgba(81, 70, 229, 0.08) 0%, rgba(214, 168, 90, 0.04) 40%, transparent 75%)",
        }}
      />

      <div className="relative z-10 space-y-4">
        {/* 1. Header with Property Context, Timezone Date & Quick Actions */}
        <DashboardHeader
          property={propertyInfo}
          onRefresh={() => loadData(true)}
          isRefreshing={refreshing}
        />

        {/* 2. Large Friendly Daily Action Launchpad */}
        <QuickTaskLaunchpad />

        {/* 3. 6 Primary KPI Cards */}
        <DashboardKpiGrid metrics={metrics} loading={dataLoading && !dashboardData} />
      </div>

      {/* 3. Main Operational Layout (2 cols left, 1 col right on Desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 relative z-10">
        {/* Left Column (Span 2): Live In-Room Guest QR Requests + Arrivals/Departures + Revenue & Occupancy */}
        <div className="lg:col-span-2 space-y-4">
          <DashboardGuestRequests propertyId={currentProperty.property_id} />

          <TodayArrivalsDepartures
            arrivals={arrivals}
            departures={departures}
            loading={dataLoading && !dashboardData}
          />

          <RevenueOccupancyOverview
            metrics={metrics}
            currency={propertyInfo.currency}
            loading={dataLoading && !dashboardData}
          />
        </div>

        {/* Right Column: Physical Room Inventory Status, Operational Attention, Recent Activity & AI Preview */}
        <div className="space-y-4">
          <RoomStatusOverview
            summary={roomStatus}
            loading={dataLoading && !dashboardData}
          />

          <OperationalAttention
            items={attentionItems}
            loading={dataLoading && !dashboardData}
          />

          <RecentActivity
            activities={recentActivity}
            loading={dataLoading && !dashboardData}
          />
        </div>
      </div>
    </div>
  );
}
