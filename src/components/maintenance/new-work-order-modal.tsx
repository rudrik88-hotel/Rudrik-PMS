"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  ChoicePillGroup,
  StaffPickerGrid,
  type PillOption,
} from "@/components/ui/form-shell";
import { useToast } from "@/components/ui/toast";
import { createWorkOrderAction } from "@/lib/maintenance/actions";
import {
  MaintenanceCategory,
  MaintenancePriority,
  CreateWorkOrderInput,
} from "@/lib/maintenance/types";
import { StaffOption } from "@/lib/maintenance/queries";
import { Wrench } from "lucide-react";

interface RoomOption {
  id: string;
  room_number: string;
  room_type?: { name: string } | null;
}

interface NewWorkOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  propertyId: string;
  rooms: RoomOption[];
  staff: StaffOption[];
  preselectedRoomId?: string;
  onSuccess?: () => void;
}

const CATEGORIES: PillOption<MaintenanceCategory>[] = [
  { value: "HVAC", label: "AC / Heating" },
  { value: "PLUMBING", label: "Plumbing / Leaks" },
  { value: "ELECTRICAL", label: "Electrical / Power" },
  { value: "DOOR_LOCK", label: "Doors & Locks" },
  { value: "TV", label: "TV / Cable" },
  { value: "WIFI_NETWORK", label: "Wi-Fi / Router" },
  { value: "LIGHTING", label: "Lights / Bulbs" },
  { value: "APPLIANCE", label: "Appliances" },
  { value: "FURNITURE", label: "Furniture" },
  { value: "CIVIL", label: "Paint / Tiles" },
  { value: "SAFETY", label: "Safety / Alarm" },
  { value: "OTHER", label: "Other" },
];

const PRIORITIES: PillOption<MaintenancePriority>[] = [
  {
    value: "LOW",
    label: "Low",
    hint: "Minor cosmetic",
    activeClass: "bg-slate-600 text-white border-slate-600",
  },
  {
    value: "NORMAL",
    label: "Normal",
    hint: "Standard repair",
    activeClass: "bg-sky-600 text-white border-sky-600",
  },
  {
    value: "HIGH",
    label: "High",
    hint: "Guest comfort issue",
    activeClass: "bg-amber-600 text-white border-amber-600",
  },
  {
    value: "URGENT",
    label: "Urgent",
    hint: "Leak / Safety risk",
    activeClass: "bg-rose-600 text-white border-rose-600",
  },
];

export function NewWorkOrderModal(props: NewWorkOrderModalProps) {
  if (!props.isOpen) return null;
  return <NewWorkOrderModalInner key={props.preselectedRoomId || "new-wo"} {...props} />;
}

function NewWorkOrderModalInner({
  isOpen,
  onClose,
  propertyId,
  rooms,
  staff,
  preselectedRoomId,
  onSuccess,
}: NewWorkOrderModalProps) {
  const { success, error } = useToast();
  const [roomId, setRoomId] = React.useState<string>(preselectedRoomId || "");
  const [title, setTitle] = React.useState<string>("");
  const [description, setDescription] = React.useState<string>("");
  const [category, setCategory] = React.useState<MaintenanceCategory>("HVAC");
  const [priority, setPriority] = React.useState<MaintenancePriority>("NORMAL");
  const [assignedTo, setAssignedTo] = React.useState<string>("");
  const [scheduledFor, setScheduledFor] = React.useState<string>("");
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
    if (!title.trim()) {
      error("Validation Error", "Please enter a short summary of the repair issue.");
      return;
    }

    setLoading(true);
    try {
      const input: CreateWorkOrderInput = {
        propertyId,
        title: title.trim(),
        description: description.trim() || undefined,
        category,
        priority,
        roomId: roomId || null,
        assignedTo: assignedTo || null,
        scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : null,
      };

      const result = await createWorkOrderAction(input);
      if (!result.success) {
        error("Failed to Create Work Order", result.error || "An unexpected error occurred.");
        return;
      }

      success("Work Order Created", `Work order "${title}" created successfully.`);

      setTitle("");
      setDescription("");
      setAssignedTo("");
      setScheduledFor("");
      onClose();
      if (onSuccess) onSuccess();
    } catch {
      error("Error", "Failed to submit work order.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Report Repair / Maintenance Issue"
      description="Describe what needs fixing, tap the issue type, and optionally assign a technician."
      icon={<Wrench className="h-4.5 w-4.5" />}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label required>What Needs Fixing?</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. AC dripping water, Bathroom tap loose"
              required
            />
          </div>

          <div>
            <Label>Room or Area</Label>
            <Select
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
            >
              <option value="">Common Area (Lobby, Hallway, Dining)</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.room_number} {r.room_type ? `(${r.room_type.name})` : ""}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <Label required>Issue Category</Label>
          <ChoicePillGroup
            options={CATEGORIES}
            value={category}
            onChange={setCategory}
            columns="auto"
          />
        </div>

        <div>
          <Label required>Urgency / Priority</Label>
          <ChoicePillGroup
            options={PRIORITIES}
            value={priority}
            onChange={setPriority}
            columns={4}
          />
        </div>

        <div>
          <Label>Assign Technician (Optional)</Label>
          <StaffPickerGrid
            members={staffMembers}
            value={assignedTo}
            onChange={setAssignedTo}
            allowUnassigned
            unassignedLabel="Leave Open in Queue"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Scheduled Target Date / Time</Label>
            <Input
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
            />
          </div>
          <div>
            <Label>Details &amp; Notes</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Extra symptoms or room access timing..."
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading} className="px-5">
            <Wrench className="h-4 w-4 mr-1.5" />
            Create Work Order
          </Button>
        </div>
      </form>
    </Modal>
  );
}
