"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RoomStatusSummary } from "@/lib/dashboard/types";
import { BedDouble, ArrowUpRight, CheckCircle2, Sparkles, Wrench, ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils";

interface RoomStatusOverviewProps {
  summary: RoomStatusSummary | null;
  loading?: boolean;
}

const STATUS_CONFIGS = [
  {
    key: "available" as const,
    label: "Ready to Sell",
    icon: CheckCircle2,
    bg: "bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/25",
    text: "text-emerald-700 dark:text-emerald-300",
    numColor: "text-emerald-700 dark:text-emerald-300",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    bar: "#15803D",
  },
  {
    key: "occupied" as const,
    label: "Guest Staying",
    icon: BedDouble,
    bg: "bg-[#881326]/10 hover:bg-[#881326]/15 border-[#881326]/25",
    text: "text-[#881326] dark:text-[#F3E7CC]",
    numColor: "text-[#881326] dark:text-[#F3E7CC]",
    iconColor: "text-[#881326] dark:text-[#E6CA8B]",
    bar: "#881326",
  },
  {
    key: "dirty" as const,
    label: "Needs Cleaning",
    icon: Sparkles,
    bg: "bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/25",
    text: "text-amber-800 dark:text-amber-300",
    numColor: "text-amber-800 dark:text-amber-300",
    iconColor: "text-amber-600 dark:text-amber-400",
    bar: "#C2780A",
  },
  {
    key: "maintenance" as const,
    label: "Under Repair",
    icon: Wrench,
    bg: "bg-rose-500/10 hover:bg-rose-500/15 border-rose-500/25",
    text: "text-rose-700 dark:text-rose-300",
    numColor: "text-rose-700 dark:text-rose-300",
    iconColor: "text-rose-600 dark:text-rose-400",
    bar: "#B91C1C",
  },
];

export function RoomStatusOverview({ summary, loading }: RoomStatusOverviewProps) {
  const router = useRouter();

  if (loading || !summary) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-sm">
        <div className="animate-pulse space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-36 bg-slate-200 rounded-md" />
            <div className="h-4 w-16 bg-slate-200 rounded-md" />
          </div>
          <div className="h-3 w-full bg-slate-100 rounded-full" />
          <div className="grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const isConfigured = summary.isConfigured && summary.total > 0;

  return (
    <div className="group relative overflow-hidden rounded-2xl bg-[var(--card)] border border-[var(--border)] p-4 sm:p-5 shadow-xs hover:shadow-md transition-all duration-200">
      {/* Header */}
      <div className="flex items-center justify-between mb-3.5">
        <div>
          <h2 className="text-[15px] font-bold text-[var(--foreground)] tracking-tight">
            Rooms Right Now
          </h2>
          <p className="text-xs font-medium text-[var(--foreground-muted)]">
            Which rooms are free, occupied, or need cleaning
          </p>
        </div>
        <Link
          href="/rooms"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-hover)] px-3 py-1.5 rounded-lg transition-all shadow-xs"
        >
          <span>View Rooms</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {!isConfigured ? (
        <EmptyState
          size="sm"
          icon={<BedDouble className="h-7 w-7 text-slate-400" />}
          title="Room inventory not configured"
          description="Configure your physical rooms to start managing availability and check-ins."
          action={{
            label: "Set up rooms",
            onClick: () => router.push("/rooms"),
          }}
          className="py-4 border border-dashed border-slate-200 rounded-xl"
        />
      ) : (
        <div className="space-y-3">
          {/* Total + segmented bar */}
          <div className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-100">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                Total Inventory
              </span>
              <span className="text-[17px] font-black text-slate-900 tabular-nums leading-none">
                {summary.total} <span className="text-[10.5px] font-bold text-slate-400 font-sans">Rooms</span>
              </span>
            </div>

            {/* Segmented distribution bar */}
            <div className="h-2 w-full rounded-full bg-slate-200/70 flex overflow-hidden gap-0.5 shadow-inner">
              {STATUS_CONFIGS.map((cfg) => {
                const val = summary[cfg.key] ?? 0;
                if (val === 0) return null;
                const pct = (val / summary.total) * 100;
                return (
                  <div
                    key={cfg.key}
                    style={{ width: `${pct}%`, background: cfg.bar }}
                    title={`${cfg.label}: ${val} rooms (${Math.round(pct)}%)`}
                    className="first:rounded-l-full last:rounded-r-full transition-all duration-300"
                  />
                );
              })}
            </div>

            {/* Legend with colored indicator dots */}
            <div className="flex items-center justify-between gap-1.5 mt-2 pt-1.5 border-t border-slate-200/60 flex-wrap">
              {STATUS_CONFIGS.map((cfg) => {
                const val = summary[cfg.key] ?? 0;
                return (
                  <span key={cfg.key} className="flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                    <span className="h-1.5 w-1.5 rounded-full shadow-xs" style={{ background: cfg.bar }} />
                    {cfg.label}: <strong className="text-slate-800 tabular-nums">{val}</strong>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Status tiles (2x2) */}
          <div className="grid grid-cols-2 gap-2">
            {STATUS_CONFIGS.map((cfg) => {
              const val = summary[cfg.key] ?? 0;
              const Icon = cfg.icon;
              return (
                <div
                  key={cfg.key}
                  className={cn(
                    "rounded-xl p-2.5 flex items-center gap-2.5 border shadow-2xs transition-all duration-150 hover:-translate-y-0.5",
                    cfg.bg
                  )}
                >
                  <div className="h-7.5 w-7.5 rounded-lg bg-white shadow-2xs flex items-center justify-center shrink-0 border border-black/5">
                    <Icon className={cn("h-4 w-4", cfg.iconColor)} />
                  </div>
                  <div className="min-w-0">
                    <p className={cn("text-[16px] font-black leading-none tabular-nums", cfg.numColor)}>
                      {val}
                    </p>
                    <p className={cn("text-[9.5px] font-black mt-0.5 uppercase tracking-wide truncate", cfg.text)}>
                      {cfg.label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
