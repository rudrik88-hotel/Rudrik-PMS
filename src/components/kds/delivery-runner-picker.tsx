"use client";

import * as React from "react";
import { UserCheck, Truck, Loader2 } from "lucide-react";
import type { DeliveryStaffOption } from "@/lib/kds/types";

interface DeliveryRunnerPickerProps {
  orderId: string;
  orderType?: string | null;
  isReady: boolean;
  assignedTo?: string | null;
  assignedToName?: string | null;
  staffOptions: DeliveryStaffOption[];
  onAssign: (orderId: string, staffProfileId: string | null) => Promise<void> | void;
  disabled?: boolean;
  compact?: boolean;
}

export function getDeliveryRoleLabel(orderType?: string | null): string {
  if (orderType === "ROOM_SERVICE") return "Room Delivery Staff";
  if (orderType === "DINE_IN") return "Table Runner / Waiter";
  if (orderType === "TAKEAWAY") return "Counter / Handover Staff";
  return "Delivery Staff";
}

export function DeliveryRunnerPicker({
  orderId,
  orderType,
  isReady,
  assignedTo,
  assignedToName,
  staffOptions,
  onAssign,
  disabled = false,
  compact = true,
}: DeliveryRunnerPickerProps) {
  const [saving, setSaving] = React.useState(false);

  const handleChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value || null;
    setSaving(true);
    try {
      await onAssign(orderId, val);
    } finally {
      setSaving(false);
    }
  };

  const label = getDeliveryRoleLabel(orderType);
  const needsUrgentAssignment = isReady && !assignedTo;

  return (
    <div
      className={`border-t transition-colors ${
        compact ? "px-3 py-2" : "p-4 rounded-xl border"
      } ${
        assignedTo
          ? "bg-emerald-500/10 border-emerald-500/25"
          : needsUrgentAssignment
          ? "bg-amber-500/15 border-amber-500/40"
          : "bg-muted/30 border-border"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold">
          {assignedTo ? (
            <UserCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          ) : (
            <Truck
              className={`h-3.5 w-3.5 shrink-0 ${
                needsUrgentAssignment ? "text-amber-500 animate-pulse" : "text-muted-foreground"
              }`}
            />
          )}
          <span
            className={
              assignedTo
                ? "text-emerald-700 dark:text-emerald-300"
                : needsUrgentAssignment
                ? "text-amber-700 dark:text-amber-300"
                : "text-foreground"
            }
          >
            {label}
          </span>
        </div>

        {saving ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Saving...
          </span>
        ) : assignedToName ? (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 truncate max-w-[140px]">
            {assignedToName}
          </span>
        ) : needsUrgentAssignment ? (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-800 dark:text-amber-200">
            Ready — Assign Staff
          </span>
        ) : null}
      </div>

      <select
        value={assignedTo || ""}
        onChange={handleChange}
        disabled={disabled || saving}
        aria-label={`Assign ${label}`}
        className={`w-full rounded-lg border bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer disabled:opacity-60 ${
          compact ? "h-8" : "h-9"
        } ${
          needsUrgentAssignment
            ? "border-amber-500/50"
            : assignedTo
            ? "border-emerald-500/40"
            : "border-input"
        }`}
      >
        <option value="">
          {assignedTo ? "— Unassign Delivery Staff —" : "— Assign hotel staff to deliver —"}
        </option>
        {staffOptions.map((st) => {
          const meta = st.designation || st.departmentName || st.role;
          return (
            <option key={st.id} value={st.id}>
              {st.fullName}
              {meta ? ` (${meta})` : ""}
            </option>
          );
        })}
      </select>
    </div>
  );
}
