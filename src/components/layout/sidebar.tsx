"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import {
  navigationConfig,
  isNavItemActive,
  getFilteredNavigation,
  NAV_COLOR_TONES,
} from "@/config/navigation";
import { PropertySelector } from "./property-selector";
import { useAuth } from "@/lib/auth/context";
import { AppLogo } from "@/components/ui/app-logo";
import { prefetchRouteData } from "@/lib/cache/route-loaders";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  className?: string;
}

export function Sidebar({ collapsed, onToggle, className }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { hasPermission, currentRole, isPlatformAdmin, currentProperty, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;

  const [navFilter, setNavFilter] = React.useState("");

  const handlePrefetch = React.useCallback(
    (href: string) => {
      router.prefetch(href);
      void prefetchRouteData(href, activePropertyId);
    },
    [router, activePropertyId]
  );

  const permissionFilteredNavigation = React.useMemo(() => {
    return getFilteredNavigation(navigationConfig, hasPermission, currentRole, authLoading, isPlatformAdmin);
  }, [hasPermission, currentRole, authLoading, isPlatformAdmin]);

  const filteredNavigation = React.useMemo(() => {
    const q = navFilter.trim().toLowerCase();
    if (!q) return permissionFilteredNavigation;

    return permissionFilteredNavigation
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            group.label.toLowerCase().includes(q)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [permissionFilteredNavigation, navFilter]);

  return (
    <aside
      className={cn(
        "hidden lg:flex print:hidden flex-col h-screen fixed left-0 top-0 z-40 overflow-hidden",
        "transition-[width] duration-180 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 select-none",
        collapsed ? "w-[var(--sidebar-collapsed-width)]" : "w-[var(--sidebar-width)]",
        className
      )}
      style={{
        background: "linear-gradient(180deg, #16070B 0%, #210B12 100%)",
        borderRight: "1px solid rgba(230, 202, 139, 0.14)",
      }}
      aria-label="Main navigation"
    >
      {/* ── Brand Header ── */}
      <div
        className={cn(
          "flex items-center h-[var(--topbar-height)] px-4 shrink-0",
          collapsed ? "justify-center px-2" : "justify-between"
        )}
        style={{ borderBottom: "1px solid rgba(255, 255, 255, 0.07)" }}
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6CA8B]/50"
          aria-label="Rudrik Hotel PMS Dashboard"
        >
          <AppLogo variant="dark" size={collapsed ? "sm" : "md"} collapsed={collapsed} />
        </Link>

        {!collapsed && (
          <button
            type="button"
            onClick={onToggle}
            className="flex items-center justify-center h-7 w-7 rounded-lg text-[#B59FA4] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* ── Quick Find Input ── */}
      {!collapsed && (
        <div className="px-3 pt-3 pb-1 shrink-0">
          <div className="relative flex items-center">
            <Search className="h-3.5 w-3.5 text-[#A99398] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={navFilter}
              onChange={(e) => setNavFilter(e.target.value)}
              placeholder="Find a page..."
              aria-label="Filter navigation pages"
              className="w-full h-8.5 pl-8.5 pr-7 text-[12.5px] rounded-lg bg-white/[0.05] hover:bg-white/[0.08] focus:bg-[#120508] border border-white/[0.08] focus:border-[#E6CA8B]/45 text-white placeholder:text-[#967F84] outline-none transition-colors"
            />
            {navFilter && (
              <button
                type="button"
                onClick={() => setNavFilter("")}
                className="absolute right-2 p-0.5 rounded text-[#967F84] hover:text-white cursor-pointer"
                aria-label="Clear page filter"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Navigation List ── */}
      <nav
        className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5"
        style={{ scrollbarWidth: "none" }}
        aria-label="Sidebar navigation"
      >
        {filteredNavigation.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-[#C7B6B9]">No pages match &ldquo;{navFilter}&rdquo;</p>
            <button
              type="button"
              onClick={() => setNavFilter("")}
              className="mt-2 text-[11px] font-semibold text-[#E6CA8B] hover:underline cursor-pointer"
            >
              Show all pages
            </button>
          </div>
        ) : (
          filteredNavigation.map((group) => {
            const groupTone = NAV_COLOR_TONES[group.tone];

            return (
              <div key={group.label} className="space-y-1">
                {!collapsed ? (
                  <div className="flex items-center gap-2 px-2.5 pb-1">
                    <span className={cn("h-1.5 w-1.5 rounded-full opacity-90", groupTone.dot)} />
                    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#B8A2A6]">
                      {group.label}
                    </p>
                  </div>
                ) : (
                  <div className="mx-auto w-6 h-px bg-white/[0.08] my-2" />
                )}

                {group.items.map((item) => {
                  const active = isNavItemActive(item, pathname);
                  const Icon = item.icon;
                  const tone = NAV_COLOR_TONES[item.tone];

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onMouseEnter={() => handlePrefetch(item.href)}
                      onFocus={() => handlePrefetch(item.href)}
                      title={collapsed ? undefined : item.description}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl relative group transition-[background-color,color,border-color,transform] duration-[110ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] border",
                        collapsed ? "justify-center h-10.5 w-10.5 mx-auto" : "px-2.5 h-10",
                        active
                          ? cn(tone.activeRowBg, "text-white")
                          : "border-transparent text-[#D6C7CA] hover:text-white hover:bg-white/[0.05]"
                      )}
                      aria-current={active ? "page" : undefined}
                    >
                      {active && !collapsed && (
                        <span
                          className={cn(
                            "absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full",
                            tone.activeRail
                          )}
                        />
                      )}

                      <span
                        className={cn(
                          "flex items-center justify-center rounded-lg shrink-0 transition-colors",
                          collapsed ? "h-8 w-8" : "h-7 w-7",
                          active ? tone.activeIconBox : tone.iconBox
                        )}
                      >
                        <Icon className="h-[16px] w-[16px]" strokeWidth={1.85} />
                      </span>

                      {!collapsed && (
                        <span
                          className={cn(
                            "flex-1 truncate text-[13.5px]",
                            active ? "font-bold text-white" : "font-medium"
                          )}
                        >
                          {item.label}
                        </span>
                      )}

                      {!collapsed && item.badge != null && item.badge > 0 && (
                        <span className="flex items-center justify-center h-[18px] min-w-[18px] px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                          {item.badge}
                        </span>
                      )}

                      {collapsed && (
                        <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-[#1B090E] border border-white/15 text-white rounded-lg shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-150 z-50">
                          <p className="text-xs font-semibold text-white">{item.label}</p>
                          <p className="text-[10.5px] text-[#B9A4A8]">{item.description}</p>
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })
        )}
      </nav>

      {/* ── Footer: Property Switcher & Expand Toggle ── */}
      <div
        className="px-2.5 py-2.5 shrink-0 space-y-2"
        style={{ borderTop: "1px solid rgba(255, 255, 255, 0.07)" }}
      >
        <PropertySelector variant="sidebar" collapsed={collapsed} />

        {collapsed && (
          <button
            type="button"
            onClick={onToggle}
            className="flex items-center justify-center w-full h-8 rounded-lg text-[#B59FA4] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </aside>
  );
}
