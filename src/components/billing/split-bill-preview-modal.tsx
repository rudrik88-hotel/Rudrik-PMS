"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { getBillScopeMeta } from "@/lib/billing/split-bill";
import type { InvoiceBillScope } from "@/lib/billing/types";
import { Building2, FileText, Loader2, Printer } from "lucide-react";

export interface SplitBillPrintableItem {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
  subtotal?: number;
  discount_amount?: number;
  tax_amount: number;
  total_amount: number;
  charge_date?: string;
}

interface SplitBillPreviewModalProps {
  open: boolean;
  onClose: () => void;
  propertyName?: string;
  folioNumber: string;
  guestName: string;
  roomNumber?: string | null;
  currency?: string;
  scope: InvoiceBillScope;
  items: SplitBillPrintableItem[];
  issuing?: boolean;
  onIssueInvoice?: () => Promise<void>;
}

export function SplitBillPreviewModal({
  open,
  onClose,
  propertyName = "Rudrik Hotel PMS",
  folioNumber,
  guestName,
  roomNumber,
  currency = "INR",
  scope,
  items,
  issuing = false,
  onIssueInvoice,
}: SplitBillPreviewModalProps) {
  const meta = getBillScopeMeta(scope);

  const totals = React.useMemo(() => {
    let subtotal = 0;
    let discount = 0;
    let tax = 0;
    let total = 0;
    for (const item of items) {
      subtotal += Number(item.subtotal ?? Number(item.unit_price || 0) * Number(item.quantity || 1));
      discount += Number(item.discount_amount || 0);
      tax += Number(item.tax_amount || 0);
      total += Number(item.total_amount || 0);
    }
    return { subtotal, discount, tax, total };
  }, [items]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={meta.label}
      description={`Printable ${meta.label.toLowerCase()} for Folio ${folioNumber}`}
      size="lg"
    >
      <div className="space-y-4">
        {/* Printable Paper Area */}
        <div className="stayhub-print-target p-6 sm:p-8 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-xs space-y-5 font-sans">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#881326]" />
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  {propertyName}
                </h2>
              </div>
              <p className="text-xs font-semibold text-[#881326]">{meta.documentTitle}</p>
            </div>

            <div className="sm:text-right text-xs text-slate-600 space-y-0.5">
              <p className="font-mono font-bold text-slate-900">Folio: {folioNumber}</p>
              <p>Bill Type: {meta.label}</p>
              <p>Date: {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Guest
              </span>
              <span className="font-bold text-slate-900">{guestName || "Guest"}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Room / Location
              </span>
              <span className="font-bold text-slate-900">
                {roomNumber ? `Room ${roomNumber}` : "Hotel Property"}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b-2 border-slate-800 text-slate-900 text-left font-bold">
                  <th className="pb-2">Description</th>
                  <th className="pb-2 text-right">Qty</th>
                  <th className="pb-2 text-right">Rate</th>
                  <th className="pb-2 text-right">Tax</th>
                  <th className="pb-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3">
                      <span className="font-medium text-slate-900 block">{item.description}</span>
                      {item.charge_date && (
                        <span className="text-[10px] text-slate-500">{item.charge_date}</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">{item.quantity}</td>
                    <td className="py-2.5 text-right">
                      {currency} {Number(item.unit_price).toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right">
                      {currency} {Number(item.tax_amount).toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right font-bold text-slate-900">
                      {currency} {Number(item.total_amount).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-200">
            <div className="w-full sm:w-64 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-medium">
                  {currency} {totals.subtotal.toFixed(2)}
                </span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-medium">
                    - {currency} {totals.discount.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Tax (GST)</span>
                <span className="font-medium">
                  {currency} {totals.tax.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-black text-slate-900 pt-2 border-t border-slate-300">
                <span>{meta.label} Total</span>
                <span>
                  {currency} {totals.total.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions (Hidden on Print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 print:hidden">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={issuing}>
            Close
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {onIssueInvoice && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void onIssueInvoice()}
                disabled={issuing || items.length === 0}
              >
                {issuing ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5 mr-1.5" />
                )}
                Save Official Tax Invoice
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => window.print()}
              disabled={items.length === 0}
            >
              <Printer className="w-3.5 h-3.5 mr-1.5" />
              Print {meta.label}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
