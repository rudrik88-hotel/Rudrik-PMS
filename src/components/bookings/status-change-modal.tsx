"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/input";
import { changeBookingStatusAction } from "@/lib/bookings/actions";
import { AdvanceSettlementInput, Reservation, ReservationStatus } from "@/lib/bookings/types";
import { hasBookingPermission } from "@/lib/bookings/permissions";
import { useAuth } from "@/lib/auth/context";
import { AdvanceSettlementFields } from "./advance-settlement-fields";

interface StatusChangeModalProps {
  open: boolean;
  reservation: Reservation | null;
  propertyId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function StatusChangeModal({
  open,
  reservation,
  propertyId,
  onClose,
  onSuccess,
}: StatusChangeModalProps) {
  const { currentProperty } = useAuth();
  const canApproveRefund = hasBookingPermission(
    currentProperty?.role_code ? [currentProperty.role_code] : [],
    "BOOKING_ADVANCE_REFUND"
  );

  const [newStatus, setNewStatus] = React.useState<ReservationStatus>("CONFIRMED");
  const [reason, setReason] = React.useState("");
  const [settlement, setSettlement] = React.useState<AdvanceSettlementInput>({
    action: "FORFEIT_FULL",
    refundAmount: 0,
    refundMethod: "CASH",
  });
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let isMounted = true;
    if (reservation) {
      void Promise.resolve().then(() => {
        if (!isMounted) return;
        setNewStatus(reservation.status);
        setReason("");
        setSettlement({
          action: "FORFEIT_FULL",
          refundAmount: 0,
          refundMethod: "CASH",
        });
        setError(null);
      });
    }
    return () => {
      isMounted = false;
    };
  }, [reservation, open]);

  if (!reservation) return null;

  const heldAdvance = reservation.advances
    ? reservation.advances
        .filter((a) => a.status === "HELD")
        .reduce((acc, a) => acc + Number(a.amount || 0), 0)
    : Math.max(
        0,
        Number(reservation.advance_paid ?? 0) -
          Number(reservation.advance_retained ?? 0) -
          Number(reservation.advance_refunded ?? 0)
      );

  const isReleaseTransition =
    (newStatus === "CANCELLED" || newStatus === "NO_SHOW") && newStatus !== reservation.status;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReleaseTransition && heldAdvance > 0 && settlement.action === "PARTIAL_REFUND") {
      const refAmt = Number(settlement.refundAmount || 0);
      if (!Number.isFinite(refAmt) || refAmt <= 0 || refAmt >= heldAdvance) {
        setError("Partial refund amount must be greater than 0 and less than the held advance.");
        return;
      }
    }

    setLoading(true);
    setError(null);

    const res = await changeBookingStatusAction(reservation.id, propertyId, newStatus, {
      reason: reason.trim() || undefined,
      advanceSettlement: isReleaseTransition && heldAdvance > 0 ? settlement : undefined,
    });
    setLoading(false);

    if (res.success) {
      onSuccess();
      onClose();
    } else {
      setError(res.error || "Failed to update reservation status.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Update Status: ${reservation.confirmation_number}`}
      size={isReleaseTransition && heldAdvance > 0 ? "md" : "sm"}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-[var(--radius-md)] text-rose-700 text-xs">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
            Select New Status
          </label>
          <Select
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value as ReservationStatus)}
          >
            <option value="CONFIRMED">Confirmed — Active reservation commitment</option>
            <option value="PENDING">Pending — In review or payment pending</option>
            <option value="CANCELLED">Cancelled — Release rooms back to inventory</option>
            <option value="NO_SHOW">No Show — Guest failed to arrive (releases rooms)</option>
            <option value="COMPLETED">Completed — Historical stay finished</option>
          </Select>
        </div>

        {isReleaseTransition && heldAdvance > 0 && (
          <AdvanceSettlementFields
            heldAmount={heldAdvance}
            currency={reservation.currency || "INR"}
            canApproveRefund={canApproveRefund}
            allowKeepHeld={true}
            value={settlement}
            onChange={setSettlement}
            contextLabel={newStatus === "NO_SHOW" ? "no-show" : "cancellation"}
          />
        )}

        {isReleaseTransition && (
          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
              Reason / Remarks (Optional)
            </label>
            <Textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Guest didn't arrive / called to cancel..."
            />
          </div>
        )}

        <div className="text-xs text-[var(--foreground-muted)] p-3 bg-slate-50 dark:bg-slate-900/50 border border-[var(--border)] rounded-[var(--radius-md)]">
          <p className="font-semibold text-[var(--foreground)] mb-0.5">Lifecycle &amp; Audit Guarantee:</p>
          Marking a reservation <strong>NO_SHOW</strong> or <strong>CANCELLED</strong> keeps the full record in audit &amp; financial history while immediately releasing physical room inventory for new guests.
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={loading}>
            {loading ? "Updating..." : "Save Status"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
