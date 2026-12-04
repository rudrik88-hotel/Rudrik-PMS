"use client";

import * as React from "react";
import type { DashboardMetrics } from "@/lib/dashboard/types";
import { formatCurrency, formatPercentage } from "@/lib/dashboard/formatters";
import {
  BedDouble,
  DoorOpen,
  CalendarCheck,
  CalendarX,
  Users,
  TrendingUp,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DashboardKpiGridProps {
  metrics: DashboardMetrics | null;
  loading?: boolean;
}

interface LuxuryStatCardProps {
  title: string;
  value: string;
  subValue?: string;
  statusLabel: string;
  icon: React.ReactNode;
  theme: "indigo" | "sky" | "emerald" | "amber" | "gold" | "rose";
  loading?: boolean;
}

const themeStyles = {
  indigo: {
    topBar: "from-[#6E0F1E] via-[#881326] to-[#A4243B]",
    cardBg: "bg-gradient-to-br from-[#881326]/[0.07] via-[var(--card)] to-[#C59B4E]/[0.04]",
    iconBg: "bg-[#881326]/12 text-[#881326] dark:bg-[#881326]/30 dark:text-[#F3E7CC] border-[#881326]/25",
    glow: "rgba(136, 19, 38, 0.10)",
    badgeBg: "bg-red-50/80 text-red-700 border-red-200/60",
    hoverBorder: "hover:border-[#881326]/40",
  },
  sky: {
    topBar: "from-teal-600 via-teal-500 to-emerald-500",
    cardBg: "bg-gradient-to-br from-teal-500/[0.08] via-[var(--card)] to-emerald-500/[0.04]",
    iconBg: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
    glow: "rgba(20, 184, 166, 0.10)",
    badgeBg: "bg-teal-50/80 text-teal-700 border-teal-200/60",
    hoverBorder: "hover:border-teal-400/50",
  },
  emerald: {
    topBar: "from-emerald-600 via-emerald-500 to-teal-500",
    cardBg: "bg-gradient-to-br from-emerald-500/[0.08] via-[var(--card)] to-green-500/[0.04]",
    iconBg: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    glow: "rgba(16, 185, 129, 0.10)",
    badgeBg: "bg-emerald-50/80 text-emerald-700 border-emerald-200/60",
    hoverBorder: "hover:border-emerald-400/50",
  },
  amber: {
    topBar: "from-amber-600 via-amber-500 to-orange-500",
    cardBg: "bg-gradient-to-br from-amber-500/[0.10] via-[var(--card)] to-orange-500/[0.04]",
    iconBg: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
    glow: "rgba(245, 158, 11, 0.10)",
    badgeBg: "bg-amber-50/80 text-amber-700 border-amber-200/60",
    hoverBorder: "hover:border-amber-400/50",
  },
  gold: {
    topBar: "from-[#B48811] via-[#D4AF37] to-[#E6CA8B]",
    cardBg: "bg-gradient-to-br from-[#C59B4E]/[0.12] via-[var(--card)] to-[#881326]/[0.04]",
    iconBg: "bg-[#C59B4E]/20 text-[#8D6B26] dark:text-[#E6CA8B] border-[#C59B4E]/35",
    glow: "rgba(212, 175, 55, 0.14)",
    badgeBg: "bg-amber-50 text-[#854d0e] border-amber-200",
    hoverBorder: "hover:border-[#C59B4E]/60",
  },
  rose: {
    topBar: "from-rose-600 via-rose-500 to-pink-600",
    cardBg: "bg-gradient-to-br from-rose-500/[0.09] via-[var(--card)] to-pink-500/[0.04]",
    iconBg: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25",
    glow: "rgba(244, 63, 94, 0.10)",
    badgeBg: "bg-rose-50/80 text-rose-700 border-rose-200/60",
    hoverBorder: "hover:border-rose-400/50",
  },
};

function LuxuryStatCard({
  title,
  value,
  statusLabel,
  icon,
  theme,
  loading,
}: LuxuryStatCardProps) {
  const t = themeStyles[theme];

  if (loading) {
    return (
      <div className="relative rounded-xl bg-white p-3.5 border border-slate-200/80 shadow-xs animate-pulse space-y-2.5">
        <div className="flex justify-between items-start">
          <div className="h-3 w-16 bg-slate-200 rounded-md" />
          <div className="h-7 w-7 bg-slate-200 rounded-lg" />
        </div>
        <div className="h-6 w-20 bg-slate-200 rounded-md" />
        <div className="h-3 w-28 bg-slate-100 rounded-md" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl p-4 border border-[var(--border)]",
        "shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5",
        t.cardBg,
        t.hoverBorder
      )}
      style={{
        backgroundImage: `radial-gradient(circle at top right, ${t.glow}, transparent 55%)`,
      }}
    >
      {/* Top accent radiant bar */}
      <div
        className={cn("absolute top-0 left-0 right-0 h-[3.5px] bg-gradient-to-r", t.topBar)}
      />

      {/* Header Row: Title & Glowing Icon Container */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--foreground-muted)] truncate">
          {title}
        </span>
        <div
          className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center border shadow-2xs transition-transform duration-200 group-hover:scale-105 shrink-0",
            t.iconBg
          )}
        >
          {icon}
        </div>
      </div>

      {/* Primary Value */}
      <div className="mb-1.5">
        <span className="text-[22px] sm:text-[25px] font-black tracking-tight text-[var(--foreground)] tabular-nums leading-none">
          {value}
        </span>
      </div>

      {/* Status Trend / Detail Pill */}
      <div className="pt-2 border-t border-[var(--border)] flex items-center gap-1">
        <p className="text-[11.5px] font-semibold text-[var(--foreground-muted)] truncate leading-snug">
          {statusLabel}
        </p>
      </div>
    </div>
  );
}

