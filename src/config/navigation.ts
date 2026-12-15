import {
  LayoutGrid,
  ClipboardList,
  UserCircle2,
  ConciergeBell,
  CalendarRange,
  BedDouble,
  BadgeIndianRupee,
  Users,
  BellRing,
  Boxes,
  QrCode,
  Utensils,
  Flame,
  SlidersHorizontal,
  BookOpenText,
  ReceiptIndianRupee,
  WalletCards,
  UsersRound,
  CalendarCheck2,
  BarChart3,
  Settings2,
  ShieldAlert,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PermissionKey } from "@/lib/auth/permissions";

// ============================================================
// NAVIGATION CONFIG — Rudrik Hotel PMS
// Crisp architectural icons paired with distinct, balanced
// per-page color accents for clear visual recognition.
// ============================================================

export type NavColorTone =
  | "gold"
  | "emerald"
  | "sky"
  | "violet"
  | "rose"
  | "amber"
  | "teal"
  | "indigo";

export interface NavToneStyle {
  iconBox: string;
  activeIconBox: string;
  activeRowBg: string;
  activeRail: string;
  dot: string;
}

export const NAV_COLOR_TONES: Record<NavColorTone, NavToneStyle> = {
  gold: {
    iconBox: "bg-[#E6CA8B]/12 text-[#E6CA8B] group-hover:bg-[#E6CA8B]/20",
    activeIconBox: "bg-[#E6CA8B]/24 text-[#F6E3B4] border border-[#E6CA8B]/35",
    activeRowBg: "bg-gradient-to-r from-[#E6CA8B]/18 via-[#E6CA8B]/8 to-transparent border-[#E6CA8B]/25",
    activeRail: "bg-[#E6CA8B]",
    dot: "bg-[#E6CA8B]",
  },
  emerald: {
    iconBox: "bg-emerald-400/12 text-emerald-300 group-hover:bg-emerald-400/20",
    activeIconBox: "bg-emerald-400/24 text-emerald-200 border border-emerald-400/35",
    activeRowBg: "bg-gradient-to-r from-emerald-500/20 via-emerald-500/8 to-transparent border-emerald-400/25",
    activeRail: "bg-emerald-400",
    dot: "bg-emerald-400",
  },
  sky: {
    iconBox: "bg-sky-400/12 text-sky-300 group-hover:bg-sky-400/20",
    activeIconBox: "bg-sky-400/24 text-sky-200 border border-sky-400/35",
    activeRowBg: "bg-gradient-to-r from-sky-500/20 via-sky-500/8 to-transparent border-sky-400/25",
    activeRail: "bg-sky-400",
    dot: "bg-sky-400",
  },
  violet: {
    iconBox: "bg-violet-400/12 text-violet-300 group-hover:bg-violet-400/20",
    activeIconBox: "bg-violet-400/24 text-violet-200 border border-violet-400/35",
    activeRowBg: "bg-gradient-to-r from-violet-500/20 via-violet-500/8 to-transparent border-violet-400/25",
    activeRail: "bg-violet-400",
    dot: "bg-violet-400",
  },
  rose: {
    iconBox: "bg-rose-400/12 text-rose-300 group-hover:bg-rose-400/20",
    activeIconBox: "bg-rose-400/24 text-rose-200 border border-rose-400/35",
    activeRowBg: "bg-gradient-to-r from-rose-500/22 via-rose-500/8 to-transparent border-rose-400/25",
    activeRail: "bg-rose-400",
    dot: "bg-rose-400",
  },
  amber: {
    iconBox: "bg-amber-400/12 text-amber-300 group-hover:bg-amber-400/20",
    activeIconBox: "bg-amber-400/24 text-amber-200 border border-amber-400/35",
    activeRowBg: "bg-gradient-to-r from-amber-500/20 via-amber-500/8 to-transparent border-amber-400/25",
    activeRail: "bg-amber-400",
    dot: "bg-amber-400",
  },
  teal: {
    iconBox: "bg-teal-400/12 text-teal-300 group-hover:bg-teal-400/20",
    activeIconBox: "bg-teal-400/24 text-teal-200 border border-teal-400/35",
    activeRowBg: "bg-gradient-to-r from-teal-500/20 via-teal-500/8 to-transparent border-teal-400/25",
    activeRail: "bg-teal-400",
    dot: "bg-teal-400",
  },
  indigo: {
    iconBox: "bg-indigo-400/12 text-indigo-300 group-hover:bg-indigo-400/20",
    activeIconBox: "bg-indigo-400/24 text-indigo-200 border border-indigo-400/35",
    activeRowBg: "bg-gradient-to-r from-indigo-500/20 via-indigo-500/8 to-transparent border-indigo-400/25",
    activeRail: "bg-indigo-400",
    dot: "bg-indigo-400",
  },
};

