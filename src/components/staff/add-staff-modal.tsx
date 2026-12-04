"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  ChoicePillGroup,
  FormErrorBanner,
  type PillOption,
} from "@/components/ui/form-shell";
import { StaffDepartment, EmploymentType } from "@/lib/staff/types";
import { createStaffMemberAction } from "@/lib/staff/actions";
import { Loader2, Mail, Phone, UserPlus, UsersRound } from "lucide-react";

interface AddStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  propertyId: string;
  departments: StaffDepartment[];
  onSuccess: () => void;
}

const EMPLOYMENT_OPTIONS: PillOption<EmploymentType>[] = [
  { value: "FULL_TIME", label: "Full Time" },
  { value: "PART_TIME", label: "Part Time" },
  { value: "CONTRACT", label: "Contractor" },
  { value: "SEASONAL", label: "Seasonal" },
  { value: "INTERN", label: "Intern" },
];

export function AddStaffModal({
  isOpen,
  onClose,
  propertyId,
  departments,
  onSuccess,
}: AddStaffModalProps) {
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [employeeCode, setEmployeeCode] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState("");
  const [designation, setDesignation] = React.useState("");
  const [employmentType, setEmploymentType] = React.useState<EmploymentType>("FULL_TIME");
  const [notes, setNotes] = React.useState("");

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError("First and last name are required.");
      return;
    }

    setLoading(true);
    setError(null);

    const res = await createStaffMemberAction(propertyId, {
      property_id: propertyId,
      first_name: firstName,
      last_name: lastName,
      employee_code: employeeCode.trim() || undefined,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      department_id: departmentId || undefined,
      designation: designation.trim() || undefined,
      employment_type: employmentType,
      notes: notes.trim() || undefined,
    });

    setLoading(false);

    if (!res.success) {
      setError(res.error || "Failed to add employee.");
      return;
    }

    setFirstName("");
    setLastName("");
    setEmployeeCode("");
    setEmail("");
    setPhone("");
    setDepartmentId("");
    setDesignation("");
    setNotes("");
    onSuccess();
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Add New Staff Member"
      description="Register an employee into this branch directory and assign their department."
      icon={<UsersRound className="h-4.5 w-4.5" />}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormErrorBanner message={error} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label required>First Name</Label>
            <Input
              required
              placeholder="e.g. Subhajit"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </div>
          <div>
            <Label required>Last Name</Label>
            <Input
              required
              placeholder="e.g. Mondal"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Job Role / Designation</Label>
            <Input
              placeholder="e.g. Front Desk Associate, Room Attendant"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
            />
          </div>
          <div>
            <Label>Employee Code (Optional)</Label>
            <Input
              placeholder="Auto-generated if left blank"
              value={employeeCode}
              onChange={(e) => setEmployeeCode(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Phone Number</Label>
            <Input
              type="tel"
              leftElement={<Phone className="h-4 w-4" />}
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <Label>Email Address</Label>
            <Input
              type="email"
              leftElement={<Mail className="h-4 w-4" />}
              placeholder="staff@rudrikhotels.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        {departments.length > 0 && (
          <div>
            <Label>Department</Label>
            <div className="flex flex-wrap gap-2">
              {departments.map((d) => {
                const selected = departmentId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDepartmentId(selected ? "" : d.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      selected
                        ? "bg-[#881326] text-white border-[#881326] shadow-xs"
                        : "bg-[var(--secondary)] text-[var(--foreground)] border-[var(--border)] hover:border-[#881326]/50"
                    }`}
                  >
                    {d.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <Label>Employment Type</Label>
          <ChoicePillGroup
            options={EMPLOYMENT_OPTIONS}
            value={employmentType}
            onChange={setEmploymentType}
            columns="auto"
          />
        </div>

        <div>
          <Label>Operational Notes</Label>
          <Textarea
            rows={2}
            placeholder="Shift preferences, skills, or joining details..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={loading} className="px-5">
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
            ) : (
              <UserPlus className="w-4 h-4 mr-1.5" />
            )}
            Register Staff Member
          </Button>
        </div>
      </form>
    </Modal>
  );
}
