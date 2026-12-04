"use client";

import * as React from "react";
import Link from "next/link";
import {
  Search,
  RotateCcw,
  Clock,
  Eye,
  Sparkles,
  Wrench,
  Utensils,
  BedDouble,
  Car,
  Shirt,
  Flower2,
  Compass,
  BellRing,
  Inbox,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  User,
  LayoutGrid,
  List,
  Flame,
  Check,
  Play,
  X,
  Layers,
  Zap,
  ShieldCheck,
  Tag,
  Crown,
} from "lucide-react";
import {
  StaffGuestServiceRequest,
  ServiceRequestStatus,
} from "@/lib/guest-services/types";
import { Button } from "@/components/ui/button";
import { AssignRequestModal } from "./assign-request-modal";
import { StatusActionModal, StatusActionType } from "./status-action-modal";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/context";

interface GuestRequestsBoardProps {
  propertyId: string;
  requests: StaffGuestServiceRequest[];
  staffMembers: {
    id: string;
    full_name: string;
    email: string;
    department_code?: string;
    department_name?: string;
    designation?: string;
  }[];
  onRefresh: () => void;
  hideTopKpiGrid?: boolean;
  initialCategory?: string;
  initialGroup?: string;
}

type ServiceGroupId = "ALL" | "ROOM" | "ASSISTANCE" | "EXPERIENCE";
type BillingTier = "ALL" | "COMPLIMENTARY" | "PAID";
type StatusTabId = "ALL" | "SUBMITTED" | "IN_PROGRESS" | "COMPLETED" | "MY_WORK";

interface CategoryConfig {
  id: string;
  label: string;
  shortLabel: string;
  group: Exclude<ServiceGroupId, "ALL">;
  isPaid: boolean;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
  idleIconClass: string;
  badgeColor: string;
}

const REQUEST_GROUPS: {
  id: ServiceGroupId;
  label: string;
  activeClass: string;
}[] = [
  {
    id: "ALL",
    label: "All QR Requests",
    activeClass: "bg-[#881326] text-white shadow-sm shadow-black/15",
  },
  {
    id: "ROOM",
    label: "Room & Comfort",
    activeClass: "bg-emerald-600 text-white shadow-sm shadow-emerald-900/20",
  },
  {
    id: "ASSISTANCE",
    label: "Concierge & Front Desk",
    activeClass: "bg-sky-600 text-white shadow-sm shadow-sky-900/20",
  },
  {
    id: "EXPERIENCE",
    label: "Wellness & Amenities",
    activeClass: "bg-amber-600 text-white shadow-sm shadow-amber-900/20",
  },
];

const REQUEST_CATEGORIES: CategoryConfig[] = [
  {
    id: "HOUSEKEEPING",
    label: "Housekeeping",
    shortLabel: "Housekeeping",
    group: "ROOM",
    isPaid: false,
    icon: Sparkles,
    activeClass: "bg-emerald-600 text-white border-emerald-600 shadow-sm",
    idleIconClass: "text-emerald-600",
    badgeColor: "text-emerald-700 bg-emerald-500/12 border-emerald-500/30",
  },
  {
    id: "MAINTENANCE",
    label: "Maintenance & Repairs",
    shortLabel: "Maintenance",
    group: "ROOM",
    isPaid: false,
    icon: Wrench,
    activeClass: "bg-amber-600 text-white border-amber-600 shadow-sm",
    idleIconClass: "text-amber-600",
    badgeColor: "text-amber-700 bg-amber-500/12 border-amber-500/30",
  },
  {
    id: "LAUNDRY",
    label: "Laundry & Valet",
    shortLabel: "Laundry",
    group: "ROOM",
    isPaid: true,
    icon: Shirt,
    activeClass: "bg-violet-600 text-white border-violet-600 shadow-sm",
    idleIconClass: "text-violet-600",
    badgeColor: "text-violet-700 bg-violet-500/12 border-violet-500/30",
  },
  {
    id: "FRONT_DESK",
    label: "Front Desk & Reception",
    shortLabel: "Front Desk",
    group: "ASSISTANCE",
    isPaid: false,
    icon: BedDouble,
    activeClass: "bg-sky-600 text-white border-sky-600 shadow-sm",
    idleIconClass: "text-sky-600",
    badgeColor: "text-sky-700 bg-sky-500/12 border-sky-500/30",
  },
  {
    id: "CONCIERGE",
    label: "Concierge & Tours",
    shortLabel: "Concierge",
    group: "ASSISTANCE",
    isPaid: false,
    icon: Compass,
    activeClass: "bg-indigo-600 text-white border-indigo-600 shadow-sm",
    idleIconClass: "text-indigo-600",
    badgeColor: "text-indigo-700 bg-indigo-500/12 border-indigo-500/30",
  },
  {
    id: "TRANSPORT",
    label: "Chauffeur & Transfers",
    shortLabel: "Transport",
    group: "ASSISTANCE",
    isPaid: true,
    icon: Car,
    activeClass: "bg-teal-600 text-white border-teal-600 shadow-sm",
    idleIconClass: "text-teal-600",
    badgeColor: "text-teal-700 bg-teal-500/12 border-teal-500/30",
  },
  {
    id: "ROOM_SERVICE",
    label: "In-Room Dining Extras",
    shortLabel: "In-Room Dining",
    group: "EXPERIENCE",
    isPaid: false,
    icon: Utensils,
    activeClass: "bg-rose-600 text-white border-rose-600 shadow-sm",
    idleIconClass: "text-rose-600",
    badgeColor: "text-rose-700 bg-rose-500/12 border-rose-500/30",
  },
  {
    id: "SPA",
    label: "Spa & Wellness",
    shortLabel: "Spa & Wellness",
    group: "EXPERIENCE",
    isPaid: true,
    icon: Flower2,
    activeClass: "bg-pink-600 text-white border-pink-600 shadow-sm",
    idleIconClass: "text-pink-600",
    badgeColor: "text-pink-700 bg-pink-500/12 border-pink-500/30",
  },
  {
    id: "OTHER",
    label: "Bespoke & Upgrades",
    shortLabel: "Bespoke / Other",
    group: "EXPERIENCE",
    isPaid: true,
    icon: Crown,
    activeClass: "bg-[#881326] text-white border-[#881326] shadow-sm",
    idleIconClass: "text-[#881326]",
    badgeColor: "text-[#881326] bg-[#881326]/10 border-[#881326]/25",
  },
];

