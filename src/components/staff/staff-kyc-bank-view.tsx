"use client";

import * as React from "react";
import { StaffMember } from "@/lib/staff/types";
import {
  formatStaffAadhaarInput,
  getStaffKycStatus,
  validateStaffKycAndBankInput,
  type StaffKycBankFields,
} from "@/lib/staff/kyc-validation";
import { updateStaffKycAndBankAction } from "@/lib/staff/actions";
import { StaffKycBankFieldsSection } from "./staff-kyc-bank-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  CheckCircle2,
  IdCard,
  Landmark,
  Loader2,
  Save,
  Search,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface StaffKycBankViewProps {
  propertyId: string;
  staffList: StaffMember[];
  onRefresh: () => void;
}

function toInitialDraft(staff: StaffMember): StaffKycBankFields {
  return {
    aadhaar_number: staff.aadhaar_number ? formatStaffAadhaarInput(staff.aadhaar_number) : "",
    pan_number: staff.pan_number || "",
    bank_account_holder_name: staff.bank_account_holder_name || "",
    bank_name: staff.bank_name || "",
    bank_account_number: staff.bank_account_number || "",
    bank_ifsc_code: staff.bank_ifsc_code || "",
    bank_branch_name: staff.bank_branch_name || "",
    upi_id: staff.upi_id || "",
  };
}

function StaffKycBankCard({
  propertyId,
  staff,
  onSaved,
}: {
  propertyId: string;
  staff: StaffMember;
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const [draft, setDraft] = React.useState<StaffKycBankFields>(() => toInitialDraft(staff));
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setDraft(toInitialDraft(staff));
  }, [staff]);

  const initialDraft = React.useMemo(() => toInitialDraft(staff), [staff]);
  const isDirty = JSON.stringify(draft) !== JSON.stringify(initialDraft);
  const kycInfo = getStaffKycStatus(draft);
  const fullName = `${staff.first_name} ${staff.last_name}`.trim();

  const handleSave = async () => {
    const check = validateStaffKycAndBankInput(draft);
    if (!check.valid) {
      toastError("Validation Error", check.error || "Please check Aadhaar, PAN, or Bank details.");
      return;
    }

    setSaving(true);
    const res = await updateStaffKycAndBankAction(propertyId, staff.id, check.normalized);
    setSaving(false);

    if (!res.success) {
      toastError("Save Failed", res.error || "Could not update KYC & bank details.");
      return;
    }

    success("Saved", `Updated KYC & Bank details for ${fullName}.`);
    onSaved();
  };

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#881326] to-[#A4243B] text-white font-black text-sm flex items-center justify-center shrink-0">
            {(staff.first_name?.[0] || "") + (staff.last_name?.[0] || "")}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-extrabold text-sm text-[var(--foreground)]">{fullName}</h4>
              <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">
                {staff.employee_code}
              </span>
            </div>
            <p className="text-xs text-[var(--foreground-muted)] mt-0.5">
              {staff.designation || "Hotel Staff"}
              {staff.department?.name ? ` • ${staff.department.name}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border",
              kycInfo.hasAadhaar
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/25"
                : "bg-muted/50 text-muted-foreground border-border"
            )}
          >
            <IdCard className="h-3 w-3" />
            Aadhaar {kycInfo.hasAadhaar ? "✓" : "Pending"}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border",
              kycInfo.hasPan
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/25"
                : "bg-muted/50 text-muted-foreground border-border"
            )}
          >
            PAN {kycInfo.hasPan ? "✓" : "Pending"}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border",
              kycInfo.hasBank
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/25"
                : "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/25"
            )}
          >
            <Landmark className="h-3 w-3" />
            Bank {kycInfo.hasBank ? "✓" : "Pending"}
          </span>
        </div>
      </div>

      {/* Always-Open Aadhaar, PAN & Bank Inputs */}
      <StaffKycBankFieldsSection
        value={draft}
        onChange={setDraft}
        staffFullName={fullName}
        disabled={saving}
      />

      <div className="flex items-center justify-between gap-3 pt-2">
        <div className="text-[11px] text-[var(--foreground-muted)]">
          {staff.kyc_updated_at
            ? `Last updated ${new Date(staff.kyc_updated_at).toLocaleDateString()}`
            : "Not saved yet"}
        </div>
        <Button
          type="button"
          size="sm"
          disabled={saving || !isDirty}
          onClick={handleSave}
          className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs h-9 px-4"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5 mr-1.5" />
          )}
          {isDirty ? "Save KYC & Bank" : "Saved"}
        </Button>
      </div>
    </div>
  );
}

export function StaffKycBankView({
  propertyId,
  staffList,
  onRefresh,
}: StaffKycBankViewProps) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | "MISSING" | "COMPLETE">("ALL");

  const stats = React.useMemo(() => {
    let complete = 0;
    let missing = 0;
    for (const s of staffList) {
      const info = getStaffKycStatus(s);
      if (info.status === "COMPLETE") complete += 1;
      else missing += 1;
    }
    return { complete, missing, total: staffList.length };
  }, [staffList]);

  const filtered = React.useMemo(() => {
    return staffList.filter((s) => {
      const info = getStaffKycStatus(s);
      if (statusFilter === "COMPLETE" && info.status !== "COMPLETE") return false;
      if (statusFilter === "MISSING" && info.status === "COMPLETE") return false;

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const hay = `${s.first_name} ${s.last_name} ${s.employee_code} ${s.designation || ""} ${
          s.pan_number || ""
        } ${s.bank_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [staffList, statusFilter, search]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="p-4 rounded-xl bg-card border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer",
              statusFilter === "ALL"
                ? "bg-[var(--primary)] text-white"
                : "bg-muted text-muted-foreground hover:text-foreground"
            )}
          >
            All Staff ({stats.total})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("MISSING")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer",
              statusFilter === "MISSING"
                ? "bg-amber-600 text-white"
                : "bg-muted text-amber-600 dark:text-amber-300 hover:bg-amber-500/10"
            )}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            Pending KYC / Bank ({stats.missing})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("COMPLETE")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer",
              statusFilter === "COMPLETE"
                ? "bg-emerald-600 text-white"
                : "bg-muted text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/10"
            )}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Complete ({stats.complete})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff name, code, PAN, bank..."
            className="pl-9 h-9 text-xs"
          />
        </div>
      </div>

      {/* Open Inline Cards */}
      {filtered.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed bg-card text-sm text-muted-foreground">
          No staff members match the selected filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((staff) => (
            <StaffKycBankCard
              key={staff.id}
              propertyId={propertyId}
              staff={staff}
              onSaved={onRefresh}
            />
          ))}
        </div>
      )}
    </div>
  );
}

