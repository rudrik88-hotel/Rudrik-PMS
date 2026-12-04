"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import type { PermissionKey } from "@/lib/auth/permissions";
import { prefetchRouteData } from "@/lib/cache/route-loaders";
import {
  CalendarPlus,
  LogIn,
  Sparkles,
  Package,
  UtensilsCrossed,
  Wallet,
  ArrowRight,
} from "lucide-react";

interface QuickTaskTile {
  title: string;
  subtitle: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: PermissionKey;
  accentClass: string;
  iconBgClass: string;
}

const QUICK_TASKS: QuickTaskTile[] = [
  {
    title: "Book a Room",
    subtitle: "Create a new room booking or walk-in reservation",
    href: "/bookings/new",
    icon: CalendarPlus,
    permission: "bookings.view",
    accentClass: "hover:border-[#881326]/50 dark:hover:border-[#C59B4E]/50",
    iconBgClass: "bg-[#881326]/10 text-[#881326] dark:bg-[#881326]/25 dark:text-[#F3E7CC]",
  },
  {
    title: "Guest Check-In / Out",
    subtitle: "Check in today's arrivals or settle & check out guests",
    href: "/front-desk",
    icon: LogIn,
    permission: "front_desk.view",
    accentClass: "hover:border-emerald-500/40",
    iconBgClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  {
    title: "Clean Rooms",
    subtitle: "See dirty rooms, start cleaning, or inspect ready rooms",
    href: "/housekeeping",
    icon: Sparkles,
    permission: "housekeeping.view",
    accentClass: "hover:border-amber-500/40",
    iconBgClass: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
  },
  {
    title: "Inventory",
    subtitle: "Manage all stock items, quantities (pieces, liters, kg), and supplies",
    href: "/inventory",
    icon: Package,
    permission: "inventory.view",
    accentClass: "hover:border-[#C59B4E]/50",
    iconBgClass: "bg-[#C59B4E]/15 text-[#8D6B26] dark:text-[#E6CA8B]",
  },
  {
    title: "Take Food Order",
    subtitle: "Create table bills or send room service orders to kitchen",
    href: "/pos",
    icon: UtensilsCrossed,
    permission: "pos.view",
    accentClass: "hover:border-rose-500/40",
    iconBgClass: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  },
  {
    title: "Bills & Payments",
    subtitle: "Collect guest dues (Cash/UPI/Card) & print GST invoices",
    href: "/billing",
    icon: Wallet,
    permission: "billing.view",
    accentClass: "hover:border-emerald-500/40",
    iconBgClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
];

export function QuickTaskLaunchpad() {
  const router = useRouter();
  const { hasPermission, currentRole, currentProperty } = useAuth();
  const activePropertyId = currentProperty?.property_id;
  const isOwner = currentRole === "SUPER_ADMIN" || currentRole === "HOTEL_OWNER";

  const handlePrefetch = React.useCallback(
    (href: string) => {
      router.prefetch(href);
      void prefetchRouteData(href, activePropertyId);
    },
    [router, activePropertyId]
  );

  const visibleTasks = React.useMemo(() => {
    if (isOwner) return QUICK_TASKS;
    return QUICK_TASKS.filter((t) => !t.permission || hasPermission(t.permission));
  }, [hasPermission, isOwner]);

  if (visibleTasks.length === 0) return null;

  return (
    <section
      aria-label="Daily Quick Actions"
      className="rounded-2xl bg-[var(--card)] border border-[var(--border)] p-4 sm:p-5 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3.5">
        <div>
          <h2 className="text-[15px] sm:text-base font-bold text-[var(--foreground)]">
            Quick Daily Tasks — Tap What You Need To Do
          </h2>
          <p className="text-xs text-[var(--foreground-muted)]">
            Simple shortcuts for reception, housekeeping, inventory, restaurant orders, and billing.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visibleTasks.map((task) => {
          const Icon = task.icon;
          return (
            <Link
              key={task.href}
              href={task.href}
              onMouseEnter={() => handlePrefetch(task.href)}
              onFocus={() => handlePrefetch(task.href)}
              className={`group flex items-center gap-3.5 p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] dark:bg-[var(--card)] hover:shadow-md transition-all min-h-[82px] ${task.accentClass}`}
            >
              <div
                className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${task.iconBgClass}`}
              >
                <Icon className="h-6 w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-[var(--foreground)] truncate">
                    {task.title}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[var(--foreground-subtle)] group-hover:text-[var(--primary)] group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
                <p className="text-xs text-[var(--foreground-muted)] leading-snug mt-0.5 line-clamp-2">
                  {task.subtitle}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