const CATEGORY_MAP = new Map<string, CategoryConfig>(
  REQUEST_CATEGORIES.map((c) => [c.id, c])
);

function normalizeCategoryId(raw?: string | null): string {
  const upper = (raw || "OTHER").toUpperCase();
  if (upper === "FOOD" || upper === "DINING") return "ROOM_SERVICE";
  if (CATEGORY_MAP.has(upper)) return upper;
  return "OTHER";
}

function getCategoryMeta(raw?: string | null): CategoryConfig {
  const id = normalizeCategoryId(raw);
  return (
    CATEGORY_MAP.get(id) ?? {
      id: "OTHER",
      label: raw || "Service",
      shortLabel: raw || "Service",
      group: "EXPERIENCE",
      isPaid: false,
      icon: BellRing,
      activeClass: "bg-[#881326] text-white border-[#881326] shadow-sm",
      idleIconClass: "text-slate-600",
      badgeColor: "text-slate-700 bg-slate-500/10 border-slate-500/30",
    }
  );
}

function getRelativeTime(dateStr: string): string {
  try {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  } catch {
    return "";
  }
}

export function GuestRequestsBoard({
  propertyId,
  requests,
  staffMembers,
  onRefresh,
  hideTopKpiGrid = false,
  initialCategory,
  initialGroup,
}: GuestRequestsBoardProps) {
  const { user, profile } = useAuth();
  const currentUserId = user?.id;
  const currentProfileId = profile?.id;

  const resolvedInitCategory = React.useMemo(() => {
    if (!initialCategory) return "ALL";
    const normalized = normalizeCategoryId(initialCategory);
    return CATEGORY_MAP.has(normalized) ? normalized : "ALL";
  }, [initialCategory]);

  const resolvedInitGroup = React.useMemo<ServiceGroupId>(() => {
    if (resolvedInitCategory !== "ALL") {
      return CATEGORY_MAP.get(resolvedInitCategory)?.group ?? "ALL";
    }
    if (initialGroup && ["ALL", "ROOM", "ASSISTANCE", "EXPERIENCE"].includes(initialGroup)) {
      return initialGroup as ServiceGroupId;
    }
    return "ALL";
  }, [initialGroup, resolvedInitCategory]);

  const [search, setSearch] = React.useState("");
  const [selectedGroup, setSelectedGroup] = React.useState<ServiceGroupId>(resolvedInitGroup);
  const [selectedCategory, setSelectedCategory] = React.useState<string>(resolvedInitCategory);
  const [billingTier, setBillingTier] = React.useState<BillingTier>("ALL");
  const [selectedStatusTab, setSelectedStatusTab] = React.useState<StatusTabId>("ALL");
  const [selectedPriority, setSelectedPriority] = React.useState("ALL");
  const [selectedAssignee, setSelectedAssignee] = React.useState("ALL");
  const [viewMode, setViewMode] = React.useState<"table" | "grid">("table");
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const [prevInitKey, setPrevInitKey] = React.useState(`${resolvedInitGroup}:${resolvedInitCategory}`);
  const currentInitKey = `${resolvedInitGroup}:${resolvedInitCategory}`;
  if (currentInitKey !== prevInitKey) {
    setPrevInitKey(currentInitKey);
    setSelectedGroup(resolvedInitGroup);
    setSelectedCategory(resolvedInitCategory);
  }

  // Modal States
  const [assignTarget, setAssignTarget] =
    React.useState<StaffGuestServiceRequest | null>(null);
  const [actionTarget, setActionTarget] = React.useState<{
    request: StaffGuestServiceRequest;
    type: StatusActionType;
  } | null>(null);

  const handleRefreshClick = () => {
    setIsRefreshing(true);
    onRefresh();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  // Status KPI counts
  const totalCount = requests.length;
  const submittedCount = requests.filter((r) => r.status === "SUBMITTED").length;
  const inProgressCount = requests.filter(
    (r) =>
      r.status === "IN_PROGRESS" ||
      r.status === "ASSIGNED" ||
      r.status === "ACKNOWLEDGED"
  ).length;
  const completedCount = requests.filter((r) => r.status === "COMPLETED").length;
  const myWorkCount = requests.filter(
    (r) =>
      (currentUserId && r.assigned_to === currentUserId) ||
      (currentProfileId && r.assigned_to === currentProfileId)
  ).length;

  // Group & category counts aligned with Customer Services portal
  const categoryCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    const groupCounts: Record<ServiceGroupId, number> = {
      ALL: requests.length,
      ROOM: 0,
      ASSISTANCE: 0,
      EXPERIENCE: 0,
    };
    let complimentary = 0;
    let paid = 0;

    for (const r of requests) {
      const norm = normalizeCategoryId(r.category);
      counts.set(norm, (counts.get(norm) ?? 0) + 1);
      const cfg = CATEGORY_MAP.get(norm);
      if (cfg) {
        groupCounts[cfg.group] += 1;
        if (cfg.isPaid) paid += 1;
        else complimentary += 1;
      }
    }

    return { counts, groupCounts, complimentary, paid };
  }, [requests]);

  const visibleCategoryPills = React.useMemo(() => {
    return REQUEST_CATEGORIES.filter((cat) => {
      if (selectedGroup !== "ALL" && cat.group !== selectedGroup) return false;
      if (billingTier === "COMPLIMENTARY" && cat.isPaid) return false;
      if (billingTier === "PAID" && !cat.isPaid) return false;
      return true;
    });
  }, [selectedGroup, billingTier]);

  const handleSelectGroup = (groupId: ServiceGroupId) => {
    setSelectedGroup(groupId);
    if (selectedCategory !== "ALL" && groupId !== "ALL") {
      const cat = CATEGORY_MAP.get(selectedCategory);
      if (cat && cat.group !== groupId) {
        setSelectedCategory("ALL");
      }
    } else if (groupId === "ALL") {
      setSelectedCategory("ALL");
    }
  };

  const handleSelectCategory = (categoryId: string) => {
    if (categoryId === "ALL") {
      setSelectedCategory("ALL");
      return;
    }
    setSelectedCategory((prev) => (prev === categoryId ? "ALL" : categoryId));
  };

  const handleSelectTier = (tier: BillingTier) => {
    setBillingTier(tier);
    if (selectedCategory !== "ALL" && tier !== "ALL") {
      const cat = CATEGORY_MAP.get(selectedCategory);
      if (cat && ((tier === "PAID" && !cat.isPaid) || (tier === "COMPLIMENTARY" && cat.isPaid))) {
        setSelectedCategory("ALL");
      }
    }
  };

  // Filtered requests
  const filtered = React.useMemo(() => {
    return requests.filter((r) => {
      // 1. Status / Segment Tab
      if (selectedStatusTab === "SUBMITTED") {
        if (r.status !== "SUBMITTED") return false;
      } else if (selectedStatusTab === "IN_PROGRESS") {
        if (
          r.status !== "IN_PROGRESS" &&
          r.status !== "ASSIGNED" &&
          r.status !== "ACKNOWLEDGED"
        ) {
          return false;
        }
      } else if (selectedStatusTab === "COMPLETED") {
        if (r.status !== "COMPLETED") return false;
      } else if (selectedStatusTab === "MY_WORK") {
        if (r.assigned_to !== currentUserId && r.assigned_to !== currentProfileId) {
          return false;
        }
      }

      const normCat = normalizeCategoryId(r.category);
      const catMeta = CATEGORY_MAP.get(normCat);

      // 2. Service Group Filter (Customer section structure)
      if (selectedGroup !== "ALL" && catMeta?.group !== selectedGroup) {
        return false;
      }

      // 3. Billing Tier Filter (Complimentary vs Chargeable)
      if (billingTier === "COMPLIMENTARY" && catMeta?.isPaid) {
        return false;
      }
      if (billingTier === "PAID" && !catMeta?.isPaid) {
        return false;
      }

      // 4. Specific Category Filter
      if (selectedCategory !== "ALL" && normCat !== selectedCategory) {
        return false;
      }

      // 5. Priority Filter (handles MEDIUM & legacy NORMAL)
      if (selectedPriority !== "ALL") {
        const reqPriority = String(r.priority || "").toUpperCase();
        if (selectedPriority === "MEDIUM") {
          if (reqPriority !== "MEDIUM" && reqPriority !== "NORMAL") return false;
        } else if (reqPriority !== selectedPriority) {
          return false;
        }
      }

      // 6. Assignee Filter
      if (selectedAssignee === "UNASSIGNED") {
        if (r.assigned_to) return false;
      } else if (selectedAssignee === "MY_WORK") {
        if (r.assigned_to !== currentUserId && r.assigned_to !== currentProfileId) {
          return false;
        }
      } else if (selectedAssignee !== "ALL") {
        if (r.assigned_to !== selectedAssignee) return false;
      }

      // 7. Text Search
      if (search.trim().length > 0) {
        const s = search.toLowerCase().trim();
        const room = (r.room?.room_number || "").toLowerCase();
        const guest = `${r.guest?.first_name || ""} ${r.guest?.last_name || ""}`.toLowerCase();
        const title = (r.title || "").toLowerCase();
        const desc = (r.description || "").toLowerCase();
        const id = (r.id || "").toLowerCase();
        const staff = (r.assigned_staff?.full_name || "").toLowerCase();
        if (
          !room.includes(s) &&
          !guest.includes(s) &&
          !title.includes(s) &&
          !desc.includes(s) &&
          !id.includes(s) &&
          !staff.includes(s)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    requests,
    selectedStatusTab,
    selectedGroup,
    billingTier,
    selectedCategory,
    selectedPriority,
    selectedAssignee,
    search,
    currentUserId,
    currentProfileId,
  ]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    selectedGroup !== "ALL" ||
    billingTier !== "ALL" ||
    selectedCategory !== "ALL" ||
    selectedPriority !== "ALL" ||
    selectedAssignee !== "ALL" ||
    selectedStatusTab !== "ALL";

  const handleResetFilters = () => {
    setSearch("");
    setSelectedGroup("ALL");
    setBillingTier("ALL");
    setSelectedCategory("ALL");
    setSelectedPriority("ALL");
    setSelectedAssignee("ALL");
    setSelectedStatusTab("ALL");
  };

  const getPriorityBadge = (p: string) => {
    switch (p?.toUpperCase()) {
      case "URGENT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black uppercase tracking-wider bg-rose-500/15 text-rose-600 border border-rose-500/30 shadow-xs animate-pulse">
            <Flame className="w-3 h-3 text-rose-600 fill-rose-500" />
            URGENT
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 shadow-2xs">
            <Zap className="w-3 h-3 text-amber-600 dark:text-amber-400" />
            HIGH
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200">
            LOW
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20">
            NORMAL
          </span>
        );
    }
  };

  const getStatusBadge = (s: ServiceRequestStatus) => {
    switch (s) {
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-xs" />
            Completed
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-ping" />
            In Progress
          </span>
        );
      case "ASSIGNED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            Assigned
          </span>
        );
      case "ACKNOWLEDGED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Acknowledged
          </span>
        );
      case "CANCELLED":
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
            {s}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md animate-pulse">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            New Submission
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* ── 1. WORKFLOW STATUS KPI CAPSULES ── */}
      {!hideTopKpiGrid && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
          {[
            {
              id: "ALL" as const,
              label: "All Requests",
              count: totalCount,
              sub: "Total Volume",
              icon: Inbox,
              ring: "border-[#881326]/40 bg-[#881326]/5 shadow-[#881326]/10",
              iconBg: "bg-[#881326]/12 text-[#881326] dark:text-[#E6CA8B]",
            },
            {
              id: "SUBMITTED" as const,
              label: "Needs Triage",
              count: submittedCount,
              sub: submittedCount > 0 ? "Requires Staff" : "All Handled",
              icon: AlertTriangle,
              highlight: submittedCount > 0,
              ring: "border-amber-500/50 bg-amber-500/10 shadow-amber-500/15",
              iconBg: "bg-amber-500/20 text-amber-600 dark:text-amber-400",
            },
            {
              id: "IN_PROGRESS" as const,
              label: "In Dispatch",
              count: inProgressCount,
              sub: "Active Fulfillment",
              icon: Clock,
              ring: "border-red-500/40 bg-red-500/5 shadow-red-500/10",
              iconBg: "bg-red-500/15 text-red-600 dark:text-red-400",
            },
            {
              id: "COMPLETED" as const,
              label: "Completed",
              count: completedCount,
              sub: "Successfully Served",
              icon: CheckCircle2,
              ring: "border-emerald-500/40 bg-emerald-500/5 shadow-emerald-500/10",
              iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
            },
            {
              id: "MY_WORK" as const,
              label: "My Assigned",
              count: myWorkCount,
              sub: "Direct Tasks",
              icon: UserCheck,
              ring: "border-[#C59B4E]/45 bg-[#C59B4E]/10 shadow-[#C59B4E]/10",
              iconBg: "bg-[#C59B4E]/15 text-[#881326] dark:text-[#E6CA8B]",
            },
          ].map((item) => {
            const Icon = item.icon;
            const isSelected = selectedStatusTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setSelectedStatusTab(isSelected && item.id !== "ALL" ? "ALL" : item.id)
                }
                className={cn(
                  "relative flex items-center justify-between p-3 rounded-2xl border text-left transition-all duration-200 select-none cursor-pointer group",
                  isSelected
                    ? cn(item.ring, "ring-2 ring-primary/40 shadow-md bg-[var(--card)]")
                    : "bg-[var(--card)] border-[var(--border)] hover:border-[#881326]/30 hover:shadow-sm"
                )}
              >
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                    {item.label}
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-2xl font-black text-foreground tabular-nums tracking-tight">
                      {item.count}
                    </span>
                    {item.highlight && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                    )}
                  </div>
                  <span className="text-[10.5px] font-medium text-muted-foreground block mt-0.5">
                    {item.sub}
                  </span>
                </div>

                <div
                  className={cn(
                    "w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-current/20 transition-transform duration-200 group-hover:scale-105",
                    item.iconBg
                  )}
                >
                  <Icon className="w-4.5 h-4.5" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* ── 2. CUSTOMER-STYLE REQUEST SEGREGATION & SEARCH BAR ── */}
      <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-xs p-4 space-y-3.5">
        {/* Top Segregation Row: Service Group Tabs + Complimentary/Chargeable Tier */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {REQUEST_GROUPS.map((grp) => {
              const isActive = selectedGroup === grp.id;
              const count = categoryCounts.groupCounts[grp.id];
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => handleSelectGroup(grp.id)}
                  className={cn(
                    "px-4 py-2 min-h-[40px] text-[13px] font-bold rounded-xl transition-all duration-150 whitespace-nowrap flex items-center gap-2 cursor-pointer",
                    isActive
                      ? grp.activeClass
                      : "bg-[var(--secondary)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                  )}
                >
                  <span>{grp.label}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums",
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-[var(--card)] text-[var(--foreground-muted)] border border-[var(--border)]"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Service Tier Toggle (Matches Customer Services Portal) */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectTier("ALL")}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer",
                billingTier === "ALL"
                  ? "bg-[#280D14] text-[#E6CA8B] border border-[#E6CA8B]/40 shadow-2xs"
                  : "bg-[var(--secondary)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] border border-[var(--border)]"
              )}
            >
              All ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => handleSelectTier("COMPLIMENTARY")}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
                billingTier === "COMPLIMENTARY"
                  ? "bg-emerald-600 text-white shadow-2xs"
                  : "bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/15 border border-emerald-500/25"
              )}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Complimentary ({categoryCounts.complimentary})</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectTier("PAID")}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
                billingTier === "PAID"
                  ? "bg-[#881326] text-white shadow-2xs"
                  : "bg-rose-500/10 text-rose-800 hover:bg-rose-500/15 border border-rose-500/25"
              )}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Chargeable ({categoryCounts.paid})</span>
            </button>
          </div>
        </div>

        {/* Specific Request Type Pills (All 9 QR categories persistently visible) */}
        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[var(--border)]/70">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mr-1 flex items-center gap-1 shrink-0">
            <Layers className="w-3.5 h-3.5 text-[#881326]" />
            Request Type:
          </span>

          <button
            type="button"
            onClick={() => handleSelectCategory("ALL")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shrink-0 cursor-pointer",
              selectedCategory === "ALL"
                ? "bg-[#280D14] text-white border-[#280D14] shadow-2xs"
                : "bg-[var(--secondary)] text-[var(--foreground-muted)] border-[var(--border)] hover:text-[var(--foreground)]"
            )}
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>
              {selectedGroup === "ALL" ? "All Types" : "All in Section"}
            </span>
          </button>

          {visibleCategoryPills.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            const count = categoryCounts.counts.get(cat.id) ?? 0;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shrink-0 cursor-pointer",
                  isSelected
                    ? cat.activeClass
                    : "bg-[var(--card)] text-foreground/85 border-[var(--border)] hover:bg-[var(--surface-hover)] hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "w-3.5 h-3.5",
                    isSelected ? "text-white" : cat.idleIconClass
                  )}
                />
                <span>{cat.shortLabel}</span>
                <span
                  className={cn(
                    "px-1.5 py-0.2 rounded-md text-[10.5px] tabular-nums font-mono font-bold",
                    isSelected
                      ? "bg-white/25 text-white"
                      : count > 0
                      ? "bg-[#881326]/12 text-[#881326]"
                      : "bg-[var(--secondary)] text-muted-foreground"
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Secondary Controls Row */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 pt-2.5 border-t border-[var(--border)]/70">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--foreground-subtle)] pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search room, guest name, ticket title, staff, or notes..."
              className="w-full h-10 pl-10 pr-8 text-sm bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--ring)] transition-all text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="h-10 px-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)] cursor-pointer"
            >
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Urgent Priority</option>
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Normal Priority</option>
              <option value="LOW">Low Priority</option>
            </select>

            <select
              value={selectedAssignee}
              onChange={(e) => setSelectedAssignee(e.target.value)}
              className="h-10 px-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)] cursor-pointer max-w-[175px] truncate"
            >
              <option value="ALL">All Staff Members</option>
              <option value="UNASSIGNED">Unassigned Only</option>
              <option value="MY_WORK">My Assigned</option>
              {staffMembers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-10 px-3 text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-500/10 rounded-xl"
              >
                <X className="w-3.5 h-3.5 mr-1" />
                Reset
              </Button>
            )}

            <div className="flex items-center border border-[var(--border)] rounded-xl p-0.5 bg-[var(--secondary)]">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={cn(
                  "p-2 rounded-lg transition-all cursor-pointer",
                  viewMode === "table"
                    ? "bg-[var(--card)] text-foreground shadow-2xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Table View"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={cn(
                  "p-2 rounded-lg transition-all cursor-pointer",
                  viewMode === "grid"
                    ? "bg-[var(--card)] text-foreground shadow-2xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Card Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

            <Button
              variant="outline"
              size="icon"
              onClick={handleRefreshClick}
              title="Refresh Requests"
              className="h-10 w-10 rounded-xl bg-[var(--card)] border-[var(--border)] shrink-0"
            >
              <RotateCcw
                className={cn(
                  "w-4 h-4 text-foreground/80 transition-transform duration-500",
                  isRefreshing && "rotate-180 animate-spin"
                )}
              />
            </Button>
          </div>
        </div>

        {/* Filter Summary Line */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted-foreground px-0.5">
          <span>
            Showing <strong className="text-foreground font-bold">{filtered.length}</strong> of{" "}
            {requests.length} QR requests
            {selectedGroup !== "ALL" && (
              <span>
                {" "}
                in{" "}
                <strong className="text-foreground">
                  {REQUEST_GROUPS.find((g) => g.id === selectedGroup)?.label}
                </strong>
              </span>
            )}
            {selectedCategory !== "ALL" && (
              <span>
                {" "}
                ·{" "}
                <strong className="text-foreground">
                  {getCategoryMeta(selectedCategory).label}
                </strong>
              </span>
            )}
            {selectedStatusTab !== "ALL" && (
              <span> ({selectedStatusTab.toLowerCase().replace("_", " ")})</span>
            )}
          </span>
          {hasActiveFilters && (
            <span className="text-[11px] font-bold text-amber-700 bg-amber-500/12 px-2.5 py-0.5 rounded-md border border-amber-500/25">
              Filters Active
            </span>
          )}
        </div>
      </div>

      {/* ── 3. EMPTY STATE ── */}
      {filtered.length === 0 ? (
        <div className="bg-[var(--card)] border border-dashed border-[var(--border)] rounded-2xl p-12 text-center space-y-3 shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center mx-auto text-muted-foreground">
            <Inbox className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">
              No matching guest requests found
            </h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto leading-relaxed">
              Try switching to another section tab, clearing request type filters, or resetting your search query.
            </p>
          </div>
          {hasActiveFilters && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleResetFilters}
              className="text-xs font-semibold h-8 rounded-xl"
            >
              Clear All Filters
            </Button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        /* ── 4. CARD GRID VIEW ── */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((r) => {
            const cat = getCategoryMeta(r.category);
            const CatIcon = cat.icon;
            const guestName = r.guest
              ? `${r.guest.first_name || ""} ${r.guest.last_name || ""}`.trim()
              : "In-House Guest";
            const relativeTime = getRelativeTime(r.requested_at);
            const formattedExactTime = new Date(r.requested_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div
                key={r.id}
                className="group relative flex flex-col rounded-2xl bg-[var(--card)] border border-[var(--border)] p-4 shadow-2xs hover:shadow-lg hover:border-[#881326]/30 transition-all duration-200 hover:-translate-y-0.5 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#280D14] to-[#421420] text-[#F3E7CC] font-extrabold text-xs shadow-sm border border-[#E6CA8B]/30">
                      <BedDouble className="w-3.5 h-3.5 text-amber-400" />
                      Room {r.room?.room_number || "—"}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10.5px] font-bold border",
                        cat.badgeColor
                      )}
                    >
                      <CatIcon className="w-3 h-3" />
                      <span>{cat.shortLabel}</span>
                    </span>
                  </div>

                  {getPriorityBadge(r.priority)}
                </div>

                <div className="space-y-1">
                  <Link
                    href={`/guest-requests/${r.id}`}
                    className="text-[14px] font-black text-foreground hover:text-primary leading-snug line-clamp-2 block transition-colors"
                  >
                    {r.title}
                  </Link>
                  {r.description && (
                    <p className="text-[11.5px] text-muted-foreground line-clamp-2 leading-relaxed bg-[var(--secondary)]/60 p-2 rounded-xl border border-[var(--border)]/60">
                      {r.description}
                    </p>
                  )}
                </div>

                <div className="p-2.5 rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)]/70 flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6.5 h-6.5 rounded-full bg-gradient-to-br from-[#881326] to-[#A4243B] text-white flex items-center justify-center font-black text-[10px] shadow-2xs shrink-0">
                      {guestName.slice(0, 2).toUpperCase()}
                    </div>
                    <span className="font-bold text-foreground truncate text-xs">
                      {guestName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-muted-foreground font-mono text-[10.5px] shrink-0">
                    <Clock className="w-3 h-3 text-muted-foreground/70" />
                    <span>{relativeTime || formattedExactTime}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-0.5">
                  <div className="flex items-center gap-1">
                    <span className="text-muted-foreground text-[11px]">Status:</span>
                    {getStatusBadge(r.status)}
                  </div>
                  <div>
                    {r.assigned_staff ? (
                      <span className="font-semibold text-foreground text-[11.5px] flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        {r.assigned_staff.full_name}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAssignTarget(r)}
                        className="text-amber-600 dark:text-amber-400 text-[11.5px] font-bold hover:underline cursor-pointer"
                      >
                        + Assign Staff
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-2.5 border-t border-[var(--border)]/70 mt-auto">
                  {r.status === "SUBMITTED" && (
                    <Button
                      size="sm"
                      className="flex-1 h-8 text-[11.5px] font-bold rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white gap-1 shadow-sm"
                      onClick={() =>
                        setActionTarget({ request: r, type: "ACKNOWLEDGE" })
                      }
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept Ticket</span>
                    </Button>
                  )}

                  {r.status === "ASSIGNED" && (
                    <Button
                      size="sm"
                      className="flex-1 h-8 text-[11.5px] font-bold rounded-xl bg-gradient-to-r from-[#881326] to-[#A4243B] hover:from-[#6E0F1E] hover:to-[#881326] text-white gap-1 shadow-sm"
                      onClick={() =>
                        setActionTarget({ request: r, type: "START" })
                      }
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Start Work</span>
                    </Button>
                  )}

                  {r.status === "IN_PROGRESS" && (
                    <Button
                      size="sm"
                      className="flex-1 h-8 text-[11.5px] font-bold rounded-xl bg-gradient-to-r from-[#881326] to-[#A4243B] hover:from-[#6E0F1E] hover:to-[#881326] text-white gap-1 shadow-sm"
                      onClick={() =>
                        setActionTarget({ request: r, type: "COMPLETE" })
                      }
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Complete</span>
                    </Button>
                  )}

                  {r.status !== "COMPLETED" &&
                    r.status !== "CANCELLED" &&
                    r.status !== "REJECTED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 text-[11px] font-bold rounded-xl border-[var(--border)] text-foreground hover:bg-muted"
                        onClick={() => setAssignTarget(r)}
                      >
                        <UserCheck className="w-3.5 h-3.5 mr-1 text-primary" />
                        {r.assigned_staff ? "Reassign" : "Assign"}
                      </Button>
                    )}

                  <Link href={`/guest-requests/${r.id}`}>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 w-8 p-0 rounded-xl border-[var(--border)] text-muted-foreground hover:text-foreground hover:bg-muted"
                      title="View Dossier"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ── 5. EXECUTIVE TABLE VIEW ── */
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[var(--secondary)]/80 border-b border-[var(--border)] text-muted-foreground uppercase font-black tracking-wider text-[10.5px]">
                <tr>
                  <th className="py-3.5 px-4">Room &amp; Unit</th>
                  <th className="py-3.5 px-4">Guest Profile</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 min-w-[220px]">Request &amp; Service</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Live Status</th>
                  <th className="py-3.5 px-4">Assigned Staff</th>
                  <th className="py-3.5 px-4">Elapsed</th>
                  <th className="py-3.5 px-4 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]/70">
                {filtered.map((r) => {
                  const cat = getCategoryMeta(r.category);
                  const CatIcon = cat.icon;
                  const guestName = r.guest
                    ? `${r.guest.first_name || ""} ${r.guest.last_name || ""}`.trim()
                    : "In-House Guest";
                  const relativeTime = getRelativeTime(r.requested_at);
                  const formattedExactTime = new Date(r.requested_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-[var(--surface-hover)]/60 transition-colors group"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-[#280D14] to-[#421420] text-[#F3E7CC] font-extrabold text-[11.5px] shadow-2xs border border-[#E6CA8B]/30">
                          <BedDouble className="w-3.5 h-3.5 text-amber-400" />
                          Room {r.room?.room_number || "—"}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#881326] to-[#A4243B] text-white flex items-center justify-center font-bold text-[10.5px] shadow-2xs shrink-0">
                            {guestName.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-foreground text-xs block">
                              {guestName}
                            </span>
                            <span className="text-[10px] text-muted-foreground block">
                              In-House Stay
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div
                            className={cn(
                              "p-1.5 rounded-xl border flex items-center justify-center shadow-2xs",
                              cat.badgeColor
                            )}
                          >
                            <CatIcon className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <span className="font-bold text-foreground block text-xs">
                              {cat.shortLabel}
                            </span>
                            <span className="text-[10px] text-muted-foreground block font-medium">
                              {cat.isPaid ? "Chargeable" : "Complimentary"}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <Link
                          href={`/guest-requests/${r.id}`}
                          className="font-bold text-foreground text-xs hover:text-primary hover:underline line-clamp-1 block transition-colors"
                        >
                          {r.title}
                        </Link>
                        {r.description && (
                          <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                            {r.description}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getPriorityBadge(r.priority)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getStatusBadge(r.status)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {r.assigned_staff ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-black border border-primary/20">
                              {r.assigned_staff.full_name.slice(0, 1)}
                            </div>
                            <span className="font-semibold text-foreground text-xs">
                              {r.assigned_staff.full_name}
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAssignTarget(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-amber-700 bg-amber-500/12 border border-amber-500/25 hover:bg-amber-500/20 transition-colors cursor-pointer"
                          >
                            <User className="w-3 h-3" />
                            <span>+ Assign</span>
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                        <div className="font-semibold text-foreground/90">{formattedExactTime}</div>
                        {relativeTime && (
                          <div className="text-[10px] text-muted-foreground">{relativeTime}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        {r.status === "SUBMITTED" && (
                          <Button
                            size="sm"
                            className="h-7.5 px-3 text-[11px] bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold rounded-lg shadow-xs"
                            onClick={() =>
                              setActionTarget({
                                request: r,
                                type: "ACKNOWLEDGE",
                              })
                            }
                          >
                            <Check className="w-3 h-3 mr-1" />
                            Accept
                          </Button>
                        )}

                        {r.status === "ASSIGNED" && (
                          <Button
                            size="sm"
                            className="h-7.5 px-3 text-[11px] bg-gradient-to-r from-[#881326] to-[#A4243B] hover:from-[#6E0F1E] hover:to-[#881326] text-white font-bold rounded-lg shadow-xs"
                            onClick={() =>
                              setActionTarget({ request: r, type: "START" })
                            }
                          >
                            <Play className="w-3 h-3 mr-1" />
                            Start
                          </Button>
                        )}

                        {r.status === "IN_PROGRESS" && (
                          <Button
                            size="sm"
                            className="h-7.5 px-3 text-[11px] bg-gradient-to-r from-[#881326] to-[#A4243B] hover:from-[#6E0F1E] hover:to-[#881326] text-white font-bold rounded-lg shadow-xs"
                            onClick={() =>
                              setActionTarget({
                                request: r,
                                type: "COMPLETE",
                              })
                            }
                          >
                            <Check className="w-3 h-3 mr-1" />
                            Done
                          </Button>
                        )}

                        {r.status !== "COMPLETED" &&
                          r.status !== "CANCELLED" &&
                          r.status !== "REJECTED" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7.5 px-2.5 text-[11px] font-semibold rounded-lg border-[var(--border)] text-foreground hover:bg-muted"
                              onClick={() => setAssignTarget(r)}
                            >
                              <UserCheck className="w-3 h-3 mr-1 text-primary" />
                              {r.assigned_staff ? "Reassign" : "Assign"}
                            </Button>
                          )}

                        <Link href={`/guest-requests/${r.id}`}>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7.5 w-7.5 p-0 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg"
                            title="View Dossier"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Assignment Modal */}
      {assignTarget && (
        <AssignRequestModal
          isOpen={!!assignTarget}
          onClose={() => setAssignTarget(null)}
          request={assignTarget}
          propertyId={propertyId}
          staffMembers={staffMembers}
          onAssigned={onRefresh}
        />
      )}

      {/* Status Transition Action Modal */}
      {actionTarget && (
        <StatusActionModal
          isOpen={!!actionTarget}
          onClose={() => setActionTarget(null)}
          request={actionTarget.request}
          propertyId={propertyId}
          actionType={actionTarget.type}
          onSuccess={onRefresh}
        />
      )}
    </div>
  );
}
