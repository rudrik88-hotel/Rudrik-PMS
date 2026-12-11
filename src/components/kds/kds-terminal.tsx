"use client";

// ============================================================
// STAYHUB KDS MASTER TERMINAL COMPONENT (Phase 13)
// ============================================================

import * as React from "react";
import { useState, useEffect, useCallback } from "react";
import {
  ChefHat,
  RefreshCw,
  Search,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import {
  KitchenTicket,
  KitchenStation,
  KitchenTicketItem,
  KitchenPriority,
  KdsKpiSummary,
  DeliveryStaffOption,
} from "@/lib/kds/types";
import {
  getActiveKitchenTickets,
  getKitchenStations,
  getKdsKpis,
} from "@/lib/kds/queries";
import {
  startTicketItemAction,
  readyTicketItemAction,
  completeTicketItemAction,
  requeueTicketItemAction,
  remakeTicketItemAction,
  updateTicketPriorityAction,
  getAssignableDeliveryStaffAction,
  assignFoodDeliveryStaffAction,
  deliverFoodOrderAction,
} from "@/lib/kds/actions";
import { KdsTicketCard } from "./kds-ticket-card";
import { KdsKpiGrid } from "./kds-kpi-grid";
import { RemakeModal } from "./remake-modal";

interface KdsTerminalProps {
  propertyId: string;
  restaurantId: string;
  initialStations: KitchenStation[];
}

export function KdsTerminal({
  propertyId,
  restaurantId,
  initialStations,
}: KdsTerminalProps) {
  const { success, error: toastError } = useToast();

  const [loading, setLoading] = useState(false);
  const [stations, setStations] = useState<KitchenStation[]>(initialStations);
  const [selectedStationId, setSelectedStationId] = useState<string>("ALL");
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [kpis, setKpis] = useState<KdsKpiSummary>({
    queuedTickets: 0,
    inProgressTickets: 0,
    readyTickets: 0,
    completedTodayTickets: 0,
    delayedTickets: 0,
    unroutedItemsCount: 0,
    remakeCount: 0,
    avgPrepMinutes: 0,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [remakeTargetItem, setRemakeTargetItem] = useState<KitchenTicketItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deliveryStaff, setDeliveryStaff] = useState<DeliveryStaffOption[]>([]);

  useEffect(() => {
    if (!propertyId) return;
    let cancelled = false;
    void getAssignableDeliveryStaffAction(propertyId).then((res) => {
      if (!cancelled && res.success && res.data) {
        setDeliveryStaff(res.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  // Data Loading
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [ticketsData, stationsData, kpisData] = await Promise.all([
        getActiveKitchenTickets(
          propertyId,
          restaurantId,
          selectedStationId !== "ALL" ? selectedStationId : undefined
        ),
        getKitchenStations(restaurantId, false),
        getKdsKpis(propertyId, restaurantId),
      ]);

      setTickets(ticketsData);
      setStations(stationsData);
      setKpis(kpisData);
    } catch (err: unknown) {
      console.error("Failed to load KDS data:", err);
    } finally {
      setLoading(false);
    }
  }, [propertyId, restaurantId, selectedStationId]);

  // Initial load & fallback polling (60s safety net — realtime handles instant updates)
  useEffect(() => {
    loadData();
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      loadData();
    }, 60000);
    return () => clearInterval(timer);
  }, [loadData]);

  // Real-time Supabase subscription for instant kitchen ticket updates
  useEffect(() => {
    if (!propertyId) return;

    const supabase = createClient();

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token);
      }
    });

    const channelName = `stayhub:kds-terminal:${propertyId}:${restaurantId}:${Math.random().toString(36).slice(2, 7)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "kitchen_tickets",
          filter: `property_id=eq.${propertyId}`,
        },
        () => {
          void loadData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "kitchen_ticket_items",
        },
        () => {
          void loadData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "restaurant_orders",
          filter: `property_id=eq.${propertyId}`,
        },
        () => {
          void loadData();
        }
      )
      .subscribe();

    // Realtime subscription above fires on every kitchen_tickets / restaurant_orders change.
    // This 60s interval is purely a safety fallback — do NOT set below 30s.
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void loadData();
    }, 60000);

    return () => {
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [propertyId, restaurantId, loadData]);

  // Handle Item Actions with Instant Optimistic UI Reflection
  const handleStartItem = async (itemId: string) => {
    // 1. Optimistic Update (0ms)
    setTickets((prev) =>
      prev.map((ticket) => {
        const hasItem = ticket.items?.some((i) => i.id === itemId);
        if (!hasItem) return ticket;
        const updatedItems = ticket.items?.map((i) =>
          i.id === itemId ? { ...i, status: "IN_PROGRESS" as const, started_at: new Date().toISOString() } : i
        );
        return {
          ...ticket,
          status: ticket.status === "QUEUED" ? ("IN_PROGRESS" as const) : ticket.status,
          items: updatedItems,
        };
      })
    );

    setIsSubmitting(true);
    try {
      const res = await startTicketItemAction(propertyId, itemId);
      if (!res.success) {
        toastError("Error", res.error || "Failed to start preparation");
        await loadData();
        return;
      }
      void loadData();
    } catch (err: unknown) {
      toastError("Error", err instanceof Error ? err.message : "Action failed");
      await loadData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartAllItems = async (itemIds: string[]) => {
    if (!itemIds.length) return;
    const idSet = new Set(itemIds);
    setTickets((prev) =>
      prev.map((ticket) => {
        const hasAny = ticket.items?.some((i) => idSet.has(i.id));
        if (!hasAny) return ticket;
        const updatedItems = ticket.items?.map((i) =>
          idSet.has(i.id)
            ? { ...i, status: "IN_PROGRESS" as const, started_at: new Date().toISOString() }
            : i
        );
        return {
          ...ticket,
          status: ticket.status === "QUEUED" ? ("IN_PROGRESS" as const) : ticket.status,
          items: updatedItems,
        };
      })
    );
    setIsSubmitting(true);
    try {
      const results = await Promise.all(itemIds.map((id) => startTicketItemAction(propertyId, id)));
      const failed = results.find((r) => !r.success);
      if (failed) {
        toastError("Error", failed.error || "Failed to start one or more items");
      }
      await loadData();
    } catch (err: unknown) {
      toastError("Error", err instanceof Error ? err.message : "Action failed");
      await loadData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReadyItem = async (itemId: string) => {
    // 1. Optimistic Update (0ms)
    setTickets((prev) =>
      prev.map((ticket) => {
        const hasItem = ticket.items?.some((i) => i.id === itemId);
        if (!hasItem) return ticket;
        const updatedItems = ticket.items?.map((i) =>
          i.id === itemId ? { ...i, status: "READY" as const, ready_at: new Date().toISOString() } : i
        );
        const allReadyOrCompleted = updatedItems?.every(
          (i) => i.status === "READY" || i.status === "COMPLETED" || i.status === "CANCELLED"
        );
        return {
          ...ticket,
          status: allReadyOrCompleted ? ("READY" as const) : ticket.status,
          items: updatedItems,
        };
      })
    );

    setIsSubmitting(true);
    try {
      const res = await readyTicketItemAction(propertyId, itemId);
      if (!res.success) {
        toastError("Error", res.error || "Failed to mark item ready");
        await loadData();
        return;
      }
      void loadData();
    } catch (err: unknown) {
      toastError("Error", err instanceof Error ? err.message : "Action failed");
      await loadData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteItem = async (itemId: string) => {
    // 1. Optimistic Update (0ms)
    setTickets((prev) =>
      prev.map((ticket) => {
        const hasItem = ticket.items?.some((i) => i.id === itemId);
        if (!hasItem) return ticket;
        const updatedItems = ticket.items?.map((i) =>
          i.id === itemId ? { ...i, status: "COMPLETED" as const, completed_at: new Date().toISOString() } : i
        );
        const allCompleted = updatedItems?.every(
          (i) => i.status === "COMPLETED" || i.status === "CANCELLED"
        );
        return {
          ...ticket,
          status: allCompleted ? ("COMPLETED" as const) : ticket.status,
          items: updatedItems,
        };
      })
    );

    setIsSubmitting(true);
    try {
      const res = await completeTicketItemAction(propertyId, itemId);
      if (!res.success) {
        toastError("Error", res.error || "Failed to complete item");
        await loadData();
        return;
      }
      void loadData();
    } catch (err: unknown) {
      toastError("Error", err instanceof Error ? err.message : "Action failed");
      await loadData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequeueItem = async (itemId: string) => {
    // 1. Optimistic Update (0ms)
    setTickets((prev) =>
      prev.map((ticket) => {
        const hasItem = ticket.items?.some((i) => i.id === itemId);
        if (!hasItem) return ticket;
        return {
          ...ticket,
          items: ticket.items?.map((i) => (i.id === itemId ? { ...i, status: "QUEUED" as const } : i)),
        };
      })
    );

    setIsSubmitting(true);
    try {
      const res = await requeueTicketItemAction(propertyId, itemId);
      if (!res.success) {
        toastError("Error", res.error || "Failed to requeue item");
        await loadData();
        return;
      }
      void loadData();
    } catch (err: unknown) {
      toastError("Error", err instanceof Error ? err.message : "Action failed");
      await loadData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmRemake = async (itemId: string, reason: string) => {
    try {
      const res = await remakeTicketItemAction(propertyId, itemId, reason);
      if (!res.success) {
        toastError("Remake Failed", res.error || "Could not re-fire item.");
        return;
      }
      success("Item Re-Fired", "Sent back to kitchen preparation queue.");
      void loadData();
    } catch (err: unknown) {
      toastError("Error", err instanceof Error ? err.message : "Failed to re-fire item.");
    }
  };

  const handleChangePriority = async (ticketId: string, priority: KitchenPriority) => {
    // 1. Optimistic Update (0ms)
    setTickets((prev) =>
      prev.map((ticket) => (ticket.id === ticketId ? { ...ticket, priority } : ticket))
    );

    try {
      const res = await updateTicketPriorityAction(propertyId, ticketId, priority);
      if (!res.success) {
        toastError("Error", res.error || "Failed to update priority");
        return;
      }
      loadData();
    } catch (err: unknown) {
      toastError("Error", err instanceof Error ? err.message : "Failed to change priority");
    }
  };

  const handleAssignRunner = async (orderId: string, staffProfileId: string | null) => {
    const staffMember = deliveryStaff.find((s) => s.id === staffProfileId);
    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.restaurant_order_id === orderId
          ? {
              ...ticket,
              assigned_to: staffProfileId,
              assigned_to_name: staffMember?.fullName || null,
            }
          : ticket
      )
    );

    const res = await assignFoodDeliveryStaffAction(propertyId, orderId, staffProfileId);
    if (!res.success) {
      toastError("Assignment Failed", res.error || "Could not assign delivery staff.");
      await loadData();
      return;
    }
    success(
      staffProfileId ? "Delivery Staff Assigned" : "Assignment Cleared",
      staffProfileId
        ? `Assigned to ${res.data?.assigned_to_name || staffMember?.fullName || "staff member"} (visible in their My Work).`
        : "Delivery assignment cleared."
    );
    void loadData();
  };

  const handleDeliverOrder = async (orderId: string) => {
    setTickets((prev) => prev.filter((ticket) => ticket.restaurant_order_id !== orderId));
    setIsSubmitting(true);
    try {
      const res = await deliverFoodOrderAction(propertyId, orderId);
      if (!res.success) {
        toastError("Delivery Update Failed", res.error || "Could not mark order delivered.");
        await loadData();
        return;
      }
      success("Order Delivered", "Marked as delivered and synced with guest & orders.");
      void loadData();
    } catch (err: unknown) {
      toastError("Error", err instanceof Error ? err.message : "Failed to complete delivery");
      await loadData();
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter tickets by search query
  const filteredTickets = tickets.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const matchNum = t.ticket_number.toLowerCase().includes(q);
    const matchOrder = t.order_number?.toLowerCase().includes(q);
    const matchTable = t.table_number?.toLowerCase().includes(q);
    const matchItems = t.items?.some((i) => i.item_name.toLowerCase().includes(q));
    return matchNum || matchOrder || matchTable || matchItems;
  });

  return (
    <div className="space-y-4">
      {/* KPI GRID */}
      <KdsKpiGrid kpis={kpis} />

      {/* FILTER & TOOLBAR */}
      <div className="bg-card p-3 rounded-xl border border-border shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Left: Station Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setSelectedStationId("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              selectedStationId === "ALL"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            All Stations ({tickets.length})
          </button>

          {stations.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStationId(st.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                selectedStationId === st.id
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {st.name}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setSelectedStationId("UNROUTED")}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              selectedStationId === "UNROUTED"
                ? "bg-rose-600 text-white"
                : "bg-muted text-rose-600 hover:bg-rose-50"
            }`}
          >
            Unrouted
          </button>
        </div>

        {/* Right: Search, Sound, Refresh */}
        <div className="flex items-center gap-2">
          <div className="relative w-48 sm:w-60">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search ticket / table / item..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 text-xs h-8"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="h-8 px-2.5 text-xs text-muted-foreground"
            title={soundEnabled ? "Mute alert chimes" : "Enable alert chimes"}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={loading}
            className="h-8 px-2.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* TICKET CARDS GRID */}
      {filteredTickets.length === 0 ? (
        <div className="py-20 text-center bg-card rounded-xl border border-dashed border-border p-8">
          <ChefHat className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
          <h3 className="text-base font-bold text-foreground">
            Kitchen Queue is Clear
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            {searchQuery
              ? `No active tickets matching "${searchQuery}".`
              : "No orders currently waiting or in preparation."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start">
          {filteredTickets.map((ticket) => (
            <KdsTicketCard
              key={ticket.id}
              ticket={ticket}
              onStartItem={handleStartItem}
              onStartAllItems={handleStartAllItems}
              onReadyItem={handleReadyItem}
              onCompleteItem={handleCompleteItem}
              onRequeueItem={handleRequeueItem}
              onRemakeItem={(item) => setRemakeTargetItem(item)}
              onChangePriority={handleChangePriority}
              staffOptions={deliveryStaff}
              onAssignRunner={handleAssignRunner}
              onDeliverOrder={handleDeliverOrder}
              disabled={isSubmitting}
            />
          ))}
        </div>
      )}

      {/* REMAKE MODAL */}
      <RemakeModal
        open={remakeTargetItem !== null}
        onClose={() => setRemakeTargetItem(null)}
        item={remakeTargetItem}
        onConfirmRemake={handleConfirmRemake}
      />
    </div>
  );
}
