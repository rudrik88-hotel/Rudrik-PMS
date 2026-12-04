"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { StaffPickerGrid } from "@/components/ui/form-shell";
import { useToast } from "@/components/ui/toast";
import { assignWorkOrderAction } from "@/lib/maintenance/actions";
import { MaintenanceWorkOrder } from "@/lib/maintenance/types";
import { StaffOption } from "@/lib/maintenance/queries";
import { UserCheck, Wrench } from "lucide-react";

interface AssignWorkOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  workOrder: MaintenanceWorkOrder | null;
  staff: StaffOption[];
  onSuccess?: () => void;
}

export function AssignWorkOrderModal({
  isOpen,
  onClose,
  workOrder,
  staff,
  onSuccess,
}: AssignWorkOrderModalProps) {
  if (!workOrder || !isOpen) return null;

  return (
    <AssignWorkOrderModalInner
      key={workOrder.id}
      isOpen={isOpen}
      onClose={onClose}
      workOrder={workOrder}
      staff={staff}
      onSuccess={onSuccess}
    />
  );
}

function AssignWorkOrderModalInner({
  isOpen,
  onClose,
  workOrder,
  staff,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  workOrder: MaintenanceWorkOrder;
  staff: StaffOption[];
  onSuccess?: () => void;
}) {
  const { success, error } = useToast();
  const [assignedTo, setAssignedTo] = React.useState<string>(workOrder.assigned_to || "");
  const [scheduledFor, setScheduledFor] = React.useState<string>(
    workOrder.scheduled_for ? new Date(workOrder.scheduled_for).toISOString().slice(0, 16) : ""
  );
  const [notes, setNotes] = React.useState<string>("");
  const [loading, setLoading] = React.useState<boolean>(false);

  const staffMembers = React.useMemo(
    () =>
      staff.map((s) => ({
        id: s.id,
        name: s.fullName,
        subtitle: s.role.replace(/_/g, " "),
      })),
    [staff]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignedTo) {
      error("Validation Error", "Please tap a technician or staff member to assign.");
      return;
    }

    setLoading(true);
    try {
      const result = await assignWorkOrderAction({
        workOrderId: workOrder.id,
        assignedTo,
        scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : null,
        notes: notes.trim() || undefined,
      });

      if (!result.success) {
        error("Assignment Failed", result.error || "Failed to assign work order.");
        return;
      }

      success("Technician Assigned", "Work order assigned successfully.");

      onClose();
      if (onSuccess) onSuccess();
    } catch {
      error("Error", "An unexpected error occurred during assignment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Assign Repair Work"
      description={
        workOrder.room
          ? `Room ${workOrder.room.room_number} · ${workOrder.title}`
          : workOrder.title
      }
      icon={<Wrench className="h-4.5 w-4.5" />}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="p-3.5 rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-extrabold text-[var(--foreground)]">{workOrder.title}</p>
            <p className="text-[11.5px] text-[var(--foreground-muted)]">
              {workOrder.room ? `Room ${workOrder.room.room_number}` : "Common Property Area"}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
            {workOrder.category} · {workOrder.priority}
          </span>
        </div>

        <div>
          <Label required>Tap Technician / Staff to Assign</Label>
          <StaffPickerGrid
            members={staffMembers}
            value={assignedTo}
            onChange={setAssignedTo}
            disabled={loading}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Target Completion Date &amp; Time</Label>
            <Input
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
            />
          </div>

          <div>
            <Label>Technician Instructions</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Room key info, parts needed, or timing..."
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading} className="px-5">
            <UserCheck className="h-4 w-4 mr-1.5" />
            Assign Technician
          </Button>
        </div>
      </form>
    </Modal>
  );
}
