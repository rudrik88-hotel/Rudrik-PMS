"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { MobileNav } from "./mobile-nav";
import { ContentContainer } from "@/components/shared/content-container";
import { RouteTransitionStage } from "./route-transition-stage";
import {
  OperationalAlertProvider,
  OperationalAlertOverlay,
} from "@/components/operational-alerts";
import { useAuth } from "@/lib/auth/context";
import type { PermissionKey } from "@/lib/auth/permissions";
import { schedulePropertyWarmup } from "@/lib/cache/route-loaders";

interface AppShellProps {
  children: React.ReactNode;
  contentWidth?: "default" | "wide" | "narrow";
}

export function AppShell({ children, contentWidth = "default" }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { currentProperty, currentRole, hasPermission } = useAuth();
  const activePropertyId = currentProperty?.property_id;

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [isLargeScreen, setIsLargeScreen] = React.useState(true);

  // Background cache warm-up for active property so table pages render immediately on navigation
  React.useEffect(() => {
    if (!activePropertyId) return;
    return schedulePropertyWarmup({
      propertyId: activePropertyId,
      currentPath: pathname,
      roleCode: currentRole,
      hasPermission: (perm) => hasPermission(perm as PermissionKey),
      prefetchRouter: (href) => router.prefetch(href),
    });
  }, [activePropertyId, pathname, currentRole, hasPermission, router]);

  // Track viewport size for correct topbar offset (debounced — old version
  // setState on every resize pixel, thrashing mobile rotate/scroll)
  React.useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const checkScreen = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => setIsLargeScreen(window.innerWidth >= 1024), 150);
    };
    setIsLargeScreen(window.innerWidth >= 1024);
    window.addEventListener("resize", checkScreen, { passive: true });
    return () => {
      if (t) clearTimeout(t);
      window.removeEventListener("resize", checkScreen);
    };
  }, []);

  const currentSidebarWidth = isLargeScreen
    ? collapsed
      ? "var(--sidebar-collapsed-width)"
      : "var(--sidebar-width)"
    : "0px";

  return (
    <OperationalAlertProvider>
      <div
        className="min-h-screen bg-[var(--background)] flex flex-col"
        style={
          {
            "--topbar-left-offset": currentSidebarWidth,
            backgroundImage:
              "radial-gradient(circle at 18% 0%, rgba(197, 155, 78, 0.11) 0%, transparent 42%), radial-gradient(circle at 92% 14%, rgba(136, 19, 38, 0.06) 0%, transparent 38%)",
          } as React.CSSProperties
        }
      >
        {/* Global Operational Alert Overlay (Buzzer & Modal) */}
        <OperationalAlertOverlay />

        {/* Desktop Permanent Sidebar */}
        <Sidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((prev) => !prev)}
        />

        {/* Mobile / Tablet Off-canvas Drawer Navigation */}
        <MobileNav
          open={mobileNavOpen}
          onClose={() => setMobileNavOpen(false)}
        />

        {/* Persistent Topbar */}
        <Topbar
          sidebarCollapsed={collapsed}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        {/* Main Content Area */}
        <main
          className={cn(
            "flex-1 pt-[var(--topbar-height)] transition-[margin-left] duration-180 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isLargeScreen
              ? collapsed
                ? "ml-[var(--sidebar-collapsed-width)]"
                : "ml-[var(--sidebar-width)]"
              : "ml-0"
          )}
        >
          <div className="p-4 sm:p-6 lg:p-8">
            <ContentContainer width={contentWidth}>
              <RouteTransitionStage>{children}</RouteTransitionStage>
            </ContentContainer>
          </div>
        </main>
      </div>
    </OperationalAlertProvider>
  );
}
