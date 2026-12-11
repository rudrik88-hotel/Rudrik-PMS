"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarPlus, ChevronRight, Compass, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { findActiveNavContext, NAV_COLOR_TONES } from "@/config/navigation";
import { GlobalSearch } from "./global-search";
import { NotificationsDropdown } from "./notifications-dropdown";
import { ProfileMenu } from "./profile-menu";
import { PropertySelector } from "./property-selector";
import { AlertSoundController } from "@/components/operational-alerts";
import { AppLogo } from "@/components/ui/app-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useAuth } from "@/lib/auth/context";
import { prefetchRouteData } from "@/lib/cache/route-loaders";

interface TopbarProps {
  sidebarCollapsed: boolean;
  onOpenMobileNav: () => void;
  className?: string;
}

export function Topbar({
  sidebarCollapsed,
  onOpenMobileNav,
  className,
}: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentProperty, currentRole, hasPermission, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;

  const activeNav = React.useMemo(() => findActiveNavContext(pathname), [pathname]);
  const ActiveIcon = activeNav?.item.icon ?? Compass;
  const activeTone = activeNav
    ? NAV_COLOR_TONES[activeNav.item.tone]
    : NAV_COLOR_TONES.gold;

  const canCreateBooking =
    (authLoading && !currentRole) ||
    currentRole === "SUPER_ADMIN" ||
    currentRole === "HOTEL_OWNER" ||
    hasPermission("bookings.create") ||
    hasPermission("bookings.view");

  return (
    <header
      data-sidebar-collapsed={sidebarCollapsed}
      className={cn(
        "fixed top-0 right-0 left-0 lg:left-[var(--topbar-left-offset,0px)] z-30 flex print:hidden items-center justify-between h-[var(--topbar-height)]",
        "backdrop-blur-md text-slate-100 px-2.5 sm:px-6 gap-1.5 sm:gap-4",
        "transition-[left] duration-180 ease-[cubic-bezier(0.22,1,0.36,1)]",
        className
      )}
      style={{
        background: "linear-gradient(90deg, rgba(22,7,11,0.97) 0%, rgba(33,11,18,0.96) 100%)",
        borderBottom: "1px solid rgba(230, 202, 139, 0.16)",
      }}
    >
      {/* ── LEFT: Mobile Trigger / Active Page Orientation ── */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 md:shrink md:min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden h-9 w-9 flex items-center justify-center rounded-lg bg-white/[0.06] border border-white/[0.10] text-[#E6CA8B] hover:text-white hover:bg-white/[0.12] transition-colors shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link
          href="/dashboard"
          className="flex lg:hidden items-center shrink-0 focus:outline-none rounded-lg"
          aria-label="Rudrik Hotel PMS Dashboard"
        >
          <AppLogo variant="dark" size="sm" showText={false} />
        </Link>

        {activeNav ? (
          <div className="hidden md:flex items-center gap-3 min-w-0">
            <span
              className={cn(
                "hidden sm:flex items-center justify-center h-9 w-9 rounded-xl shrink-0",
                activeTone.activeIconBox
              )}
              aria-hidden="true"
            >
              <ActiveIcon className="h-[18px] w-[18px]" strokeWidth={1.85} />
            </span>

            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#B79EA3] truncate">
                <span>{activeNav.group.label}</span>
                {activeNav.subPageLabel && (
                  <>
                    <ChevronRight className="h-2.5 w-2.5 text-white/40 shrink-0" />
                    <span className="text-[#E6CA8B]">{activeNav.subPageLabel}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5 min-w-0">
                <span className="text-[14px] sm:text-[15px] font-bold text-white tracking-tight truncate">
                  {activeNav.subPageLabel || activeNav.item.label}
                </span>
                <span className="hidden xl:inline-flex items-center gap-1.5 text-[11.5px] text-[#B79EA3] truncate">
                  <span className="text-white/25">·</span>
                  <span>{activeNav.item.description}</span>
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-sm font-bold text-white">Rudrik Hotel PMS</span>
          </div>
        )}
      </div>

      {/* ── CENTER: Command Search & Quick Navigation ── */}
      <div className="flex-1 min-w-0 max-w-md mx-0.5 sm:mx-1 lg:mx-auto flex justify-end sm:justify-center">
        <GlobalSearch />
      </div>

      {/* ── RIGHT: Branch Switcher, Quick Action, Utility Controls & Profile ── */}
      <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
        <PropertySelector variant="topbar" />

        {canCreateBooking && (
          <Link
            href="/bookings/new"
            onMouseEnter={() => {
              router.prefetch("/bookings/new");
              void prefetchRouteData("/bookings", activePropertyId);
            }}
            className="hidden md:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl font-bold text-xs text-[#18080C] bg-[#E6CA8B] hover:bg-[#F0D9A3] transition-colors shrink-0"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">New Booking</span>
          </Link>
        )}

        <div className="flex items-center gap-1 p-0.5 sm:p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
          <AlertSoundController />
          <NotificationsDropdown />
          <span className="hidden sm:inline-flex">
            <ThemeToggle />
          </span>
        </div>

        <ProfileMenu />
      </div>
    </header>
  );
}
