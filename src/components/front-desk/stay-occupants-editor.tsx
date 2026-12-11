"use client";

import * as React from "react";
import {
  CheckCircle2,
  CreditCard,
  Plus,
  ShieldAlert,
  Trash2,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatAadhaarInput,
  GUEST_ID_TYPE_OPTIONS,
  normalizeGuestIdNumber,
  validateSingleGuestId,
  type GuestDocumentType,
  type StayGuestRole,
  type StayOccupantDraft,
} from "@/lib/front-desk/guest-ids";

interface StayOccupantsEditorProps {
  occupants: StayOccupantDraft[];
  onChange: (next: StayOccupantDraft[]) => void;
  totalPartySize?: number;
  disabled?: boolean;
  compact?: boolean;
  lockPrimaryName?: boolean;
  helperNote?: string;
}

export function StayOccupantsEditor({
  occupants,
  onChange,
  totalPartySize = 1,
  disabled = false,
  compact = false,
  lockPrimaryName = false,
  helperNote,
}: StayOccupantsEditorProps) {
  const verifiedCount = React.useMemo(() => {
    return occupants.filter((occ) => {
      const normalized = normalizeGuestIdNumber(occ.idDocumentType, occ.idDocumentNumber);
      if (!normalized) return false;
      return validateSingleGuestId(occ) === null;
    }).length;
  }, [occupants]);

  const handleUpdate = (index: number, patch: Partial<StayOccupantDraft>) => {
    const next = occupants.map((occ, idx) => {
      if (idx !== index) return occ;
      const merged = { ...occ, ...patch };
      if (patch.idDocumentType && patch.idDocumentType === "AADHAAR") {
        merged.idDocumentNumber = formatAadhaarInput(merged.idDocumentNumber);
      }
      return merged;
    });
    onChange(next);
  };

  const handleNumberChange = (index: number, raw: string, idType: GuestDocumentType) => {
    const formatted = idType === "AADHAAR" ? formatAadhaarInput(raw) : raw;
    handleUpdate(index, { idDocumentNumber: formatted });
  };

  const handleAddCompanion = () => {
    const nextIndex = occupants.length + 1;
    onChange([
      ...occupants,
      {
        fullName: "",
        guestRole: "COMPANION",
        idDocumentType: "AADHAAR",
        idDocumentNumber: "",
      },
    ]);
    void nextIndex;
  };

  const handleRemove = (index: number) => {
    if (index === 0) return;
    onChange(occupants.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-3">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-[var(--primary)] shrink-0" />
          <div>
            <h4 className="text-xs font-bold text-[var(--foreground)]">
              Guest Aadhaar &amp; ID Verification
            </h4>
            <p className="text-[11px] text-[var(--foreground-muted)]">
              {helperNote ||
                "Minimum 1 guest ID is required now. Additional companions can be added now or later."}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold border shrink-0 ${
            verifiedCount >= 1
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
              : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
          }`}
        >
          {verifiedCount >= 1 ? (
            <>
              <CheckCircle2 className="h-3 w-3" />
              <span>
                {verifiedCount} ID{verifiedCount === 1 ? "" : "s"} Ready
              </span>
            </>
          ) : (
            <>
              <ShieldAlert className="h-3 w-3" />
              <span>Min 1 ID Required</span>
            </>
          )}
        </span>
      </div>

      {/* Occupant Rows */}
      <div className="space-y-2.5">
        {occupants.map((occ, idx) => {
          const isPrimary = idx === 0 || occ.guestRole === "PRIMARY";
          const idError = validateSingleGuestId(occ);
          const normalized = normalizeGuestIdNumber(occ.idDocumentType, occ.idDocumentNumber);
          const isAadhaar = occ.idDocumentType === "AADHAAR";
          const digitsCount = isAadhaar ? normalized.replace(/\D/g, "").length : normalized.length;
          const activePlaceholder =
            GUEST_ID_TYPE_OPTIONS.find((o) => o.value === occ.idDocumentType)?.placeholder ||
            "Document Number";

          return (
            <div
              key={occ.id || `occ-${idx}`}
              className={`rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] ${
                compact ? "p-3" : "p-3.5"
              } space-y-2.5`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                      isPrimary
                        ? "bg-[#881326]/10 text-[#881326] dark:text-[#E6CA8B] border border-[#881326]/20"
                        : "bg-[var(--secondary)] text-[var(--foreground-muted)]"
                    }`}
                  >
                    <UserCheck className="h-3 w-3" />
                    {isPrimary ? "Primary Guest" : `Guest ${idx + 1}`}
                  </span>

                  {!isPrimary && (
                    <select
                      value={occ.guestRole}
                      disabled={disabled}
                      onChange={(e) =>
                        handleUpdate(idx, { guestRole: e.target.value as StayGuestRole })
                      }
                      className="h-6 rounded-md border border-[var(--border)] bg-[var(--background)] px-2 text-[10.5px] font-semibold text-[var(--foreground)]"
                    >
                      <option value="COMPANION">Adult Companion</option>
                      <option value="CHILD">Child</option>
                    </select>
                  )}
                </div>

                {!isPrimary && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemove(idx)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 px-1.5 py-0.5 rounded hover:bg-rose-500/10 transition"
                    title="Remove companion guest"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                {/* Guest Name */}
                <div className="sm:col-span-4">
                  <label className="block text-[10.5px] font-semibold text-[var(--foreground-muted)] mb-1">
                    Full Name {isPrimary && <span className="text-rose-500">*</span>}
                  </label>
                  <Input
                    type="text"
                    value={occ.fullName}
                    disabled={disabled || (isPrimary && lockPrimaryName)}
                    onChange={(e) => handleUpdate(idx, { fullName: e.target.value })}
                    placeholder="Guest full name"
                    className="h-9 text-xs"
                  />
                </div>

                {/* ID Document Type */}
                <div className="sm:col-span-4">
                  <label className="block text-[10.5px] font-semibold text-[var(--foreground-muted)] mb-1">
                    ID Type
                  </label>
                  <select
                    value={occ.idDocumentType}
                    disabled={disabled}
                    onChange={(e) =>
                      handleUpdate(idx, { idDocumentType: e.target.value as GuestDocumentType })
                    }
                    className="stayhub-input-base h-9 py-1.5 text-xs"
                  >
                    {GUEST_ID_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* ID Document Number */}
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10.5px] font-semibold text-[var(--foreground-muted)]">
                      {isAadhaar ? "Aadhaar Number (12 digits)" : "ID Number"}
                    </label>
                    {isAadhaar && normalized.length > 0 && (
                      <span
                        className={`text-[10px] font-mono font-bold ${
                          digitsCount === 12 ? "text-emerald-600" : "text-amber-600"
                        }`}
                      >
                        {digitsCount}/12
                      </span>
                    )}
                  </div>
                  <Input
                    type="text"
                    inputMode={isAadhaar ? "numeric" : "text"}
                    maxLength={isAadhaar ? 14 : 40}
                    value={occ.idDocumentNumber}
                    disabled={disabled}
                    onChange={(e) =>
                      handleNumberChange(idx, e.target.value, occ.idDocumentType)
                    }
                    placeholder={activePlaceholder}
                    error={Boolean(idError)}
                    className="h-9 text-xs font-mono tracking-wide"
                  />
                </div>
              </div>

              {idError && (
                <p className="text-[11px] font-medium text-rose-600">{idError}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Companion Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={handleAddCompanion}
          className="h-8 text-xs gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Companion Guest Aadhaar / ID
        </Button>

        {totalPartySize > occupants.length && (
          <span className="text-[11px] text-[var(--foreground-muted)]">
            {totalPartySize} guests in party • remaining {totalPartySize - occupants.length} can be added now or later
          </span>
        )}
      </div>
    </div>
  );
}
