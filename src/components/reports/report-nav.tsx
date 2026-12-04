"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { getAccessibleReportRoutes } from "@/lib/reports/permissions";
import {
  LayoutDashboard,
  BedDouble,
  DoorOpen,
  CalendarCheck,
  Luggage,
  Users,
  DollarSign,
  Receipt,
  UtensilsCrossed,
  ChefHat,
  Sparkles,
  Wrench,
  Boxes,
  Truck,
  UserCheck,
  CreditCard,
  BellRing,
  LineChart,
} from "lucide-react";

const ICON_MAP: Record<string, React.ReactNode> = {
  "/reports": <LayoutDashboard className="w-3.5 h-3.5" />,
  "/reports/business": <LineChart className="w-3.5 h-3.5" />,
  "/reports/occupancy": <BedDouble className="w-3.5 h-3.5" />,
  "/reports/rooms": <DoorOpen className="w-3.5 h-3.5" />,
  "/reports/reservations": <CalendarCheck className="w-3.5 h-3.5" />,
  "/reports/front-desk": <Luggage className="w-3.5 h-3.5" />,
  "/reports/guests": <Users className="w-3.5 h-3.5" />,
  "/reports/revenue": <DollarSign className="w-3.5 h-3.5" />,
  "/reports/financials": <Receipt className="w-3.5 h-3.5" />,
  "/reports/restaurant": <UtensilsCrossed className="w-3.5 h-3.5" />,
  "/reports/kitchen": <ChefHat className="w-3.5 h-3.5" />,
  "/reports/housekeeping": <Sparkles className="w-3.5 h-3.5" />,
  "/reports/maintenance": <Wrench className="w-3.5 h-3.5" />,
  "/reports/inventory": <Boxes className="w-3.5 h-3.5" />,
  "/reports/inventory/consumption": <Boxes className="w-3.5 h-3.5" />,
  "/reports/suppliers": <Truck className="w-3.5 h-3.5" />,
  "/reports/staff": <UserCheck className="w-3.5 h-3.5" />,
  "/reports/expenses": <CreditCard className="w-3.5 h-3.5" />,
  "/reports/guest-services": <BellRing className="w-3.5 h-3.5" />,
};

export function ReportNav() {
  const pathname = usePathname();
  const { currentRole } = useAuth();
  const accessibleRoutes = getAccessibleReportRoutes(currentRole || "GENERAL_MANAGER");

  return (
    <div className="w-full overflow-x-auto scrollbar-none bg-[var(--card)] border border-[var(--border)] rounded-2xl p-2 shadow-xs">
      <div className="flex items-center gap-1.5 min-w-max">
        {accessibleRoutes.map((route) => {
          const isActive = pathname === route.href;
          const icon = ICON_MAP[route.href] || <LayoutDashboard className="w-4 h-4" />;

          return (
            <Link
              key={route.href}
              href={route.href}
              className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-xl text-[13px] font-bold transition-all whitespace-nowrap ${
                isActive
                  ? "bg-gradient-to-r from-[#881326] to-[#A4243B] text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-[#881326]/8 dark:hover:bg-white/10"
              }`}
            >
              {icon}
              {route.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
