"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { FolioPayment } from "@/lib/billing/types";
import { refundFolioPaymentAction } from "@/lib/billing/actions";
import { RotateCcw, Loader2, AlertTriangle } from "lucide-react";

interface RefundModalProps {
  isOpen: boolean;
  onClose: () => void;
  propertyId: string;
  folioId: string;
  payment: FolioPayment;
  onSuccess: () => void;
}

function generateRefundToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "ref-" + Math.random().toString(36).substring(2, 15) + "-" + Date.now();
}

interface SubmittedRefundOperation {
  paymentId: string;
  propertyId: string;
  amount: string;
  reason: string;
  gateway: string;
  idempotencyKey: string;
}

export function RefundModal({
  isOpen,
  onClose,
  propertyId,
  folioId,
  payment,
  onSuccess,
}: RefundModalProps) {
  const [amount, setAmount] = React.useState(payment.amount.toFixed(2));
  const [reason, setReason] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // FIX-04: Refund Idempotency Key Lifecycle
  // Key is bound to the complete immutable financial operation.
  // Any change to amount, reason, payment, or gateway rotates the key.
  // Exact retries of the identical failed operation preserve the original key.
  const [idempotencyKey, setIdempotencyKey] = React.useState<string>(generateRefundToken);
  const [submittedOp, setSubmittedOp] = React.useState<SubmittedRefundOperation | null>(null);

  // Reset key, submitted state, and form values whenever modal is opened
  React.useEffect(() => {
    if (isOpen) {
      setAmount(payment.amount.toFixed(2));
      setReason("");
      setError(null);
      setIdempotencyKey(generateRefundToken());
      setSubmittedOp(null);
    }
  }, [isOpen, payment.id, payment.amount, payment.gateway]);

  // Requirement 6: Block online gateway refunds pending Phase 3 outbound dispatcher
  // Cash and bank transfer refunds are confirmed immediately; online gateways are disabled.
  const isGatewayPayment = Boolean(
    (payment.gateway && payment.gateway !== "OFFLINE") ||
    payment.payment_method === "ONLINE" ||
    payment.payment_method === "CARD" ||
    payment.payment_method === "UPI" ||
    payment.payment_method === "WALLET"
  );

  // FIX-04: Changing the amount alters the financial operation: rotate key immediately
  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAmount(e.target.value);
    setIdempotencyKey(generateRefundToken());
    setError(null);
  };

  // FIX-04: Changing the reason alters the financial operation: rotate key immediately
  const handleReasonChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setReason(e.target.value);
    setIdempotencyKey(generateRefundToken());
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isGatewayPayment) {
      setError("Automated gateway refunds are disabled pending Phase 3 gateway dispatcher integration.");
      return;
    }

    const parsedAmount = parseFloat(amount) || 0;
    if (parsedAmount <= 0) {
      setError("Refund amount must be greater than zero.");
      return;
    }
    if (!reason.trim()) {
      setError("A reason is required to process a refund.");
      return;
    }

    const trimmedReason = reason.trim();
    const currentGateway = payment.gateway || "OFFLINE";

    // FIX-04: Determine effective idempotency key
    // If the exact same operation is retried, preserve its key.
    // If any operation-defining field changed, use the newly rotated key.
    let effectiveKey = idempotencyKey;
    const isIdenticalRetry =
      submittedOp !== null &&
      submittedOp.paymentId === payment.id &&
      submittedOp.propertyId === propertyId &&
      submittedOp.amount === amount &&
      submittedOp.reason === trimmedReason &&
      submittedOp.gateway === currentGateway;

    if (isIdenticalRetry) {
      effectiveKey = submittedOp.idempotencyKey;
    } else {
      effectiveKey = idempotencyKey;
      setSubmittedOp({
        paymentId: payment.id,
        propertyId,
        amount,
        reason: trimmedReason,
        gateway: currentGateway,
        idempotencyKey: effectiveKey,
      });
    }

    setLoading(true);
    setError(null);

    const res = await refundFolioPaymentAction({
      propertyId,
      folioId,
      paymentId: payment.id,
      amount: parsedAmount,
      reason: trimmedReason,
      idempotencyKey: effectiveKey,
    });

    setLoading(false);

    if (!res.success) {
      setError(res.error || "Failed to process refund.");
      return;
    }

    onSuccess();
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Process Payment Refund"
      description={`Refund transaction ${payment.payment_reference} (${payment.payment_method}).`}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {isGatewayPayment && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-[var(--radius-md)] text-xs text-amber-800 space-y-1">
            <div className="flex items-center font-semibold gap-1.5 text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>Automated Gateway Refunds Disabled</span>
            </div>
            <p>
              Outbound payment gateway integration ({payment.gateway || payment.payment_method}) is scheduled for Phase 3.
              Online refunds cannot be initiated through this interface. Confirmed offline cash and bank transfer refunds are supported.
            </p>
          </div>
        )}

        <div className="p-3 bg-slate-50 border border-[var(--border)] rounded-[var(--radius-md)] text-xs space-y-1">
          <div className="flex justify-between text-[var(--foreground-muted)]">
            <span>Payment Reference</span>
            <span className="font-semibold text-[var(--foreground)]">{payment.payment_reference}</span>
          </div>
          <div className="flex justify-between text-[var(--foreground-muted)]">
            <span>Payment Method</span>
            <span className="font-semibold text-[var(--foreground)]">{payment.payment_method} {payment.gateway ? `(${payment.gateway})` : ""}</span>
          </div>
          <div className="flex justify-between text-[var(--foreground-muted)]">
            <span>Original Amount</span>
            <span className="font-semibold text-[var(--foreground)]">{payment.currency} {payment.amount.toFixed(2)}</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider mb-1.5">
            Refund Amount ({payment.currency})
          </label>
          <input
            type="number"
            min="0.01"
            max={payment.amount}
            step="0.01"
            value={amount}
            onChange={handleAmountChange}
            className="stayhub-input-base h-10 text-sm"
            disabled={isGatewayPayment}
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--foreground)] uppercase tracking-wider mb-1.5">
            Refund Reason <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={2}
            value={reason}
            onChange={handleReasonChange}
            placeholder="Reason for refund (e.g. guest overpayment, early checkout, service compensation)..."
            className="stayhub-input-base resize-none text-sm"
            disabled={isGatewayPayment}
            required
          />
        </div>

        {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            type="submit"
            disabled={loading || isGatewayPayment}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <RotateCcw className="w-4 h-4 mr-1.5" />}
            Confirm Refund
          </Button>
        </div>
      </form>
    </Modal>
  );
}
