"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import {
  ChoicePillGroup,
  FormErrorBanner,
  StaffPickerGrid,
  type PillOption,
} from "@/components/ui/form-shell";
import {
  HousekeepingTask,
  StaffOption,
  HousekeepingPriority,
} from "@/lib/housekeeping/types";
import { assignHousekeepingTaskAction } from "@/lib/housekeeping/actions";
import { UserCheck, Loader2, BedDouble } from "lucide-react";

interface AssignTaskModalProps {
  task: HousekeepingTask | null;
  isOpen: boolean;
  onClose: () => void;
  staffList: StaffOption[];
  propertyId: string;
  onSuccess?: () => void;
}

const PRIORITY_OPTIONS: PillOption<HousekeepingPriority>[] = [
  {
    value: "LOW",
    label: "Low",
    activeClass: "bg-slate-600 text-white border-slate-600",
  },
  {
    value: "NORMAL",
    label: "Normal",
    activeClass: "bg-sky-600 text-white border-sky-600",
  },
  {
    value: "HIGH",
    label: "High",
    activeClass: "bg-amber-600 text-white border-amber-600",
  },
  {
    value: "URGENT",
    label: "Urgent (VIP)",
    activeClass: "bg-rose-600 text-white border-rose-600",
  },
];

export function AssignTaskModal({
  task,
  isOpen,
  onClose,
  staffList,
  propertyId,
  onSuccess,
}: AssignTaskModalProps) {
  const [assignedTo, setAssignedTo] = React.useState<string>(task?.assigned_to || "");
  const [priority, setPriority] = React.useState<HousekeepingPriority>(task?.priority || "NORMAL");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const staffMembers = React.useMemo(
    () =>
      staffList.map((s) => ({
        id: s.userId,
        name: s.fullName,
        subtitle: s.roleCode.replace(/_/g, " "),
      })),
    [staffList]
  );

  if (!task) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignedTo) {
      setError("Please tap a staff member to assign this task.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const res = await assignHousekeepingTaskAction({
      propertyId,
      taskId: task.id,
      assignedTo,
      priority,
    });

    setIsSubmitting(false);

    if (!res.success) {
      setError(res.error || "Failed to assign task");
      return;
    }

    if (onSuccess) onSuccess();
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={`Assign Room ${task.room?.room_number || ""}`}
      description="Tap a staff member below to assign this cleaning work immediately."
      icon={<UserCheck className="h-4.5 w-4.5" />}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormErrorBanner message={error} />

        {/* Room Task Summary Strip */}
        <div className="p-3.5 rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-lg bg-[#881326]/12 text-[#881326] dark:bg-[#E6CA8B]/15 dark:text-[#E6CA8B] flex items-center justify-center">
              <BedDouble className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-[var(--foreground)]">
                Room {task.room?.room_number} · {task.room?.room_type?.name || "Room"}
              </p>
              <p className="text-[11.5px] text-[var(--foreground-muted)]">
                Floor {task.room?.floor?.floor_number || 1}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#881326] text-white">
            {task.task_type.replace(/_/g, " ")}
          </span>
        </div>

        <div>
          <Label required>Tap Housekeeper to Assign</Label>
          <StaffPickerGrid
            members={staffMembers}
            value={assignedTo}
            onChange={setAssignedTo}
            disabled={isSubmitting}
          />
        </div>

        <div>
          <Label>Task Priority</Label>
          <ChoicePillGroup
            options={PRIORITY_OPTIONS}
            value={priority}
            onChange={setPriority}
            columns={4}
            disabled={isSubmitting}
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting} className="px-5">
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Assigning...
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4 mr-2" />
                Confirm Assignment
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