export function DashboardKpiGrid({ metrics, loading }: DashboardKpiGridProps) {
  if (loading || !metrics) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <LuxuryStatCard
            key={i}
            title="Loading..."
            value="---"
            statusLabel="Fetching live data"
            icon={<Sparkles className="h-4 w-4" />}
            theme="indigo"
            loading={true}
          />
        ))}
      </div>
    );
  }

  const isInventoryConfigured = metrics.roomStatus === "configured" && metrics.totalRooms > 0;
  const currency = metrics.revenueCurrency || "INR";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {/* 1. Rooms Occupied */}
      <LuxuryStatCard
        title="Rooms Occupied"
        value={formatPercentage(metrics.occupancyRate)}
        icon={<BedDouble className="h-4 w-4" />}
        statusLabel={
          isInventoryConfigured
            ? `${metrics.totalRooms - metrics.availableRooms} of ${metrics.totalRooms} rooms occupied`
            : "Add rooms in Rooms page"
        }
        theme="indigo"
      />

      {/* 2. Clean Empty Rooms */}
      <LuxuryStatCard
        title="Ready Rooms"
        value={metrics.availableRooms.toString()}
        icon={<DoorOpen className="h-4 w-4" />}
        statusLabel={
          isInventoryConfigured
            ? `${metrics.availableRooms} free & ready to sell`
            : "No rooms added yet"
        }
        theme="sky"
      />

      {/* 3. Arriving Today */}
      <LuxuryStatCard
        title="Arriving Today"
        value={metrics.arrivalsToday.toString()}
        icon={<CalendarCheck className="h-4 w-4" />}
        statusLabel={
          metrics.arrivalsPending > 0
            ? `${metrics.arrivalsPending} waiting for check-in`
            : "All arrivals checked in"
        }
        theme="emerald"
      />

      {/* 4. Leaving Today */}
      <LuxuryStatCard
        title="Leaving Today"
        value={metrics.departuresToday.toString()}
        icon={<CalendarX className="h-4 w-4" />}
        statusLabel={
          metrics.departuresPending > 0
            ? `${metrics.departuresPending} waiting to check out`
            : "No check-outs pending"
        }
        theme="amber"
      />

      {/* 5. Guests Staying */}
      <LuxuryStatCard
        title="Staying Now"
        value={metrics.inHouseGuests.toString()}
        icon={<Users className="h-4 w-4" />}
        statusLabel="Guests currently inside"
        theme="gold"
      />

      {/* 6. Today's Collection / Revenue */}
      <LuxuryStatCard
        title="Today's Billing"
        value={formatCurrency(metrics.todayRevenue, currency)}
        icon={<TrendingUp className="h-4 w-4" />}
        statusLabel={metrics.todayRevenue > 0 ? "Room & restaurant bills" : "Bills & POS ready"}
        theme="emerald"
      />
    </div>
  );
}