export interface NavItem {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  tone: NavColorTone;
  badge?: number;
  matchPaths?: string[];
  permission?: PermissionKey;
  superAdminOnly?: boolean;
}

export interface NavGroup {
  label: string;
  tone: NavColorTone;
  superAdminOnly?: boolean;
  items: NavItem[];
}

export const navigationConfig: NavGroup[] = [
  {
    label: "Daily Overview",
    tone: "gold",
    items: [
      {
        label: "Dashboard",
        description: "Today's overview & quick tasks",
        href: "/dashboard",
        icon: LayoutGrid,
        tone: "gold",
        permission: "dashboard.view",
      },
      {
        label: "My Operational Work",
        description: "Assigned duties & shift checklist",
        href: "/staff/my-work",
        icon: ClipboardList,
        tone: "teal",
      },
      {
        label: "My Profile",
        description: "Attendance log & account details",
        href: "/staff/profile",
        icon: UserCircle2,
        tone: "indigo",
      },
    ],
  },
  {
    label: "Stays & Front Office",
    tone: "sky",
    items: [
      {
        label: "Front Desk",
        description: "Check-ins, check-outs & walk-ins",
        href: "/front-desk",
        icon: ConciergeBell,
        tone: "emerald",
        permission: "front_desk.view",
      },
      {
        label: "Bookings",
        description: "Reservations & stay calendar",
        href: "/bookings",
        icon: CalendarRange,
        tone: "sky",
        matchPaths: ["/bookings/calendar", "/bookings/new"],
        permission: "bookings.view",
      },
      {
        label: "Rooms",
        description: "Room status & availability",
        href: "/rooms",
        icon: BedDouble,
        tone: "violet",
        matchPaths: ["/rooms/calendar", "/rooms/floor-view", "/rooms/types", "/rooms/floors"],
        permission: "rooms.view",
      },
      {
        label: "Room Pricing",
        description: "Date-wise & seasonal room rates",
        href: "/rooms/pricing",
        icon: BadgeIndianRupee,
        tone: "amber",
        permission: "rooms.view",
      },
      {
        label: "Guests",
        description: "Guest directory & stay history",
        href: "/guests",
        icon: Users,
        tone: "indigo",
        permission: "guests.view",
      },
    ],
  },
  {
    label: "Room Care & Services",
    tone: "emerald",
    items: [
      {
        label: "Guest Requests",
        description: "All QR requests: housekeeping, repairs & concierge",
        href: "/guest-requests",
        icon: BellRing,
        tone: "rose",
        matchPaths: ["/guest-requests"],
        permission: "guest_requests.view",
      },
      {
        label: "Inventory",
        description: "Stock, supplies & room issues",
        href: "/inventory",
        icon: Boxes,
        tone: "teal",
        permission: "inventory.view",
      },
      {
        label: "QR Services",
        description: "Room QR codes & guest portal",
        href: "/qr-services",
        icon: QrCode,
        tone: "violet",
        matchPaths: [
          "/qr-services/rooms",
          "/qr-services/tables",
          "/qr-services/requests",
          "/qr-services/dining",
        ],
        permission: "qr_services.view",
      },
    ],
  },
  {
    label: "Dining & Kitchen",
    tone: "rose",
    items: [
      {
        label: "POS (Billing)",
        description: "Food orders & restaurant tables",
        href: "/pos",
        icon: Utensils,
        tone: "rose",
        matchPaths: ["/restaurant/tables", "/restaurant/orders"],
        permission: "pos.view",
      },
      {
        label: "Kitchen (KDS)",
        description: "Live kitchen order queue",
        href: "/kitchen",
        icon: Flame,
        tone: "amber",
        matchPaths: ["/kitchen", "/restaurant/kds"],
        permission: "kitchen.view",
      },
      {
        label: "POS Configuration",
        description: "POS sections, tables & items",
        href: "/pos-configuration",
        icon: SlidersHorizontal,
        tone: "sky",
        permission: "pos.config",
      },
      {
        label: "Menu Configuration",
        description: "Dishes, categories & prices",
        href: "/menu-configuration",
        icon: BookOpenText,
        tone: "teal",
        permission: "menu.config",
      },
    ],
  },
  {
    label: "Finance, Team & Setup",
    tone: "amber",
    items: [
      {
        label: "Billing",
        description: "Folios, payments & GST invoices",
        href: "/billing",
        icon: ReceiptIndianRupee,
        tone: "emerald",
        matchPaths: ["/billing/folios", "/billing/invoices", "/billing/payments"],
        permission: "billing.view",
      },
      {
        label: "Expenses",
        description: "Hotel costs, bills & vendors",
        href: "/expenses",
        icon: WalletCards,
        tone: "amber",
        permission: "expenses.view",
      },
      {
        label: "Staff",
        description: "Team directory, attendance & roles",
        href: "/staff",
        icon: UsersRound,
        tone: "indigo",
        permission: "staff.view",
      },
      {
        label: "Attendance",
        description: "Daily calendar roll call & staff ledger",
        href: "/staff/attendance",
        icon: CalendarCheck2,
        tone: "emerald",
        permission: "attendance.view",
      },
      {
        label: "Reports",
        description: "Revenue, occupancy & insights",
        href: "/reports",
        icon: BarChart3,
        tone: "sky",
        permission: "reports.view",
      },
      {
        label: "Settings",
        description: "Aiosell sync, branches & rules",
        href: "/settings",
        icon: Settings2,
        tone: "gold",
        permission: "settings.view",
      },
    ],
  },
  {
    label: "Platform Admin",
    tone: "rose",
    superAdminOnly: true,
    items: [
      {
        label: "Hotels & Owners",
        description: "Create hotels, owner accounts & platform profiles",
        href: "/admin",
        icon: ShieldAlert,
        tone: "rose",
        superAdminOnly: true,
      },
    ],
  },
];

