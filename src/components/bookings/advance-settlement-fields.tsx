"use client";

import * as React from "react";
import { Select, Input } from "@/components/ui/input";
import { AdvanceSettlementAction, AdvanceSettlementInput } from "@/lib/bookings/types";
import { formatCurrency } from "@/lib/dashboard/formatters";
import { Lock, Banknote, ShieldAlert } from "lucide-react";

interface AdvanceSettlementFieldsProps {
  heldAmount: number;
  currency?: string;
  canApproveRefund: boolean;
  allowKeepHeld?: boolean;
  value: AdvanceSettlementInput;
  onChange: (next: AdvanceSettlementInput) => void;
  contextLabel?: string;
}

export function AdvanceSettlementFields({
  heldAmount,
  currency = "INR",
  canApproveRefund,
  allowKeepHeld = true,
  value,
  onChange,
  contextLabel = "settlement",
}: AdvanceSettlementFieldsProps) {
  if (heldAmount <= 0) return null;

  const setAction = (action: AdvanceSettlementAction) => {
    const nextRefundAmount =
      action === "REFUND_FULL"
        ? heldAmount
        : action === "PARTIAL_REFUND"
        ? value.refundAmount && value.refundAmount > 0 && value.refundAmount < heldAmount
          ? value.refundAmount
          : Math.round((heldAmount / 2) * 100) / 100
        : 0;

    onChange({
      ...value,
      action,
      refundAmount: nextRefundAmount,
      refundMethod: value.refundMethod || "CASH",
    });
  };

  const refundAmt =
    value.action === "REFUND_FULL"
      ? heldAmount
      : value.action === "PARTIAL_REFUND"
      ? Math.max(0, Math.min(heldAmount, Number(value.refundAmount || 0)))
      : 0;
  const retainedAmt = Math.max(0, heldAmount - refundAmt);

  return (
    <div className="p-3.5 rounded-[var(--radius-md)] border border-amber-500/30 bg-amber-500/5 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-500/20">
        <div className="flex items-center gap-1.5 font-bold text-foreground">
          <Banknote className="h-4 w-4 text-amber-600" />
          <span>Advance Payment Settlement</span>
        </div>
        <span className="font-mono font-black text-amber-700 dark:text-amber-300">
          {formatCurrency(heldAmount, currency)} Held
        </span>
      </div>

      <div className="space-y-1.5">
        <label className="flex items-start gap-2.5 p-2 rounded-lg border border-[var(--border)] bg-[var(--card)] cursor-pointer hover:border-amber-500/50 transition">
          <input
            type="radio"
            name="advance_settlement_action"
            checked={value.action === "FORFEIT_FULL"}
            onChange={() => setAction("FORFEIT_FULL")}
            className="mt-0.5 accent-amber-600"
          />
          <div>
            <span className="font-semibold text-foreground block">
              Retain / Forfeit Full Advance ({formatCurrency(heldAmount, currency)})
            </span>
            <span className="text-[11px] text-[var(--foreground-muted)]">
              Record full advance as {contextLabel} fee revenue. No refund issued.
            </span>
          </div>
        </label>

        {allowKeepHeld && (
          <label className="flex items-start gap-2.5 p-2 rounded-lg border border-[var(--border)] bg-[var(--card)] cursor-pointer hover:border-amber-500/50 transition">
            <input
              type="radio"
              name="advance_settlement_action"
              checked={value.action === "KEEP_HELD"}
              onChange={() => setAction("KEEP_HELD")}
              className="mt-0.5 accent-amber-600"
            />
            <div>
              <span className="font-semibold text-foreground block">
                Keep Advance Held for Manager Decision
              </span>
              <span className="text-[11px] text-[var(--foreground-muted)]">
                Release room immediately and leave {formatCurrency(heldAmount, currency)} held for later settlement.
              </span>
            </div>
          </label>
        )}

        <label
          className={`flex items-start gap-2.5 p-2 rounded-lg border transition ${
            canApproveRefund
              ? "border-[var(--border)] bg-[var(--card)] cursor-pointer hover:border-emerald-500/50"
              : "border-[var(--border)] bg-muted/40 opacity-65 cursor-not-allowed"
          }`}
        >
          <input
            type="radio"
            name="advance_settlement_action"
            disabled={!canApproveRefund}
            checked={value.action === "PARTIAL_REFUND"}
            onChange={() => canApproveRefund && setAction("PARTIAL_REFUND")}
            className="mt-0.5 accent-emerald-600"
          />
          <div className="flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">Partial Refund + Retain Balance</span>
              {!canApproveRefund && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  <Lock className="h-2.5 w-2.5" /> Manager / Owner Only
                </span>
              )}
            </div>
            <span className="text-[11px] text-[var(--foreground-muted)]">
              Refund part of the advance and retain the cancellation/no-show fee.
            </span>
          </div>
        </label>

        <label
          className={`flex items-start gap-2.5 p-2 rounded-lg border transition ${
            canApproveRefund
              ? "border-[var(--border)] bg-[var(--card)] cursor-pointer hover:border-emerald-500/50"
              : "border-[var(--border)] bg-muted/40 opacity-65 cursor-not-allowed"
          }`}
        >
          <input
            type="radio"
            name="advance_settlement_action"
            disabled={!canApproveRefund}
            checked={value.action === "REFUND_FULL"}
            onChange={() => canApproveRefund && setAction("REFUND_FULL")}
            className="mt-0.5 accent-emerald-600"
          />
          <div className="flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">
                Full Refund ({formatCurrency(heldAmount, currency)})
              </span>
              {!canApproveRefund && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  <Lock className="h-2.5 w-2.5" /> Manager / Owner Only
                </span>
              )}
            </div>
            <span className="text-[11px] text-[var(--foreground-muted)]">
              Refund 100% of advance payment back to the guest.
            </span>
          </div>
        </label>
      </div>

      {!canApproveRefund && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-100 dark:bg-slate-900/60 border border-[var(--border)] text-[11px] text-[var(--foreground-muted)]">
          <ShieldAlert className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Front Desk cannot approve or issue refunds. Choose <strong>Retain / Forfeit Full Advance</strong> or{" "}
            <strong>Keep Advance Held</strong> so a Manager or Owner can settle the refund.
          </span>
        </div>
      )}

      {canApproveRefund && (value.action === "PARTIAL_REFUND" || value.action === "REFUND_FULL") && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {value.action === "PARTIAL_REFUND" && (
            <div>
              <label className="block text-[11px] font-semibold text-foreground mb-1">
                Refund Amount ({currency})
              </label>
              <Input
                type="number"
                min="0.01"
                max={Math.max(0.01, heldAmount - 0.01)}
                step="0.01"
                value={value.refundAmount ?? ""}
                onChange={(e) =>
                  onChange({
                    ...value,
                    refundAmount: e.target.value === "" ? 0 : parseFloat(e.target.value),
                  })
                }
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-foreground mb-1">
              Refund Method
            </label>
            <Select
              value={value.refundMethod || "CASH"}
              onChange={(e) => onChange({ ...value, refundMethod: e.target.value })}
            >
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CARD">Card</option>
              <option value="ONLINE">Online Gateway</option>
              <option value="WALLET">Wallet</option>
            </Select>
          </div>

          <div className="sm:col-span-2 p-2 rounded-lg bg-[var(--card)] border border-[var(--border)] flex items-center justify-between text-[11px]">
            <span className="text-[var(--foreground-muted)]">
              Refund to Guest: <strong className="text-emerald-600">{formatCurrency(refundAmt, currency)}</strong>
            </span>
            <span className="text-[var(--foreground-muted)]">
              Retained Fee: <strong className="text-amber-600">{formatCurrency(retainedAmt, currency)}</strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
