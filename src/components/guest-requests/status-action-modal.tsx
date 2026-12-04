"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { StaffGuestServiceRequest } from "@/lib/guest-services/types";
import {
  staffAcknowledgeGuestRequestAction,
  staffStartGuestRequestAction,
  staffCompleteGuestRequestAction,
  staffCancelGuestRequestAction,
  staffRejectGuestRequestAction,
} from "@/lib/guest-services/actions";
import { getInventoryWorkspaceDataAction } from "@/lib/inventory/actions";
import type { InventoryItemSummary } from "@/lib/inventory/types";
import { Loader2, Package, Plus, Trash2 } from "lucide-react";

export type StatusActionType =
  | "ACKNOWLEDGE"
  | "START"
  | "COMPLETE"
  | "CANCEL"
  | "REJECT";

interface StatusActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: StaffGuestServiceRequest;
  propertyId: string;
  actionType: StatusActionType;
  onSuccess: () => void;
}

export function StatusActionModal({
  isOpen,
  onClose,
  request,
  propertyId,
  actionType,
  onSuccess,
}: StatusActionModalProps) {
  const [guestNotes, setGuestNotes] = React.useState<string>("");
  const [staffNotes, setStaffNotes] = React.useState<string>("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Optional inventory dispatch when completing a request
  const [inventoryItems, setInventoryItems] = React.useState<InventoryItemSummary[]>([]);
  const [loadingInventory, setLoadingInventory] = React.useState(false);
  const [selectedLines, setSelectedLines] = React.useState<{ itemId: string; quantity: number }[]>([]);

  React.useEffect(() => {
    if (!isOpen || actionType !== "COMPLETE") {
      return;
    }

    let mounted = true;
    void Promise.resolve().then(() => {
      if (mounted) {
        setSelectedLines([]);
        setLoadingInventory(true);
      }
    });
    void getInventoryWorkspaceDataAction(propertyId)
      .then((res) => {
        if (!mounted || !res.success || !res.data) return;
        const available = res.data.items.filter((i) => i.available_quantity > 0);
        setInventoryItems(available);

        // Suggest a matching item if the request title mentions towel, soap, sheet, pillow, water, shampoo, bathrobe, etc.
        const text = `${request.title} ${request.description || ""}`.toLowerCase();
        const matched = available.find((i) => {
          const words = i.name.toLowerCase().split(/\s+/);
          return words.some((w) => w.length >= 4 && text.includes(w));
        });
        if (matched) {
          setSelectedLines([{ itemId: matched.id, quantity: 1 }]);
        }
      })
      .finally(() => {
        if (mounted) setLoadingInventory(false);
      });

    return () => {
      mounted = false;
    };
  }, [isOpen, actionType, propertyId, request.title, request.description]);

  const getTitle = () => {
    switch (actionType) {
      case "ACKNOWLEDGE":
        return "Accept Guest Request";
      case "START":
        return "Start Work on Request";
      case "COMPLETE":
        return "Mark Request as Completed";
      case "CANCEL":
        return "Cancel Guest Request";
      case "REJECT":
        return "Decline / Reject Request";
    }
  };

  const handleAddLine = () => {
    const unused = inventoryItems.find(
      (item) => !selectedLines.some((l) => l.itemId === item.id)
    );
    const fallback = unused || inventoryItems[0];
    if (!fallback) return;
    setSelectedLines((prev) => [...prev, { itemId: fallback.id, quantity: 1 }]);
  };

  const handleConfirm = async () => {
    setLoading(true);
    setError(null);

    let res: { success: boolean; error?: string } = { success: false };

    switch (actionType) {
      case "ACKNOWLEDGE":
        res = await staffAcknowledgeGuestRequestAction(propertyId, request.id, staffNotes || undefined);
        break;
      case "START":
        res = await staffStartGuestRequestAction(propertyId, request.id, staffNotes || undefined);
        break;
      case "COMPLETE":
        res = await staffCompleteGuestRequestAction(
          propertyId,
          request.id,
          guestNotes || undefined,
          staffNotes || undefined,
          selectedLines.filter((l) => l.itemId && l.quantity > 0)
        );
        break;
      case "CANCEL":
        res = await staffCancelGuestRequestAction(propertyId, request.id, staffNotes || undefined);
        break;
      case "REJECT":
        res = await staffRejectGuestRequestAction(propertyId, request.id, staffNotes || undefined);
        break;
    }

    setLoading(false);

    if (!res.success) {
      setError(res.error || "Action failed.");
      return;
    }

    onSuccess();
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={getTitle()}
      description={`Update request for "${request.title}" (Room ${request.room?.room_number || "N/A"}).`}
      size="md"
    >
      <div className="space-y-4 pt-2">
        <div className="p-3 bg-slate-50 border border-[var(--border)] rounded-[var(--radius-md)] text-sm space-y-1">
          <p className="font-semibold text-[var(--foreground)]">{request.title}</p>
          <p className="text-xs text-[var(--foreground-muted)]">
            Room {request.room?.room_number} • Current Status: {request.status}
          </p>
        </div>

        {actionType === "COMPLETE" && (
          <>
            {/* Inventory Dispatch Section */}
            <div className="p-3.5 rounded-[var(--radius-md)] border border-emerald-200/80 bg-emerald-50/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-950">
                    Dispatch Inventory Items (Optional)
                  </span>
                </div>
                {inventoryItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Item
                  </button>
                )}
              </div>

              <p className="text-[11px] text-slate-600">
                Consumables (e.g. soap) deduct from stock. Returnables (e.g. towels, sheets) move to &ldquo;With Guest&rdquo; until checkout.
              </p>

              {loadingInventory ? (
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading inventory...
                </p>
              ) : selectedLines.length === 0 ? (
                <p className="text-[11px] text-slate-500 italic">
                  No inventory items attached. Click &ldquo;Add Item&rdquo; if towels, toiletries, or supplies were sent.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedLines.map((line, idx) => {
                    const chosen = inventoryItems.find((i) => i.id === line.itemId);
                    return (
                      <div key={idx} className="flex items-center gap-2">
                        <select
                          value={line.itemId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSelectedLines((prev) =>
                              prev.map((l, i) => (i === idx ? { ...l, itemId: val } : l))
                            );
                          }}
                          className="flex-1 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800"
                        >
                          {inventoryItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} ({item.available_quantity} {item.unit_of_measure} ·{" "}
                              {item.tracking_mode === "RETURNABLE" ? "Returnable" : "Consumable"})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={1}
                          max={chosen ? Math.max(1, chosen.available_quantity) : 999}
                          value={line.quantity}
                          onChange={(e) => {
                            const qty = Math.max(1, Number(e.target.value || 1));
                            setSelectedLines((prev) =>
                              prev.map((l, i) => (i === idx ? { ...l, quantity: qty } : l))
                            );
                          }}
                          className="w-16 h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-center"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedLines((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove item"
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider mb-1.5">
                Message to Guest (Visible in Guest Portal)
              </label>
              <textarea
                rows={2}
                value={guestNotes}
                onChange={(e) => setGuestNotes(e.target.value)}
                placeholder="E.g., Your extra towels have been placed in your room. Enjoy your stay!"
                className="stayhub-input-base resize-none text-sm"
              />
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider mb-1.5">
            {actionType === "CANCEL" || actionType === "REJECT"
              ? "Reason / Internal Notes"
              : "Internal Staff Notes"}
          </label>
          <textarea
            rows={2}
            value={staffNotes}
            onChange={(e) => setStaffNotes(e.target.value)}
            placeholder="Internal operational note..."
            className="stayhub-input-base resize-none text-sm"
          />
        </div>

        {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={actionType === "CANCEL" || actionType === "REJECT" ? "destructive" : "primary"}
            size="sm"
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
            {actionType === "ACKNOWLEDGE" ? "Accept Request" : "Confirm"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
