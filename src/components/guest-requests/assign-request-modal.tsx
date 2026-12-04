"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import {
  ChoicePillGroup,
  FormErrorBanner,
  StaffPickerGrid,
  type PillOption,
} from "@/components/ui/form-shell";
import { StaffGuestServiceRequest } from "@/lib/guest-services/types";
import { staffAssignGuestRequestAction } from "@/lib/guest-services/actions";
import { UserCheck, Loader2, Filter, Bell } from "lucide-react";

export interface AssignableStaffMember {
  id: string;
  full_name: string;
  email?: string;
  department_code?: string;
  department_name?: string;
  designation?: string;
}

interface AssignRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: StaffGuestServiceRequest;
  propertyId: string;
  staffMembers: AssignableStaffMember[];
  onAssigned: () => void;
}

const DEPARTMENTS: PillOption<string>[] = [
  { value: "HOUSEKEEPING", label: "Housekeeping" },
  { value: "FRONT_DESK", label: "Front Desk" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "RESTAURANT", label: "Restaurant / F&B" },
  { value: "LAUNDRY", label: "Laundry" },
  { value: "CONCIERGE", label: "Concierge" },
  { value: "SPA", label: "Spa" },
  { value: "TRANSPORT", label: "Transport" },
  { value: "MANAGEMENT", label: "Management" },
];

export function AssignRequestModal({
  isOpen,
  onClose,
  request,
  propertyId,
  staffMembers,
  onAssigned,
}: AssignRequestModalProps) {
  const [assignedTo, setAssignedTo] = React.useState<string>(request.assigned_to || "");
  const [department, setDepartment] = React.useState<string>(
    request.assigned_department || request.category || "HOUSEKEEPING"
  );
  const [notes, setNotes] = React.useState<string>("");
  const [showAllStaff, setShowAllStaff] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const cleanStaff = React.useMemo(() => {
    return staffMembers.filter((s) => {
      const name = (s.full_name || "").toLowerCase();
      const email = (s.email || "").toLowerCase();
      if (
        name.startsWith("billing-") ||
        name.startsWith("test-") ||
        email.startsWith("billing-") ||
        email.startsWith("test-")
      ) {
        return false;
      }
      if (
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i.test(name) ||
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i.test(email)
      ) {
        return false;
      }
      return true;
    });
  }, [staffMembers]);

  const displayedStaff = React.useMemo(() => {
    if (!department || showAllStaff) return cleanStaff;

    const deptUpper = department.toUpperCase();
    const filtered = cleanStaff.filter((s) => {
      const sDeptCode = (s.department_code || "").toUpperCase();
      const sDeptName = (s.department_name || "").toUpperCase();
      return (
        sDeptCode === deptUpper ||
        sDeptName === deptUpper ||
        (deptUpper === "HOUSEKEEPING" && (sDeptCode.includes("HK") || sDeptName.includes("HOUSEKEEP"))) ||
        (deptUpper === "MAINTENANCE" && (sDeptCode.includes("MAINT") || sDeptCode.includes("ENG") || sDeptName.includes("ENG"))) ||
        (deptUpper === "FRONT_DESK" && (sDeptCode.includes("FD") || sDeptName.includes("FRONT")))
      );
    });

    if (filtered.length === 0) {
      return cleanStaff;
    }
    return filtered;
  }, [cleanStaff, department, showAllStaff]);

  const pickerMembers = React.useMemo(
    () =>
      displayedStaff.map((s) => ({
        id: s.id,
        name: s.full_name,
        subtitle: s.designation || s.department_name || "Hotel Staff",
      })),
    [displayedStaff]
  );

  const handleAssign = async () => {
    setLoading(true);
    setError(null);

    const res = await staffAssignGuestRequestAction(
      propertyId,
      request.id,
      assignedTo || undefined,
      department || undefined,
      notes || undefined
    );

    setLoading(false);

    if (!res.success) {
      setError(res.error || "Failed to assign request.");
      return;
    }

    onAssigned();
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Assign Guest Service Request"
      description={`Room ${request.room?.room_number || "N/A"} · "${request.title}"`}
      icon={<Bell className="h-4.5 w-4.5" />}
      size="lg"
    >
      <div className="space-y-5">
        <FormErrorBanner message={error} />

        <div className="p-3.5 rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-extrabold text-[var(--foreground)]">{request.title}</p>
            <p className="text-[11.5px] text-[var(--foreground-muted)]">
              Room {request.room?.room_number || "N/A"} · Category: {request.category}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#881326] text-white">
            {request.priority}
          </span>
        </div>

        <div>
          <Label>1. Target Department</Label>
          <ChoicePillGroup
            options={DEPARTMENTS}
            value={department}
            onChange={setDepartment}
            columns="auto"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label className="mb-0">2. Tap Staff Member to Assign</Label>
            {department && cleanStaff.length > displayedStaff.length && (
              <button
                type="button"
                onClick={() => setShowAllStaff(!showAllStaff)}
                className="text-xs text-[#881326] dark:text-[#E6CA8B] hover:underline font-bold flex items-center gap-1 cursor-pointer"
              >
                <Filter className="w-3 h-3" />
                {showAllStaff ? "Filter by Department" : `Show all staff (${cleanStaff.length})`}
              </button>
            )}
          </div>
          <StaffPickerGrid
            members={pickerMembers}
            value={assignedTo}
            onChange={setAssignedTo}
            allowUnassigned
            unassignedLabel="Department Queue Only"
            disabled={loading}
          />
        </div>

        <div>
          <Label>Handover Instructions (Optional)</Label>
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Special guest timing or notes for the assigned staff member..."
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleAssign}
            disabled={loading}
            className="px-5"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
            ) : (
              <UserCheck className="w-4 h-4 mr-1.5" />
            )}
            Confirm Assignment
          </Button>
        </div>
      </div>
    </Modal>
  );
}
