"use client";

import * as React from "react";
import Link from "next/link";
import {
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ArrowUpCircle,
  History,
  BedDouble,
  Trash2,
  BarChart3,
  Repeat,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useAuth } from "@/lib/auth/context";
import { getCachedData, invalidateCache } from "@/lib/cache/pms-data-cache";
import { loadInventorySnapshot } from "@/lib/cache/route-loaders";
import {
  createInventoryItemAction,
  updateInventoryItemAction,
  restockInventoryItemAction,
  deactivateInventoryItemAction,
  issueInventoryItemsAction,
  collectAllocationToLaundryAction,
  resolveReturnableAllocationAction,
  bulkCleanLaundryAction,
  createInventoryCategoryAction,
  resolveCheckInShortageAction,
} from "@/lib/inventory/actions";
import type {
  InventoryItemSummary,
  InventoryTrackingMode,
  InventoryWorkspaceData,
} from "@/lib/inventory/types";
import { CheckInKitsTab } from "@/components/inventory/checkin-kits-tab";
import {
  AlertTriangle as KitAlertIcon,
  SlidersHorizontal as KitRuleIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ActiveTab = "CATALOG" | "WITH_GUESTS" | "LAUNDRY" | "CHECKIN_KITS" | "MOVEMENTS";
type ModeFilter = "ALL" | "RETURNABLE" | "CONSUMABLE" | "LOW_STOCK";

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function InventoryWorkspace() {
  const { currentProperty, loading: authLoading, hasPermission } = useAuth();
  const propertyId = currentProperty?.property_id;
  const canManage = hasPermission("inventory.manage");

  const initialCache = propertyId
    ? getCachedData<InventoryWorkspaceData>("inventory", propertyId, "default")
    : undefined;

  const [data, setData] = React.useState<InventoryWorkspaceData | null>(() => initialCache ?? null);
  const [loading, setLoading] = React.useState(() => !initialCache);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = React.useState<string | null>(null);

  const [activeTab, setActiveTab] = React.useState<ActiveTab>("CATALOG");
  const [modeFilter, setModeFilter] = React.useState<ModeFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("ALL");
  const [search, setSearch] = React.useState("");

  // Add / Edit Item Modal
  const [itemModalOpen, setItemModalOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<InventoryItemSummary | null>(null);
  const [itemName, setItemName] = React.useState("");
  const [itemSku, setItemSku] = React.useState("");
  const [itemCategoryId, setItemCategoryId] = React.useState<string>("");
  const [newCategoryName, setNewCategoryName] = React.useState("");
  const [showNewCategoryInput, setShowNewCategoryInput] = React.useState(false);
  const [trackingMode, setTrackingMode] = React.useState<InventoryTrackingMode>("RETURNABLE");
  const [itemType, setItemType] = React.useState("OPERATING_SUPPLY");
  const [unitOfMeasure, setUnitOfMeasure] = React.useState("PIECES");
  const [initialOrAvailableQty, setInitialOrAvailableQty] = React.useState<number>(20);
  const [reorderLevel, setReorderLevel] = React.useState<number>(10);
  const [parLevel, setParLevel] = React.useState<number>(30);
  const [unitCost, setUnitCost] = React.useState<number>(0);
  const [itemDescription, setItemDescription] = React.useState("");
  const [adjustmentReason, setAdjustmentReason] = React.useState("");
  const [savingItem, setSavingItem] = React.useState(false);
  const [itemModalError, setItemModalError] = React.useState<string | null>(null);

  // Restock Modal
  const [restockTarget, setRestockTarget] = React.useState<InventoryItemSummary | null>(null);
  const [restockQty, setRestockQty] = React.useState<number>(20);
  const [restockCost, setRestockCost] = React.useState<number>(0);
  const [restockReason, setRestockReason] = React.useState("");
  const [restocking, setRestocking] = React.useState(false);
  const [restockError, setRestockError] = React.useState<string | null>(null);

  // Issue to Guest / Room Modal
  const [issueModalOpen, setIssueModalOpen] = React.useState(false);
  const [issueStayId, setIssueStayId] = React.useState<string>("");
  const [issueItemId, setIssueItemId] = React.useState<string>("");
  const [issueQty, setIssueQty] = React.useState<number>(1);
  const [issueNotes, setIssueNotes] = React.useState("");
  const [issuing, setIssuing] = React.useState(false);
  const [issueError, setIssueError] = React.useState<string | null>(null);

  const [actionBusyId, setActionBusyId] = React.useState<string | null>(null);
  const dataRef = React.useRef(data);
  React.useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const loadWorkspace = React.useCallback(
    async (isManual = false) => {
      if (!propertyId) {
        setLoading(false);
        return;
      }
      const cached = !isManual
        ? getCachedData<InventoryWorkspaceData>("inventory", propertyId, "default")
        : undefined;
      if (cached && !dataRef.current) {
        setData(cached);
        setLoading(false);
      }

      if (isManual) {
        setRefreshing(true);
        invalidateCache(propertyId, "inventory");
      } else if (!dataRef.current && !cached) {
        setLoading(true);
      }
      setError(null);

      try {
        const fresh = await loadInventorySnapshot(propertyId, isManual);
        setData(fresh);
      } catch (err) {
        if (!dataRef.current && !cached) {
          setError(err instanceof Error ? err.message : "Failed to load inventory.");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [propertyId]
  );

  React.useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => {
      if (!mounted) return;
      if (!authLoading && propertyId) {
        void loadWorkspace(false);
      } else if (!authLoading && !propertyId) {
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [authLoading, propertyId]); // eslint-disable-line react-hooks/exhaustive-deps

  const showSuccessBanner = (msg: string) => {
    setBannerMessage(msg);
    setTimeout(() => {
      setBannerMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  // Modal openers
  const openAddItemModal = () => {
    setEditingItem(null);
    setItemName("");
    setItemSku("");
    setItemCategoryId(data?.categories[0]?.id || "");
    setNewCategoryName("");
    setShowNewCategoryInput(false);
    setTrackingMode("RETURNABLE");
    setItemType("OPERATING_SUPPLY");
    setUnitOfMeasure("PIECES");
    setInitialOrAvailableQty(20);
    setReorderLevel(10);
    setParLevel(30);
    setUnitCost(0);
    setItemDescription("");
    setAdjustmentReason("");
    setItemModalError(null);
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: InventoryItemSummary) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemSku(item.sku || "");
    setItemCategoryId(item.category_id || "");
    setNewCategoryName("");
    setShowNewCategoryInput(false);
    setTrackingMode(item.tracking_mode);
    setItemType(item.item_type);
    setUnitOfMeasure(item.unit_of_measure);
    setInitialOrAvailableQty(item.available_quantity);
    setReorderLevel(item.reorder_level);
    setParLevel(item.par_level);
    setUnitCost(item.unit_cost);
    setItemDescription(item.description || "");
    setAdjustmentReason("");
    setItemModalError(null);
    setItemModalOpen(true);
  };

  const openRestockModal = (item: InventoryItemSummary) => {
    setRestockTarget(item);
    setRestockQty(Math.max(10, item.reorder_quantity || 20));
    setRestockCost(item.unit_cost || 0);
    setRestockReason("");
    setRestockError(null);
  };

  const openIssueModal = (preselectedItem?: InventoryItemSummary) => {
    setIssueStayId(data?.activeStays[0]?.stay_id || "");
    const firstAvailable =
      preselectedItem ||
      data?.items.find((i) => i.available_quantity > 0) ||
      data?.items[0];
    setIssueItemId(firstAvailable?.id || "");
    setIssueQty(1);
    setIssueNotes("");
    setIssueError(null);
    setIssueModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId) return;
    setSavingItem(true);
    setItemModalError(null);

    try {
      let resolvedCategoryId = itemCategoryId || null;
      if (showNewCategoryInput && newCategoryName.trim()) {
        const catRes = await createInventoryCategoryAction(
          propertyId,
          newCategoryName.trim()
        );
        if (!catRes.success || !catRes.data) {
          setItemModalError(catRes.error || "Failed to create category.");
          setSavingItem(false);
          return;
        }
        resolvedCategoryId = catRes.data.id;
      }

      if (editingItem) {
        const res = await updateInventoryItemAction({
          propertyId,
          itemId: editingItem.id,
          name: itemName,
          sku: itemSku || null,
          categoryId: resolvedCategoryId,
          itemType,
          trackingMode,
          unitOfMeasure,
          reorderLevel,
          parLevel,
          unitCost,
          description: itemDescription || null,
          newAvailableQuantity: initialOrAvailableQty,
          adjustmentReason: adjustmentReason || undefined,
        });
        if (!res.success) {
          setItemModalError(res.error || "Failed to update item.");
          setSavingItem(false);
          return;
        }
        showSuccessBanner(`Updated "${itemName.trim()}" successfully.`);
      } else {
        const res = await createInventoryItemAction({
          propertyId,
          name: itemName,
          sku: itemSku || undefined,
          categoryId: resolvedCategoryId,
          itemType,
          trackingMode,
          unitOfMeasure,
          initialQuantity: initialOrAvailableQty,
          reorderLevel,
          parLevel,
          unitCost,
          description: itemDescription || undefined,
        });
        if (!res.success) {
          setItemModalError(res.error || "Failed to create item.");
          setSavingItem(false);
          return;
        }
        showSuccessBanner(`Added "${itemName.trim()}" to inventory.`);
      }

      setItemModalOpen(false);
      await loadWorkspace(true);
    } finally {
      setSavingItem(false);
    }
  };

  const handleConfirmRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId || !restockTarget) return;
    setRestocking(true);
    setRestockError(null);

    const res = await restockInventoryItemAction({
      propertyId,
      itemId: restockTarget.id,
      quantity: restockQty,
      unitCost: restockCost,
      reason: restockReason || undefined,
    });

    setRestocking(false);
    if (!res.success) {
      setRestockError(res.error || "Failed to restock.");
      return;
    }

    showSuccessBanner(`Restocked +${restockQty} ${restockTarget.unit_of_measure} of ${restockTarget.name}.`);
    setRestockTarget(null);
    await loadWorkspace(true);
  };

  const handleConfirmIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId) return;
    setIssuing(true);
    setIssueError(null);

    const res = await issueInventoryItemsAction({
      propertyId,
      items: [{ itemId: issueItemId, quantity: issueQty }],
      stayId: issueStayId || null,
      notes: issueNotes || undefined,
    });

    setIssuing(false);
    if (!res.success) {
      setIssueError(res.error || "Failed to issue item.");
      return;
    }

    const issuedItem = data?.items.find((i) => i.id === issueItemId);
    showSuccessBanner(
      issuedItem?.tracking_mode === "RETURNABLE"
        ? `Issued ${issueQty} × ${issuedItem.name} to room (tracked as With Guest).`
        : `Issued ${issueQty} × ${issuedItem?.name || "item"} (deducted from stock).`
    );
    setIssueModalOpen(false);
    await loadWorkspace(true);
  };

  const handleDeactivateItem = async (item: InventoryItemSummary) => {
    if (!propertyId) return;
    setActionBusyId(item.id);
    const res = await deactivateInventoryItemAction(propertyId, item.id);
    setActionBusyId(null);
    if (res.success) {
      showSuccessBanner(`Removed "${item.name}" from active catalog.`);
      await loadWorkspace(true);
    } else {
      setError(res.error || "Failed to remove item.");
    }
  };

  const handleCollectToLaundry = async (allocId: string) => {
    if (!propertyId) return;
    setActionBusyId(allocId);
    const res = await collectAllocationToLaundryAction(propertyId, allocId);
    setActionBusyId(null);
    if (res.success) {
      showSuccessBanner("Item collected from room and moved to Laundry Queue.");
      await loadWorkspace(true);
    } else {
      setError(res.error || "Failed to collect item.");
    }
  };

  const handleResolveAllocation = async (
    allocId: string,
    resolution: "RETURNED" | "DAMAGED_LOST"
  ) => {
    if (!propertyId) return;
    setActionBusyId(allocId);
    const res = await resolveReturnableAllocationAction({
      propertyId,
      allocationId: allocId,
      resolution,
    });
    setActionBusyId(null);
    if (res.success) {
      showSuccessBanner(
        resolution === "RETURNED"
          ? "Cleaned and returned back into available inventory!"
          : "Marked as damaged/lost and retired from stock."
      );
      await loadWorkspace(true);
    } else {
      setError(res.error || "Failed to update allocation.");
    }
  };

  const handleBulkCleanLaundry = async () => {
    if (!propertyId) return;
    setActionBusyId("BULK_LAUNDRY");
    const res = await bulkCleanLaundryAction(propertyId);
    setActionBusyId(null);
    if (res.success) {
      showSuccessBanner(`Cleaned and restocked ${res.count || 0} laundry batch(es) back to inventory!`);
      await loadWorkspace(true);
    } else {
      setError(res.error || "Failed to clean laundry queue.");
    }
  };

  const handleResolveShortage = async (shortageId: string) => {
    if (!propertyId) return;
    setActionBusyId(shortageId);
    const res = await resolveCheckInShortageAction(propertyId, shortageId);
    setActionBusyId(null);
    if (res.success) {
      showSuccessBanner("Check-in shortage alert resolved.");
      await loadWorkspace(true);
    } else {
      setError(res.error || "Failed to resolve shortage alert.");
    }
  };

  const items = React.useMemo(() => data?.items || [], [data]);
  const allocations = React.useMemo(() => data?.allocations || [], [data]);
  const movements = React.useMemo(() => data?.movements || [], [data]);
  const roomTypes = React.useMemo(() => data?.roomTypes || [], [data]);
  const kitRules = React.useMemo(() => data?.kitRules || [], [data]);
  const shortages = React.useMemo(() => data?.shortages || [], [data]);

  const withGuestAllocations = React.useMemo(
    () => allocations.filter((a) => a.status === "WITH_GUEST"),
    [allocations]
  );
  const laundryAllocations = React.useMemo(
    () => allocations.filter((a) => a.status === "IN_LAUNDRY"),
    [allocations]
  );

  const filteredItems = React.useMemo(() => {
    return items.filter((item) => {
      if (modeFilter === "RETURNABLE" && item.tracking_mode !== "RETURNABLE") return false;
      if (modeFilter === "CONSUMABLE" && item.tracking_mode !== "CONSUMABLE") return false;
      if (modeFilter === "LOW_STOCK" && item.stock_health === "HEALTHY") return false;
      if (categoryFilter !== "ALL" && item.category_id !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${item.name} ${item.sku || ""} ${item.category_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, modeFilter, categoryFilter, search]);

  // KPI metrics
  const totalAvailableUnits = items.reduce((s, i) => s + i.available_quantity, 0);
  const totalWithGuestsUnits = items.reduce((s, i) => s + i.with_guests_quantity, 0);
  const totalInLaundryUnits = items.reduce((s, i) => s + i.in_laundry_quantity, 0);
  const lowStockCount = items.filter((i) => i.stock_health !== "HEALTHY").length;

  if (authLoading || loading) {
    return <LoadingState message="Loading hotel inventory & linen tracking..." />;
  }

  if (!propertyId) {
    return (
      <EmptyState
        icon={<Package className="h-10 w-10 text-red-500" />}
        title="No Property Selected"
        description="Select a hotel property from the top bar to manage its inventory."
      />
    );
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Inventory Unavailable"
        description={error}
        onRetry={() => loadWorkspace(true)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description={`Create and track any hotel item (food stock, liquids, supplies, cleaning items, linens, or equipment) in any unit (pieces, liters, kg, bottles, packets) for ${currentProperty?.property_name}.`}
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Inventory" },
        ]}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link href="/reports/inventory">
              <Button variant="outline" size="md">
                <BarChart3 className="w-4 h-4 mr-1.5" />
                Stock Reports
              </Button>
            </Link>
            <Button
              variant="outline"
              size="md"
              onClick={() => loadWorkspace(true)}
              disabled={refreshing}
            >
              <RefreshCw className={cn("w-4 h-4 mr-1.5", refreshing && "animate-spin")} />
              Refresh
            </Button>
          </div>
        }
        actions={
          canManage ? (
            <div className="flex items-center gap-2.5">
              <Button variant="outline" size="md" onClick={() => openIssueModal()}>
                <Send className="w-4 h-4 mr-1.5" />
                Give to Room
              </Button>
              <Button variant="primary" size="md" onClick={openAddItemModal}>
                <Plus className="w-4 h-4 mr-1.5" />
                Add New Item
              </Button>
            </div>
          ) : undefined
        }
      />

      {bannerMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {bannerMessage}
          </span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="text-emerald-700 hover:text-emerald-950 text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && data && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {shortages.length > 0 && (
        <div className="stayhub-card p-4 border-amber-300 bg-amber-50/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-950">
              <KitAlertIcon className="w-5 h-5 text-amber-700 shrink-0" />
              <div>
                <h3 className="text-sm font-bold">
                  Check-In Stock Shortage Alerts ({shortages.length})
                </h3>
                <p className="text-xs text-amber-900">
                  Guests were checked in without interruption, but the store had insufficient stock for their Check-In Room Kit. Restock items and mark alerts resolved.
                </p>
              </div>
            </div>
          </div>
          <div className="divide-y divide-amber-200/80 rounded-xl border border-amber-200 bg-white/90">
            {shortages.map((s) => (
              <div
                key={s.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900">
                    {s.item_name}{" "}
                    <span className="text-rose-700 font-semibold">
                      (Short by {s.shortage_quantity} {s.unit_of_measure})
                    </span>
                  </p>
                  <p className="text-slate-600">
                    {s.room_number ? `Room ${s.room_number}` : "Room Check-In"} • Required{" "}
                    {s.required_quantity}, Issued {s.issued_quantity} {s.unit_of_measure} •{" "}
                    {formatDateTime(s.created_at)}
                  </p>
                </div>
                {canManage && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actionBusyId === s.id}
                    onClick={() => handleResolveShortage(s.id)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                    {actionBusyId === s.id ? "Resolving..." : "Mark Restocked / Dismiss"}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="stayhub-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
            Catalog Items
          </p>
          <p className="text-2xl font-black text-[var(--foreground)] mt-1">{items.length}</p>
          <p className="text-[11px] text-[var(--foreground-muted)] mt-0.5">
            {items.filter((i) => i.tracking_mode === "RETURNABLE").length} returnable ·{" "}
            {items.filter((i) => i.tracking_mode === "CONSUMABLE").length} consumable
          </p>
        </div>

        <div className="stayhub-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Available in Store
          </p>
          <p className="text-2xl font-black text-emerald-700 mt-1">{totalAvailableUnits}</p>
          <p className="text-[11px] text-[var(--foreground-muted)] mt-0.5">
            Ready to dispatch to rooms
          </p>
        </div>

        <div className="stayhub-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#881326] dark:text-[#E6CA8B]">
            With Guests (In Rooms)
          </p>
          <p className="text-2xl font-black text-[#881326] dark:text-[#E6CA8B] mt-1">{totalWithGuestsUnits}</p>
          <p className="text-[11px] text-[var(--foreground-muted)] mt-0.5">
            {withGuestAllocations.length} active room allocation(s)
          </p>
        </div>

        <div className="stayhub-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Laundry / Cleaning
          </p>
          <p className="text-2xl font-black text-amber-700 mt-1">{totalInLaundryUnits}</p>
          <p className="text-[11px] text-[var(--foreground-muted)] mt-0.5">
            Returned at checkout, awaiting wash
          </p>
        </div>

        <div className="stayhub-card p-4 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Restock Alerts
          </p>
          <p className="text-2xl font-black text-rose-700 mt-1">{lowStockCount}</p>
          <p className="text-[11px] text-[var(--foreground-muted)] mt-0.5">
            At or below reorder threshold
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3.5">
        {[
          { id: "CATALOG" as ActiveTab, label: `All Stock (${items.length})`, icon: Package },
          {
            id: "WITH_GUESTS" as ActiveTab,
            label: `With Guests (${withGuestAllocations.length})`,
            icon: BedDouble,
          },
          {
            id: "LAUNDRY" as ActiveTab,
            label: `In Laundry (${laundryAllocations.length})`,
            icon: Sparkles,
          },
          {
            id: "CHECKIN_KITS" as ActiveTab,
            label: `Check-In Room Kits (${kitRules.length})`,
            icon: KitRuleIcon,
          },
          {
            id: "MOVEMENTS" as ActiveTab,
            label: `Stock History (${movements.length})`,
            icon: History,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-bold transition-all cursor-pointer",
                active
                  ? "bg-[var(--primary)] text-white shadow-sm"
                  : "bg-[var(--secondary)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: STOCK CATALOG */}
      {activeTab === "CATALOG" && (
        <div className="space-y-4">
          <div className="stayhub-card p-4 flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--foreground-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search any item (oil, rice, towel, soap, cleaner)..."
                className="w-full h-11 pl-10 pr-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["ALL", "All Items"],
                  ["RETURNABLE", "Returnable (Reusable)"],
                  ["CONSUMABLE", "Consumable (Used Stock)"],
                  ["LOW_STOCK", "Low Stock Alert"],
                ] as [ModeFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setModeFilter(key)}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer",
                    modeFilter === key
                      ? "bg-[var(--primary)] border-[var(--primary)] text-white"
                      : "bg-[var(--card)] border-[var(--border)] text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
                  )}
                >
                  {label}
                </button>
              ))}

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-semibold text-[var(--foreground)]"
              >
                <option value="ALL">All Categories</option>
                {(data?.categories || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <EmptyState
              icon={<Package className="h-10 w-10 text-slate-400" />}
              title="No matching inventory items"
              description="Add towels, bed sheets, soaps, or any custom hotel supply to begin tracking."
              action={
                canManage
                  ? { label: "Add Inventory Item", onClick: openAddItemModal }
                  : undefined
              }
            />
          ) : (
            <div className="stayhub-card overflow-hidden">
              <div className="overflow-x-auto max-h-[68vh]">
                <table className="ledger-table w-full text-left border-collapse">
                  <thead>
                    <tr className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
                      <th className="py-3 px-4">Item & Category</th>
                      <th className="py-3 px-3">Tracking Mode</th>
                      <th className="py-3 px-3 text-right">In Store</th>
                      <th className="py-3 px-3 text-right">With Guests</th>
                      <th className="py-3 px-3 text-right">In Laundry</th>
                      <th className="py-3 px-3 text-right">Total Owned</th>
                      <th className="py-3 px-3">Status</th>
                      {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)] text-xs">
                    {filteredItems.map((item) => (
                      <tr key={item.id} className="transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-bold text-[var(--foreground)]">{item.name}</p>
                          <p className="text-[11px] text-[var(--foreground-muted)]">
                            {item.category_name}
                            {item.sku ? ` · ${item.sku}` : ""} · Unit: {item.unit_of_measure}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          {item.tracking_mode === "RETURNABLE" ? (
                            <Badge variant="info" size="sm">
                              <Repeat className="w-3 h-3 mr-1" />
                              Returnable
                            </Badge>
                          ) : (
                            <Badge variant="neutral" size="sm">
                              <ShoppingBag className="w-3 h-3 mr-1" />
                              Consumable
                            </Badge>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-bold text-[var(--foreground)]">
                          {item.available_quantity}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-semibold text-[#881326] dark:text-[#E6CA8B]">
                          {item.tracking_mode === "RETURNABLE" ? item.with_guests_quantity : "—"}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-semibold text-amber-700 dark:text-amber-300">
                          {item.tracking_mode === "RETURNABLE" ? item.in_laundry_quantity : "—"}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-semibold text-[var(--foreground-muted)]">
                          {item.total_owned_quantity}
                        </td>
                        <td className="py-3 px-3">
                          {item.stock_health === "OUT_OF_STOCK" ? (
                            <Badge variant="danger" size="sm">
                              Out of Stock
                            </Badge>
                          ) : item.stock_health === "LOW_STOCK" ? (
                            <Badge variant="warning" size="sm">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Low (≤ {item.reorder_level})
                            </Badge>
                          ) : (
                            <Badge variant="success" size="sm">
                              Healthy
                            </Badge>
                          )}
                        </td>
                        {canManage && (
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={item.available_quantity <= 0}
                                onClick={() => openIssueModal(item)}
                                title="Send to room / guest"
                              >
                                <Send className="w-3 h-3 mr-1" />
                                Issue
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openRestockModal(item)}
                                title="Add new stock"
                              >
                                <ArrowUpCircle className="w-3 h-3 mr-1 text-red-600" />
                                Restock
                              </Button>
                              <button
                                type="button"
                                onClick={() => openEditItemModal(item)}
                                title="Edit item & stock"
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeactivateItem(item)}
                                disabled={actionBusyId === item.id}
                                title="Remove item"
                                className="p-1.5 rounded-lg border border-slate-200 text-rose-500 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WITH GUESTS (IN ROOMS) */}
      {activeTab === "WITH_GUESTS" && (
        <div className="space-y-4">
          {withGuestAllocations.length === 0 ? (
            <EmptyState
              icon={<BedDouble className="h-10 w-10 text-emerald-500" />}
              title="No returnable items currently with guests"
              description="When towels, bed sheets, or bathrobes are issued to a room (or via a Guest Request), they are tracked here until the guest checks out."
            />
          ) : (
            <div className="stayhub-card overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-slate-50/70 text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
                    <th className="py-3 px-4">Room & Guest</th>
                    <th className="py-3 px-3">Item</th>
                    <th className="py-3 px-3 text-right">Quantity</th>
                    <th className="py-3 px-3">Issued At</th>
                    <th className="py-3 px-3">Notes</th>
                    {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-xs">
                  {withGuestAllocations.map((alloc) => (
                    <tr key={alloc.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">
                          Room {alloc.room_number || "N/A"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {alloc.guest_name || "In-House Guest"}
                        </p>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {alloc.item_name}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-red-700">
                        {alloc.quantity} {alloc.unit_of_measure}
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        {formatDateTime(alloc.issued_at)}
                      </td>
                      <td className="py-3 px-3 text-slate-500 max-w-xs truncate">
                        {alloc.notes || "—"}
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={actionBusyId === alloc.id}
                              onClick={() => handleCollectToLaundry(alloc.id)}
                            >
                              Collect to Laundry
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={actionBusyId === alloc.id}
                              onClick={() => handleResolveAllocation(alloc.id, "RETURNED")}
                            >
                              Return Clean
                            </Button>
                            <button
                              type="button"
                              onClick={() => handleResolveAllocation(alloc.id, "DAMAGED_LOST")}
                              disabled={actionBusyId === alloc.id}
                              title="Mark damaged or lost"
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LAUNDRY & CLEANING QUEUE */}
      {activeTab === "LAUNDRY" && (
        <div className="space-y-4">
          {laundryAllocations.length > 0 && canManage && (
            <div className="stayhub-card p-4 bg-amber-50/70 border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-amber-950">
                  {totalInLaundryUnits} returned item(s) waiting to be cleaned & restocked
                </p>
                <p className="text-xs text-amber-800">
                  Items automatically move here when guests check out. Mark them cleaned to add them back into Available Stock.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={actionBusyId === "BULK_LAUNDRY"}
                onClick={handleBulkCleanLaundry}
              >
                <Sparkles className="w-4 h-4 mr-1.5" />
                Wash All & Return to Store
              </Button>
            </div>
          )}

          {laundryAllocations.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-10 w-10 text-rose-400" />}
              title="Laundry & cleaning queue is empty"
              description="When a guest checks out with returnable towels or sheets, they automatically appear here so housekeeping can clean and return them to stock."
            />
          ) : (
            <div className="stayhub-card overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-slate-50/70 text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-3">From Room / Guest</th>
                    <th className="py-3 px-3 text-right">Quantity</th>
                    <th className="py-3 px-3">Returned / Checkout At</th>
                    {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-xs">
                  {laundryAllocations.map((alloc) => (
                    <tr key={alloc.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {alloc.item_name}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        Room {alloc.room_number || "N/A"} · {alloc.guest_name || "Guest"}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-amber-700">
                        {alloc.quantity} {alloc.unit_of_measure}
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        {formatDateTime(alloc.checked_out_at || alloc.issued_at)}
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={actionBusyId === alloc.id}
                              onClick={() => handleResolveAllocation(alloc.id, "RETURNED")}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                              Mark Washed & Return to Store
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={actionBusyId === alloc.id}
                              onClick={() => handleResolveAllocation(alloc.id, "DAMAGED_LOST")}
                            >
                              Damaged / Retire
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MOVEMENT LEDGER */}
      {activeTab === "MOVEMENTS" && (
        <div className="stayhub-card overflow-x-auto">
          {movements.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No stock movements recorded yet.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] bg-slate-50/70 text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-3">Item</th>
                  <th className="py-3 px-3">Movement</th>
                  <th className="py-3 px-3 text-right">Quantity</th>
                  <th className="py-3 px-3">Reason / Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-xs">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(m.created_at)}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900">{m.item_name}</td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          m.movement_type.includes("RETURN") || m.movement_type === "RESTOCK" || m.movement_type === "OPENING_STOCK"
                            ? "success"
                            : m.movement_type === "CHECKOUT_TO_LAUNDRY" || m.movement_type === "COLLECTED_TO_LAUNDRY"
                              ? "warning"
                              : "neutral"
                        }
                        size="sm"
                      >
                        {m.movement_type}
                      </Badge>
                    </td>
                    <td
                      className={cn(
                        "py-3 px-3 text-right font-mono font-bold",
                        m.quantity > 0 ? "text-red-600" : "text-rose-600"
                      )}
                    >
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity} {m.unit_of_measure}
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {m.reason || m.reference_type || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB 5: CHECK-IN ROOM KITS */}
      {activeTab === "CHECKIN_KITS" && propertyId && (
        <CheckInKitsTab
          propertyId={propertyId}
          canManage={canManage}
          items={items}
          roomTypes={roomTypes}
          kitRules={kitRules}
          onRefresh={() => loadWorkspace(true)}
          onSuccessMessage={showSuccessBanner}
          onErrorMessage={(msg) => setError(msg)}
        />
      )}

      {/* ADD / EDIT ITEM MODAL */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? `Edit Inventory Item: ${editingItem.name}` : "Add New Inventory Item"}
        description="Add any hotel item — kitchen rations, liquids in liters, cleaning supplies, amenities, or reusable linens/equipment."
        size="lg"
      >
        <form onSubmit={handleSaveItem} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Item Name *
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g., Cooking Oil, Bath Towel, Floor Cleaner, Milk, Soap"
                className="stayhub-input-base text-sm h-10"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                SKU / Code (Optional)
              </label>
              <input
                type="text"
                value={itemSku}
                onChange={(e) => setItemSku(e.target.value)}
                placeholder="Auto-generated if left blank"
                className="stayhub-input-base text-sm h-10"
              />
            </div>
          </div>

          {/* Tracking Mode Selector */}
          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
              How Should Stock Work? *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTrackingMode("RETURNABLE")}
                className={cn(
                  "p-3 rounded-xl border text-left transition cursor-pointer",
                  trackingMode === "RETURNABLE"
                    ? "border-[var(--primary)] bg-[var(--primary-light)]/50 dark:bg-[#881326]/20 ring-1 ring-[var(--primary)]/30"
                    : "border-[var(--border)] hover:bg-[var(--surface-hover)]"
                )}
              >
                <p className="text-xs font-bold text-[var(--foreground)] flex items-center gap-1.5">
                  <Repeat className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Returnable Item (Towels, Sheets, Equipment)
                </p>
                <p className="text-[11px] text-[var(--foreground-muted)] mt-1">
                  Tracks Store → With Guest / Room → Laundry or Wash → Returned back to Store.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTrackingMode("CONSUMABLE")}
                className={cn(
                  "p-3 rounded-xl border text-left transition cursor-pointer",
                  trackingMode === "CONSUMABLE"
                    ? "border-[var(--primary)] bg-[var(--primary-light)]/50 dark:bg-[#881326]/20 ring-1 ring-[var(--primary)]/30"
                    : "border-[var(--border)] hover:bg-[var(--surface-hover)]"
                )}
              >
                <p className="text-xs font-bold text-[var(--foreground)] flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Consumable Item (Liters, Kg, Soap, Food, Supplies)
                </p>
                <p className="text-[11px] text-[var(--foreground-muted)] mt-1">
                  Reduces stock when used or given out; alerts you when it needs restocking.
                </p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[var(--foreground)]">Category</label>
                <button
                  type="button"
                  onClick={() => setShowNewCategoryInput((v) => !v)}
                  className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  {showNewCategoryInput ? "Choose existing" : "+ New Category"}
                </button>
              </div>
              {showNewCategoryInput ? (
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="New category name"
                  className="stayhub-input-base text-sm h-10"
                />
              ) : (
                <select
                  value={itemCategoryId}
                  onChange={(e) => setItemCategoryId(e.target.value)}
                  className="stayhub-input-base text-sm h-10"
                >
                  <option value="">Uncategorized</option>
                  {(data?.categories || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Item Group
              </label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value)}
                className="stayhub-input-base text-sm h-10"
              >
                <option value="OPERATING_SUPPLY">General Supply / Linen / Equipment</option>
                <option value="AMENITY">Guest Amenity / Toiletry</option>
                <option value="RAW_FOOD">Food, Beverage &amp; Kitchen Stock</option>
                <option value="CLEANING_SUPPLY">Cleaning Liquid / Housekeeping</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Unit (Pieces, Liters, Kg, etc.) *
              </label>
              <input
                type="text"
                list="inventory-unit-presets"
                required
                value={unitOfMeasure}
                onChange={(e) => setUnitOfMeasure(e.target.value.toUpperCase())}
                placeholder="Type or pick: PCS, LITERS, KG, BOTTLES"
                className="stayhub-input-base text-sm h-10"
              />
              <datalist id="inventory-unit-presets">
                <option value="PIECES" />
                <option value="LITERS" />
                <option value="ML" />
                <option value="KG" />
                <option value="GRAMS" />
                <option value="BOTTLES" />
                <option value="PACKETS" />
                <option value="BOXES" />
                <option value="SETS" />
                <option value="CANS" />
              </datalist>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[var(--foreground-muted)] mr-1">
              Quick unit:
            </span>
            {["PIECES", "LITERS", "KG", "BOTTLES", "PACKETS", "BOXES"].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setUnitOfMeasure(preset)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition",
                  unitOfMeasure.toUpperCase() === preset
                    ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                    : "bg-[var(--secondary)] text-[var(--foreground-muted)] border-[var(--border)] hover:text-[var(--foreground)]"
                )}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                {editingItem ? "Available in Store" : "Opening Quantity *"}
              </label>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={initialOrAvailableQty}
                onChange={(e) => setInitialOrAvailableQty(Number(e.target.value || 0))}
                className="stayhub-input-base text-sm h-10"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Low Stock Alert At
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={reorderLevel}
                onChange={(e) => setReorderLevel(Number(e.target.value || 0))}
                className="stayhub-input-base text-sm h-10"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Target Full Stock
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={parLevel}
                onChange={(e) => setParLevel(Number(e.target.value || 0))}
                className="stayhub-input-base text-sm h-10"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Cost per {unitOfMeasure || "Unit"} ({currentProperty?.currency || "INR"})
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={unitCost}
                onChange={(e) => setUnitCost(Number(e.target.value || 0))}
                className="stayhub-input-base text-sm h-10"
              />
            </div>
          </div>

          {editingItem && initialOrAvailableQty !== editingItem.available_quantity && (
            <div>
              <label className="block text-xs font-semibold text-amber-800 mb-1">
                Stock Adjustment Reason (Changed from {editingItem.available_quantity} to{" "}
                {initialOrAvailableQty})
              </label>
              <input
                type="text"
                value={adjustmentReason}
                onChange={(e) => setAdjustmentReason(e.target.value)}
                placeholder="e.g., Physical count correction"
                className="stayhub-input-base text-xs h-9"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description / Notes (Optional)
            </label>
            <input
              type="text"
              value={itemDescription}
              onChange={(e) => setItemDescription(e.target.value)}
              placeholder="Optional specs, brand, or storage shelf note"
              className="stayhub-input-base text-xs h-9"
            />
          </div>

          {itemModalError && (
            <p className="text-xs text-rose-600 font-medium">{itemModalError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setItemModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={savingItem}>
              {savingItem ? "Saving..." : editingItem ? "Save Changes" : "Add to Inventory"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* RESTOCK MODAL */}
      <Modal
        open={!!restockTarget}
        onClose={() => setRestockTarget(null)}
        title={`Restock: ${restockTarget?.name || ""}`}
        description={`Current available stock: ${restockTarget?.available_quantity || 0} ${restockTarget?.unit_of_measure || ""
          }`}
        size="sm"
      >
        <form onSubmit={handleConfirmRestock} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Quantity to Add *
            </label>
            <input
              type="number"
              min={0.01}
              step="any"
              required
              value={restockQty}
              onChange={(e) => setRestockQty(Math.max(0.01, Number(e.target.value || 0)))}
              className="stayhub-input-base text-sm h-10"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
              Unit Cost ({currentProperty?.currency || "INR"})
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={restockCost}
              onChange={(e) => setRestockCost(Number(e.target.value || 0))}
              className="stayhub-input-base text-xs h-9"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Supplier / Receipt Note
            </label>
            <input
              type="text"
              value={restockReason}
              onChange={(e) => setRestockReason(e.target.value)}
              placeholder="e.g., Restocked from vendor delivery"
              className="stayhub-input-base text-xs h-9"
            />
          </div>

          {restockError && <p className="text-xs text-rose-600 font-medium">{restockError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRestockTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={restocking}>
              {restocking ? "Adding..." : `Add +${restockQty} Stock`}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ISSUE TO ROOM / GUEST MODAL */}
      <Modal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        title="Issue Inventory Item to Room / Guest"
        description="Returnable items move to 'With Guest' until checkout; consumables deduct permanently."
        size="md"
      >
        <form onSubmit={handleConfirmIssue} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              In-House Guest / Room
            </label>
            <select
              value={issueStayId}
              onChange={(e) => setIssueStayId(e.target.value)}
              className="stayhub-input-base text-xs h-9"
            >
              <option value="">General Store Dispatch (No specific room)</option>
              {(data?.activeStays || []).map((s) => (
                <option key={s.stay_id} value={s.stay_id}>
                  Room {s.room_number} — {s.guest_name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Inventory Item *
              </label>
              <select
                required
                value={issueItemId}
                onChange={(e) => setIssueItemId(e.target.value)}
                className="stayhub-input-base text-xs h-9"
              >
                {items.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                    disabled={item.available_quantity <= 0}
                  >
                    {item.name} ({item.available_quantity} {item.unit_of_measure} ·{" "}
                    {item.tracking_mode === "RETURNABLE" ? "Returnable" : "Consumable"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quantity *
              </label>
              <input
                type="number"
                min={0.01}
                step="any"
                required
                value={issueQty}
                onChange={(e) => setIssueQty(Math.max(0.01, Number(e.target.value || 0)))}
                className="stayhub-input-base text-sm h-10"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Note (Optional)
            </label>
            <input
              type="text"
              value={issueNotes}
              onChange={(e) => setIssueNotes(e.target.value)}
              placeholder="e.g., Extra towel requested by guest"
              className="stayhub-input-base text-xs h-9"
            />
          </div>

          {issueError && <p className="text-xs text-rose-600 font-medium">{issueError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIssueModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={issuing}>
              {issuing ? "Issuing..." : "Dispatch Item"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