/**
 * Determines if a nav item is active given the current pathname.
 * Uses longest-specific path semantics so `/staff/my-work` does not highlight `/staff`.
 */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (pathname === item.href) return true;
  if (item.matchPaths?.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return true;
  }
  if (
    item.href === "/staff" &&
    (pathname.startsWith("/staff/my-work") ||
      pathname.startsWith("/staff/profile") ||
      pathname.startsWith("/staff/attendance"))
  ) {
    return false;
  }
  if (item.href === "/rooms" && pathname.startsWith("/rooms/pricing")) {
    return false;
  }
  if (pathname.startsWith(item.href + "/")) return true;
  return false;
}

/**
 * Resolves the active navigation group & item for Topbar page indicator & breadcrumbs.
 */
export function findActiveNavContext(
  pathname: string
): { group: NavGroup; item: NavItem; subPageLabel?: string } | null {
  for (const group of navigationConfig) {
    for (const item of group.items) {
      if (isNavItemActive(item, pathname)) {
        let subPageLabel: string | undefined;
        if (pathname !== item.href) {
          if (pathname.startsWith("/bookings/new")) subPageLabel = "New Booking";
          else if (pathname.startsWith("/bookings/calendar")) subPageLabel = "Calendar View";
          else if (pathname.startsWith("/guests/new")) subPageLabel = "Add Guest";
          else if (pathname.startsWith("/billing/folios")) subPageLabel = "Guest Folios";
          else if (pathname.startsWith("/billing/invoices")) subPageLabel = "Tax Invoices";
          else if (pathname.startsWith("/billing/payments")) subPageLabel = "Payments Ledger";
          else if (pathname.startsWith("/restaurant/tables")) subPageLabel = "Dining Tables";
          else if (pathname.startsWith("/restaurant/orders")) subPageLabel = "Orders Ledger";
          else if (pathname.startsWith("/restaurant/kds")) subPageLabel = "Kitchen Display";
          else if (pathname.startsWith("/reports/")) {
            const slug = pathname.replace("/reports/", "").split("/")[0];
            subPageLabel = slug
              ? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
              : undefined;
          }
        }
        return { group, item, subPageLabel };
      }
    }
  }
  return null;
}

/**
 * Filters the navigation tree based on the user's role and resolved permission set.
 */
export function getFilteredNavigation(
  groups: NavGroup[],
  hasPermissionFn: (key: PermissionKey) => boolean,
  roleCode?: string | null,
  isLoading?: boolean,
  isPlatformAdmin?: boolean
): NavGroup[] {
  const isSuperAdmin = Boolean(isPlatformAdmin || roleCode === "SUPER_ADMIN");

  if (isSuperAdmin) {
    return groups;
  }

  const nonAdminGroups = groups.filter((group) => !group.superAdminOnly);

  if ((isLoading && !roleCode) || roleCode === "HOTEL_OWNER") {
    return nonAdminGroups.map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.superAdminOnly),
    }));
  }

  const filtered: NavGroup[] = [];

  for (const group of nonAdminGroups) {
    const visibleItems = group.items.filter((item) => {
      if (item.superAdminOnly) return false;
      if (!item.permission) return true;
      return hasPermissionFn(item.permission);
    });

    if (visibleItems.length > 0) {
      filtered.push({
        ...group,
        items: visibleItems,
      });
    }
  }

  return filtered;
}
