"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import type { ComparisonMetric } from "@/lib/reports/types";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string | number;
  metric?: ComparisonMetric<number>;
  subtitle?: string;
  icon?: React.ReactNode;
  variant?: "default" | "gold" | "emerald" | "rose" | "indigo";
}

export function KpiCard({
  title,
  value,
  metric,
  subtitle,
  icon,
  variant = "default",
}: KpiCardProps) {
  const getTrendBadge = () => {
    if (!metric || metric.displayPctDiff === undefined) return null;

    if (metric.displayPctDiff === "N/A") {
      return (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">
          <Minus className="w-3 h-3" />
          N/A
        </span>
      );
    }

    if (metric.trend === "up") {
      return (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
          <TrendingUp className="w-3 h-3" />
          {metric.displayPctDiff}
        </span>
      );
    }

    if (metric.trend === "down") {
      return (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-rose-700 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-400 px-1.5 py-0.5 rounded border border-rose-200 dark:border-rose-800">
          <TrendingDown className="w-3 h-3" />
          {metric.displayPctDiff}
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">
        {metric.displayPctDiff}
      </span>
    );
  };

  const getCardStyle = () => {
    switch (variant) {
      case "gold":
        return "bg-gradient-to-br from-[#C59B4E]/[0.12] via-card to-[#881326]/[0.04] border-[#C59B4E]/35 border-t-4 border-t-[#C59B4E]";
      case "emerald":
        return "bg-gradient-to-br from-emerald-500/[0.09] via-card to-teal-500/[0.04] border-emerald-500/30 border-t-4 border-t-emerald-600";
      case "rose":
        return "bg-gradient-to-br from-rose-500/[0.10] via-card to-red-500/[0.04] border-rose-500/30 border-t-4 border-t-rose-600";
      case "indigo":
        return "bg-gradient-to-br from-[#881326]/[0.09] via-card to-[#A4243B]/[0.04] border-[#881326]/25 border-t-4 border-t-[#881326]";
      default:
        return "bg-gradient-to-br from-[#A4243B]/[0.05] via-card to-[#C59B4E]/[0.05] border-border border-t-4 border-t-[#A4243B]";
    }
  };

  return (
    <Card className={`relative overflow-hidden transition-all duration-200 hover:shadow-md ${getCardStyle()}`}>
      <CardContent className="p-4 flex flex-col justify-between h-full gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-muted-foreground truncate">
            {title}
          </span>
          {icon && (
            <div className="h-8 w-8 rounded-xl bg-[var(--secondary)] flex items-center justify-center shrink-0">
              {icon}
            </div>
          )}
        </div>

        <div className="flex items-baseline justify-between gap-2 mt-1">
          <div className="text-2xl font-black tracking-tight text-foreground tabular-nums">{value}</div>
          {getTrendBadge()}
        </div>

        {subtitle && (
          <div className="text-[11.5px] text-muted-foreground mt-0.5 truncate">{subtitle}</div>
        )}
      </CardContent>
    </Card>
  );
}
