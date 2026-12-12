"use client";

import * as React from "react";
import { Input, Label } from "@/components/ui/input";
import {
  formatIfscInput,
  formatPanInput,
  formatStaffAadhaarInput,
  normalizeIfscCode,
  normalizePanNumber,
  normalizeStaffAadhaar,
  type StaffKycBankFields,
} from "@/lib/staff/kyc-validation";
import { CheckCircle2, IdCard, Landmark } from "lucide-react";

interface StaffKycBankFieldsSectionProps {
  value: StaffKycBankFields;
  onChange: (next: StaffKycBankFields) => void;
  staffFullName?: string;
  disabled?: boolean;
}

export function StaffKycBankFieldsSection({
  value,
  onChange,
  staffFullName,
  disabled = false,
}: StaffKycBankFieldsSectionProps) {
  const aadhaarDigits = normalizeStaffAadhaar(value.aadhaar_number) || "";
  const aadhaarValid = /^\d{12}$/.test(aadhaarDigits);
  const panVal = normalizePanNumber(value.pan_number) || "";
  const panValid = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panVal);
  const ifscVal = normalizeIfscCode(value.bank_ifsc_code) || "";
  const ifscValid = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscVal);

  const updateField = <K extends keyof StaffKycBankFields>(
    key: K,
    val: StaffKycBankFields[K]
  ) => {
    onChange({ ...value, [key]: val });
  };

  return (
    <div className="space-y-4">
      {/* ── SECTION 1: AADHAAR & PAN KYC (ALWAYS OPEN) ── */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/30 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IdCard className="h-4 w-4 text-amber-500 shrink-0" />
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--foreground)]">
              Identity KYC (Aadhaar &amp; PAN)
            </h4>
          </div>
          <span className="text-[10px] font-semibold text-[var(--foreground-muted)] px-2 py-0.5 rounded-full bg-[var(--card)] border border-[var(--border)]">
            Optional — Can add later
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <Label className="mb-0">Aadhaar Number (12 Digits)</Label>
              {aadhaarDigits.length > 0 && (
                <span
                  className={`text-[10px] font-mono font-bold inline-flex items-center gap-1 ${
                    aadhaarValid ? "text-emerald-500" : "text-amber-500"
                  }`}
                >
                  {aadhaarValid && <CheckCircle2 className="h-3 w-3" />}
                  {aadhaarDigits.length}/12
                </span>
              )}
            </div>
            <Input
              inputMode="numeric"
              maxLength={14}
              disabled={disabled}
              placeholder="1234 5678 9012"
              value={formatStaffAadhaarInput(value.aadhaar_number || "")}
              onChange={(e) =>
                updateField("aadhaar_number", formatStaffAadhaarInput(e.target.value))
              }
              className="font-mono tracking-wider"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <Label className="mb-0">PAN Card Number</Label>
              {panVal.length > 0 && (
                <span
                  className={`text-[10px] font-mono font-bold inline-flex items-center gap-1 ${
                    panValid ? "text-emerald-500" : "text-amber-500"
                  }`}
                >
                  {panValid && <CheckCircle2 className="h-3 w-3" />}
                  {panVal.length}/10
                </span>
              )}
            </div>
            <Input
              maxLength={10}
              disabled={disabled}
              placeholder="ABCDE1234F"
              value={formatPanInput(value.pan_number || "")}
              onChange={(e) =>
                updateField("pan_number", formatPanInput(e.target.value))
              }
              className="font-mono uppercase tracking-wider"
            />
          </div>
        </div>
      </div>

      {/* ── SECTION 2: BANK ACCOUNT DETAILS (ALWAYS OPEN) ── */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/30 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-emerald-500 shrink-0" />
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--foreground)]">
              Staff Bank Account Details
            </h4>
          </div>
          {staffFullName && !value.bank_account_holder_name && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => updateField("bank_account_holder_name", staffFullName)}
              className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
            >
              Use &ldquo;{staffFullName}&rdquo; as Account Holder
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <Label>Account Holder Name</Label>
            <Input
              disabled={disabled}
              placeholder="Name as on bank passbook"
              value={value.bank_account_holder_name || ""}
              onChange={(e) =>
                updateField("bank_account_holder_name", e.target.value)
              }
            />
          </div>

          <div>
            <Label>Bank Name</Label>
            <Input
              disabled={disabled}
              placeholder="e.g. State Bank of India"
              value={value.bank_name || ""}
              onChange={(e) => updateField("bank_name", e.target.value)}
            />
          </div>

          <div>
            <Label>Bank Account Number</Label>
            <Input
              disabled={disabled}
              placeholder="e.g. 123456789012"
              value={value.bank_account_number || ""}
              onChange={(e) => updateField("bank_account_number", e.target.value)}
              className="font-mono"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <Label className="mb-0">IFSC Code</Label>
              {ifscVal.length > 0 && (
                <span
                  className={`text-[10px] font-mono font-bold inline-flex items-center gap-1 ${
                    ifscValid ? "text-emerald-500" : "text-amber-500"
                  }`}
                >
                  {ifscValid && <CheckCircle2 className="h-3 w-3" />}
                  {ifscVal.length}/11
                </span>
              )}
            </div>
            <Input
              maxLength={11}
              disabled={disabled}
              placeholder="e.g. SBIN0001234"
              value={formatIfscInput(value.bank_ifsc_code || "")}
              onChange={(e) =>
                updateField("bank_ifsc_code", formatIfscInput(e.target.value))
              }
              className="font-mono uppercase tracking-wider"
            />
          </div>

          <div>
            <Label>Branch Name (Optional)</Label>
            <Input
              disabled={disabled}
              placeholder="e.g. Purulia Main Branch"
              value={value.bank_branch_name || ""}
              onChange={(e) => updateField("bank_branch_name", e.target.value)}
            />
          </div>

          <div>
            <Label>UPI ID (Optional)</Label>
            <Input
              disabled={disabled}
              placeholder="e.g. staff@okicici"
              value={value.upi_id || ""}
              onChange={(e) => updateField("upi_id", e.target.value)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

