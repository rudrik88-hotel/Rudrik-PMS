"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { generateInvoiceAction } from "@/lib/billing/actions";
import { splitFolioCharges } from "@/lib/billing/split-bill";
import type { FolioCharge, InvoiceBillScope } from "@/lib/billing/types";
import { BedDouble, FileText, Layers, Loader2, UtensilsCrossed } from "lucide-react";

interface GenerateInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  propertyId: string;
  folioId: string;
  defaultGuestName?: string;
  defaultEmail?: string;
  charges?: FolioCharge[];
  currency?: string;
  defaultBillScope?: InvoiceBillScope;
  onSuccess: (invoiceId: string) => void;
}

function GenerateInvoiceForm({
  onClose,
  propertyId,
  folioId,
  defaultGuestName = "",
  defaultEmail = "",
  charges = [],
  currency = "INR",
  defaultBillScope = "COMBINED",
  onSuccess,
}: Omit<GenerateInvoiceModalProps, "isOpen">) {
  const [billingName, setBillingName] = React.useState(defaultGuestName);
  const [billingEmail, setBillingEmail] = React.useState(defaultEmail);
  const [billingAddress, setBillingAddress] = React.useState("");
  const [billScope, setBillScope] = React.useState<InvoiceBillScope>(defaultBillScope);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const split = React.useMemo(() => splitFolioCharges(charges), [charges]);
  const hasChargeBreakdown = charges.length > 0;

  const scopeOptions: Array<{
    value: InvoiceBillScope;
    title: string;
    subtitle: string;
    count: number;
    total: number;
    icon: React.ReactNode;
  }> = [
    {
      value: "COMBINED",
      title: "Combined Bill",
      subtitle: "Room stay + all food & services",
      count: split.combinedTotals.count,
      total: split.combinedTotals.total,
      icon: <Layers className="w-4 h-4" />,
    },
    {
      value: "STAY_ONLY",
      title: "Hotel Stay Only",
      subtitle: "Room tariff & stay charges",
      count: split.stayTotals.count,
      total: split.stayTotals.total,
      icon: <BedDouble className="w-4 h-4" />,
    },
    {
      value: "RESTAURANT_ONLY",
      title: "Restaurant & F&B Only",
      subtitle: "POS dining & room service",
      count: split.restaurantTotals.count,
      total: split.restaurantTotals.total,
      icon: <UtensilsCrossed className="w-4 h-4" />,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billingName.trim()) {
      setError("Billing recipient name is required.");
      return;
    }

    setLoading(true);
    setError(null);

    const res = await generateInvoiceAction({
      propertyId,
      folioId,
      billingName: billingName.trim(),
      billingEmail: billingEmail.trim() || undefined,
      billingAddress: billingAddress.trim() || undefined,
      billScope,
    });

    setLoading(false);

    if (!res.success || !res.invoice) {
      setError(res.error || "Failed to generate invoice.");
      return;
    }

    onSuccess(res.invoice.id);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      <div>
        <label className="block text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider mb-1.5">
          Invoice Type (Separate Stay vs Restaurant)
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {scopeOptions.map((opt) => {
            const disabled = hasChargeBreakdown && opt.count === 0;
            const selected = billScope === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={disabled}
                onClick={() => setBillScope(opt.value)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  selected
                    ? "border-[#881326] bg-[#881326]/10 ring-1 ring-[#881326]"
                    : "border-[var(--border)] bg-[var(--background)] hover:border-[#881326]/40"
                } ${disabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"}`}
              >
                <div className="flex items-center justify-between gap-1 text-[#881326] mb-1">
                  {opt.icon}
                  {hasChargeBreakdown && (
                    <span className="text-[11px] font-mono font-bold text-[var(--foreground)]">
                      {currency} {opt.total.toFixed(0)}
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-[var(--foreground)] leading-tight">
                  {opt.title}
                </p>
                <p className="text-[10.5px] text-[var(--foreground-muted)] mt-0.5 leading-snug">
                  {hasChargeBreakdown ? `${opt.count} item${opt.count === 1 ? "" : "s"}` : opt.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider mb-1.5">
          Billed To / Full Name <span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          value={billingName}
          onChange={(e) => setBillingName(e.target.value)}
          placeholder="Guest or Company Name"
          className="stayhub-input-base h-10 text-sm"
          required
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider mb-1.5">
          Billing Email
        </label>
        <input
          type="email"
          value={billingEmail}
          onChange={(e) => setBillingEmail(e.target.value)}
          placeholder="billing@example.com"
          className="stayhub-input-base h-10 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider mb-1.5">
          Billing Address / Tax GSTIN (Optional)
        </label>
        <textarea
          rows={2}
          value={billingAddress}
          onChange={(e) => setBillingAddress(e.target.value)}
          placeholder="Billing address, company GSTIN/VAT number..."
          className="stayhub-input-base resize-none text-sm"
        />
      </div>

      {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="sm"
          type="submit"
          disabled={loading}
          className="bg-amber-600 hover:bg-amber-500 text-white"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <FileText className="w-4 h-4 mr-1.5" />}
          Generate Invoice
        </Button>
      </div>
    </form>
  );
}

export function GenerateInvoiceModal(props: GenerateInvoiceModalProps) {
  return (
    <Modal
      open={props.isOpen}
      onClose={props.onClose}
      title="Generate Final Invoice"
      description="Create a snapshot tax invoice from active charges and payments on this folio."
      size="md"
    >
      {props.isOpen && (
        <GenerateInvoiceForm
          onClose={props.onClose}
          propertyId={props.propertyId}
          folioId={props.folioId}
          defaultGuestName={props.defaultGuestName}
          defaultEmail={props.defaultEmail}
          onSuccess={props.onSuccess}
        />
      )}
    </Modal>
  );
}
