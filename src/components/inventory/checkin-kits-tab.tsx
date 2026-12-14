"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  Package,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  deleteCheckInKitRuleAction,
  toggleCheckInKitRuleAction,
  upsertCheckInKitRuleAction,
} from "@/lib/inventory/actions";
import { getAllocationBasisLabel } from "@/lib/inventory/checkin-kit";
import type {
  InventoryAllocationBasis,
  InventoryCheckInKitRule,
  InventoryItemSummary,
  RoomTypeOption,
} from "@/lib/inventory/types";
import { cn } from "@/lib/utils";

interface CheckInKitsTabProps {
  propertyId: string;
  canManage: boolean;
  items: InventoryItemSummary[];
  roomTypes: RoomTypeOption[];
  kitRules: InventoryCheckInKitRule[];
  onRefresh: () => Promise<void>;
  onSuccessMessage: (msg: string) => void;
  onErrorMessage: (msg: string) => void;
}

export function CheckInKitsTab({
  propertyId,
  canManage,
  items,
  roomTypes,
  kitRules,
  onRefresh,
  onSuccessMessage,
  onErrorMessage,
}: CheckInKitsTabProps) {
  const [editingRuleId, setEditingRuleId] = React.useState<string | null>(null);
  const [roomTypeId, setRoomTypeId] = React.useState<string>("");
  const [inventoryItemId, setInventoryItemId] = React.useState<string>("");
  const effectiveInventoryItemId = inventoryItemId || items[0]?.id || "";
  const [quantity, setQuantity] = React.useState<number>(1);
  const [allocationBasis, setAllocationBasis] =
    React.useState<InventoryAllocationBasis>("PER_GUEST");
  const [notes, setNotes] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);
  const [busyRuleId, setBusyRuleId] = React.useState<string | null>(null);
  const [filterRoomType, setFilterRoomType] = React.useState<string>("ALL");

  const resetForm = () => {
    setEditingRuleId(null);
    setRoomTypeId("");
    setInventoryItemId(items[0]?.id || "");
    setQuantity(1);
    setAllocationBasis("PER_GUEST");
    setNotes("");
  };

  const handleEditRule = (rule: InventoryCheckInKitRule) => {
    setEditingRuleId(rule.id);
    setRoomTypeId(rule.room_type_id || "");
    setInventoryItemId(rule.inventory_item_id);
    setQuantity(Number(rule.quantity) || 1);
    setAllocationBasis(rule.allocation_basis);
    setNotes(rule.notes || "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveInventoryItemId) {
      onErrorMessage("Please create an inventory item first before setting a check-in rule.");
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      onErrorMessage("Quantity must be greater than 0.");
      return;
    }

    setSaving(true);
    const res = await upsertCheckInKitRuleAction({
      propertyId,
      id: editingRuleId || undefined,
      roomTypeId: roomTypeId || null,
      inventoryItemId: effectiveInventoryItemId,
      quantity,
      allocationBasis,
      isActive: true,
      notes: notes.trim() || undefined,
    });
    setSaving(false);

    if (res.success) {
      onSuccessMessage(
        editingRuleId
          ? "Check-in room kit rule updated."
          : "Check-in room kit rule saved."
      );
      resetForm();
      await onRefresh();
    } else {
      onErrorMessage(res.error || "Failed to save check-in kit rule.");
    }
  };

  const handleToggleRule = async (rule: InventoryCheckInKitRule) => {
    setBusyRuleId(rule.id);
    const res = await toggleCheckInKitRuleAction(
      propertyId,
      rule.id,
      !rule.is_active
    );
    setBusyRuleId(null);
    if (res.success) {
      onSuccessMessage(
        !rule.is_active
          ? `Activated rule for ${rule.item_name}.`
          : `Paused rule for ${rule.item_name}.`
      );
      await onRefresh();
    } else {
      onErrorMessage(res.error || "Failed to toggle rule status.");
    }
  };

  const handleDeleteRule = async (rule: InventoryCheckInKitRule) => {
    setBusyRuleId(rule.id);
    const res = await deleteCheckInKitRuleAction(propertyId, rule.id);
    setBusyRuleId(null);
    if (res.success) {
      if (editingRuleId === rule.id) {
        resetForm();
      }
      onSuccessMessage(`Removed check-in kit rule for ${rule.item_name}.`);
      await onRefresh();
    } else {
      onErrorMessage(res.error || "Failed to delete rule.");
    }
  };

  const availableByItemId = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.id, item.available_quantity);
    }
    return map;
  }, [items]);

  const filteredRules = React.useMemo(() => {
    return kitRules.filter((rule) => {
      if (filterRoomType === "ALL") return true;
      if (filterRoomType === "DEFAULT") return rule.room_type_id === null;
      return rule.room_type_id === filterRoomType;
    });
  }, [kitRules, filterRoomType]);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 space-y-1.5">
        <p className="font-bold flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-700 shrink-0" />
          How Automated Check-In Room Kits &amp; Check-Out Laundry Work
        </p>
        <p className="text-amber-900/90 leading-relaxed">
          Configure what goes into every room when a guest checks in (for example:{" "}
          <span className="font-semibold">Bath Towel: 1 Per Guest</span> or{" "}
          <span className="font-semibold">Water Bottle: 2 Per Room</span>). Stock is
          automatically issued at Check-In (never blocking the guest—any shortfall
          creates a Check-In Shortage Alert above), and all returnable items like towels
          and bedsheets automatically move to{" "}
          <span className="font-semibold">In Laundry</span> when the guest checks out.
        </p>
      </div>

      {canManage && (
        <form
          onSubmit={handleSubmit}
          className="stayhub-card p-5 space-y-4 border border-[var(--border)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--foreground)]">
                {editingRuleId
                  ? "Edit Check-In Kit Rule"
                  : "Add Check-In Room Kit / Amenity Rule"}
              </h3>
              <p className="text-xs text-[var(--foreground-muted)]">
                Room-type rules override the global All Room Types default for that item.
              </p>
            </div>
            {editingRuleId && (
              <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                Cancel Edit
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] mb-1">
                Applies To Room Type
              </label>
              <select
                value={roomTypeId}
                onChange={(e) => setRoomTypeId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
              >
                <option value="">All Room Types (Default)</option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name} ({rt.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] mb-1">
                Inventory Item
              </label>
              <select
                value={effectiveInventoryItemId}
                onChange={(e) => setInventoryItemId(e.target.value)}
                disabled={items.length === 0}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
              >
                {items.length === 0 ? (
                  <option value="">No items in catalog yet</option>
                ) : (
                  items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.tracking_mode === "RETURNABLE" ? "Returnable" : "Consumable"} • {item.available_quantity} {item.unit_of_measure})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] mb-1">
                Quantity
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] mb-1">
                Calculation Basis
              </label>
              <select
                value={allocationBasis}
                onChange={(e) =>
                  setAllocationBasis(e.target.value as InventoryAllocationBasis)
                }
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
              >
                <option value="PER_GUEST">Per Guest (Adults + Children)</option>
                <option value="PER_ROOM">Per Room</option>
                <option value="PER_ADULT">Per Adult</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note (e.g. Place on bed with welcome card)"
              className="flex-1 px-3 py-2.5 rounded-xl border border-[var(--border)] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={saving || items.length === 0}
            >
              <Plus className="w-4 h-4 mr-1.5" />
              {saving
                ? "Saving..."
                : editingRuleId
                ? "Update Kit Rule"
                : "Save Kit Rule"}
            </Button>
          </div>
        </form>
      )}

      <div className="stayhub-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--foreground)]">
              Configured Check-In Kit Rules ({filteredRules.length})
            </h3>
            <p className="text-xs text-[var(--foreground-muted)]">
              Active rules auto-deduct inventory on Reservation &amp; Walk-In Check-In.
            </p>
          </div>
          <select
            value={filterRoomType}
            onChange={(e) => setFilterRoomType(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[var(--border)] bg-white text-xs font-semibold"
          >
            <option value="ALL">Show All Rules ({kitRules.length})</option>
            <option value="DEFAULT">All Room Types (Default)</option>
            {roomTypes.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.name} ({rt.code})
              </option>
            ))}
          </select>
        </div>

        {filteredRules.length === 0 ? (
          <div className="p-8 text-center rounded-xl border border-dashed border-[var(--border)] space-y-2">
            <Package className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              No Check-In Room Kit rules configured yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Add rules above (such as towels, soap, water bottles, or bedsheets) so
              front-desk check-in automatically issues room amenities and tracks laundry
              returns.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] bg-slate-50/70 text-[10.5px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
                  <th className="py-3 px-4">Room Scope</th>
                  <th className="py-3 px-3">Item &amp; Tracking</th>
                  <th className="py-3 px-3">Kit Formula</th>
                  <th className="py-3 px-3 text-right">Current Store Stock</th>
                  <th className="py-3 px-3">Status</th>
                  {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-xs">
                {filteredRules.map((rule) => (
                  <tr
                    key={rule.id}
                    className={cn(
                      "hover:bg-slate-50/60",
                      !rule.is_active && "opacity-60"
                    )}
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {rule.room_type_id ? (
                        <Badge variant="neutral" size="sm">
                          {rule.room_type_name}
                        </Badge>
                      ) : (
                        <Badge variant="warning" size="sm">
                          All Room Types (Default)
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{rule.item_name}</p>
                      <p className="text-[11px] text-slate-500">
                        {rule.tracking_mode === "RETURNABLE"
                          ? "Returnable • Auto-moves to Laundry on Check-Out"
                          : "Consumable • Deducted on Check-In"}
                      </p>
                      {rule.notes && (
                        <p className="text-[11px] text-slate-600 mt-0.5 italic">
                          {rule.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">
                      {rule.quantity} {rule.unit_of_measure}{" "}
                      <span className="text-slate-500 font-normal">
                        ({getAllocationBasisLabel(rule.allocation_basis)})
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold">
                      {(() => {
                        const availableQty =
                          availableByItemId.get(rule.inventory_item_id) ?? 0;
                        return (
                          <span
                            className={cn(
                              availableQty < rule.quantity
                                ? "text-rose-600"
                                : "text-emerald-700"
                            )}
                          >
                            {availableQty} {rule.unit_of_measure}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={rule.is_active ? "success" : "neutral"}
                        size="sm"
                      >
                        {rule.is_active ? "Active" : "Paused"}
                      </Badge>
                    </td>
                    {canManage && (
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyRuleId === rule.id}
                          onClick={() => handleEditRule(rule)}
                        >
                          <Pencil className="w-3.5 h-3.5 mr-1" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyRuleId === rule.id}
                          onClick={() => handleToggleRule(rule)}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          {rule.is_active ? "Pause" : "Activate"}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyRuleId === rule.id}
                          onClick={() => handleDeleteRule(rule)}
                          className="text-rose-600 border-rose-200 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
