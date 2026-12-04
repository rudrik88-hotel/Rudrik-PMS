"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/input";
import {
  ChoicePillGroup,
  FormErrorBanner,
  StaffPickerGrid,
  type PillOption,
} from "@/components/ui/form-shell";
import {
  HousekeepingTaskType,
  HousekeepingPriority,
  StaffOption,
} from "@/lib/housekeeping/types";
import { createHousekeepingTaskAction } from "@/lib/housekeeping/actions";
import { PlusCircle, Loader2, Sparkles } from "lucide-react";

interface RoomOption {
  id: string;
  roomNumber: string;
  roomTypeName: string;
  status: string;
  housekeepingStatus: string;
}

interface NewTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  propertyId: string;
  rooms: RoomOption[];
  staffList: StaffOption[];
  onSuccess?: () => void;
}

const TASK_TYPE_OPTIONS: PillOption<HousekeepingTaskType>[] = [
  { value: "CLEANING", label: "Standard Clean", hint: "Full room turnover" },
  { value: "DEEP_CLEAN", label: "Deep Clean", hint: "Thorough sanitization" },
  { value: "TURNDOWN", label: "Turndown", hint: "Evening refresh" },
  { value: "LINEN_CHANGE", label: "Linen Change", hint: "Fresh sheets & towels" },
  { value: "INSPECTION", label: "Inspection", hint: "Supervisor check" },
  { value: "TOUCHUP", label: "Quick Touchup", hint: "Light tidy up" },
];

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

export function NewTaskModal({
  isOpen,
  onClose,
  propertyId,
  rooms,
  staffList,
  onSuccess,
}: NewTaskModalProps) {
  const [roomId, setRoomId] = React.useState<string>("");
  const [taskType, setTaskType] = React.useState<HousekeepingTaskType>("CLEANING");
  const [priority, setPriority] = React.useState<HousekeepingPriority>("NORMAL");
  const [assignedTo, setAssignedTo] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId) {
      setError("Please select a room for this housekeeping task.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const res = await createHousekeepingTaskAction({
      propertyId,
      roomId,
      taskType,
      priority,
      assignedTo: assignedTo || null,
      notes: notes.trim() || null,
    });

    setIsSubmitting(false);

    if (!res.success) {
      setError(res.error || "Failed to create housekeeping task");
      return;
    }

    if (onSuccess) onSuccess();
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Create Housekeeping Task"
      description="Pick the room, choose cleaning type & priority, and assign a housekeeper."
      icon={<Sparkles className="h-4.5 w-4.5" />}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormErrorBanner message={error} />

        <div>
          <Label required>Which Room Needs Service?</Label>
          <Select
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            disabled={isSubmitting}
          >
            <option value="">-- Choose Room --</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                Room {r.roomNumber} ({r.roomTypeName}) — {r.status} · {r.housekeepingStatus}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label>Type of Housekeeping Work</Label>
          <ChoicePillGroup
            options={TASK_TYPE_OPTIONS}
            value={taskType}
            onChange={setTaskType}
            columns={3}
            disabled={isSubmitting}
          />
        </div>

        <div>
          <Label>Urgency / Priority</Label>
          <ChoicePillGroup
            options={PRIORITY_OPTIONS}
            value={priority}
            onChange={setPriority}
            columns={4}
            disabled={isSubmitting}
          />
        </div>

        <div>
          <Label>Assign Housekeeper (Optional)</Label>
          <StaffPickerGrid
            members={staffMembers}
            value={assignedTo}
            onChange={setAssignedTo}
            allowUnassigned
            unassignedLabel="Leave in Team Pool"
            disabled={isSubmitting}
          />
        </div>

        <div>
          <Label>Special Instructions / Notes</Label>
          <Textarea
            rows={2}
            placeholder="e.g. Extra pillows requested, replace bathrobes, VIP early arrival..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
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
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <PlusCircle className="h-4 w-4 mr-1.5" />
                Create Cleaning Task
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
