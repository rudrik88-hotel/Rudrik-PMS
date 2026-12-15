"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  navigationConfig,
  isNavItemActive,
  getFilteredNavigation,
  NAV_COLOR_TONES,
} from "@/config/navigation";
import { PropertySelector } from "./property-selector";
import { Avatar } from "@/components/ui/avatar";
import { useAuth } from "@/lib/auth/context";
import { AppLogo } from "@/components/ui/app-logo";
import { prefetchRouteData } from "@/lib/cache/route-loaders";

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
}

export function MobileNav({ open, onClose }: MobileNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { hasPermission, currentRole, isPlatformAdmin, profile, user, currentProperty, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;
  const [navFilter, setNavFilter] = React.useState("");

  const handlePrefetch = React.useCallback(
    (href: string) => {
      router.prefetch(href);
      void prefetchRouteData(href, activePropertyId);
    },
    [router, activePropertyId]
  );

  const userName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Staff Member";
  const userRole =
    currentProperty?.role_name || (currentRole ? currentRole.replace("_", " ") : "Staff");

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

  const prevPathnameRef = React.useRef(pathname);
  const onCloseRef = React.useRef(onClose);
  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  React.useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      onCloseRef.current();
    }
  }, [pathname]);

  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && open) {
        onCloseRef.current();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  React.useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Navigation"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[3px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className="relative flex flex-col w-[290px] max-w-[85vw] h-full border-r border-white/10 text-white shadow-2xl z-10 animate-slide-in-left"
        style={{
          background: "linear-gradient(180deg, #16070B 0%, #210B12 100%)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between h-[var(--topbar-height)] px-4 border-b border-white/[0.07] shrink-0">
          <Link
            href="/dashboard"
            onClick={onClose}
            className="flex items-center gap-2.5 focus:outline-none"
            aria-label="Rudrik Hotel PMS Dashboard"
          >
            <AppLogo variant="dark" size="sm" />
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-2 rounded-lg text-[#B59FA4] hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Quick Filter */}
        <div className="px-3 pt-3 pb-1 shrink-0">
          <div className="relative flex items-center">
            <Search className="h-3.5 w-3.5 text-[#A99398] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={navFilter}
              onChange={(e) => setNavFilter(e.target.value)}
              placeholder="Find a page..."
              aria-label="Filter navigation pages"
              className="w-full h-9.5 pl-8.5 pr-8 text-sm rounded-lg bg-white/[0.06] focus:bg-[#120508] border border-white/[0.09] focus:border-[#E6CA8B]/45 text-white placeholder:text-[#967F84] outline-none"
            />
            {navFilter && (
              <button
                type="button"
                onClick={() => setNavFilter("")}
                className="absolute right-2 p-1 rounded text-[#967F84] hover:text-white"
                aria-label="Clear filter"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Navigation list */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-5 scrollbar-thin">
          {filteredNavigation.map((group) => {
            const groupTone = NAV_COLOR_TONES[group.tone];
            return (
              <div key={group.label} className="space-y-1">
                <div className="flex items-center gap-2 px-2.5 pb-1">
                  <span className={cn("h-1.5 w-1.5 rounded-full opacity-90", groupTone.dot)} />
                  <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#B8A2A6]">
                    {group.label}
                  </p>
                </div>
                {group.items.map((item) => {
                  const active = isNavItemActive(item, pathname);
                  const Icon = item.icon;
                  const tone = NAV_COLOR_TONES[item.tone];

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      onMouseEnter={() => handlePrefetch(item.href)}
                      onFocus={() => handlePrefetch(item.href)}
                      onTouchStart={() => handlePrefetch(item.href)}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2 min-h-[44px] rounded-xl transition-[background-color,color,border-color,transform] duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] relative border",
                        active
                          ? cn(tone.activeRowBg, "text-white")
                          : "border-transparent text-[#D6C7CA] hover:bg-white/[0.05] hover:text-white"
                      )}
                      aria-current={active ? "page" : undefined}
                    >
                      {active && (
                        <span
                          className={cn(
                            "absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full",
                            tone.activeRail
                          )}
                        />
                      )}

                      <span
                        className={cn(
                          "flex items-center justify-center h-7.5 w-7.5 rounded-lg shrink-0",
                          active ? tone.activeIconBox : tone.iconBox
                        )}
                      >
                        <Icon className="h-[17px] w-[17px]" strokeWidth={1.85} />
                      </span>

                      <span
                        className={cn(
                          "flex-1 truncate text-[14px]",
                          active ? "font-bold text-white" : "font-medium"
                        )}
                      >
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Property Selector */}
        <div className="px-3 py-2.5 border-t border-white/[0.07] shrink-0">
          <PropertySelector variant="sidebar" />
        </div>

        {/* User Card */}
        <div className="px-3 py-3 border-t border-white/[0.07] bg-black/20 shrink-0 flex items-center gap-3">
          <Avatar name={userName} size="sm" />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-white truncate leading-tight">
              {userName}
            </p>
            <p className="text-[11px] text-[#E6CA8B]/85 truncate leading-tight mt-0.5">
              {userRole}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
