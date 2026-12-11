export type GuestDocumentType =
  | "AADHAAR"
  | "PASSPORT"
  | "DRIVERS_LICENSE"
  | "NATIONAL_ID"
  | "VOTER_ID"
  | "OTHER";

export type StayGuestRole = "PRIMARY" | "COMPANION" | "CHILD";

export interface StayOccupantDraft {
  id?: string;
  guestId?: string | null;
  fullName: string;
  guestRole: StayGuestRole;
  phone?: string;
  idDocumentType: GuestDocumentType;
  idDocumentNumber: string;
}

export const GUEST_ID_TYPE_OPTIONS: Array<{
  value: GuestDocumentType;
  label: string;
  placeholder: string;
}> = [
  {
    value: "AADHAAR",
    label: "Aadhaar Card",
    placeholder: "1234 5678 9012",
  },
  {
    value: "PASSPORT",
    label: "Passport",
    placeholder: "e.g. Z1234567",
  },
  {
    value: "DRIVERS_LICENSE",
    label: "Driving License",
    placeholder: "e.g. WB0120210001234",
  },
  {
    value: "VOTER_ID",
    label: "Voter ID (EPIC)",
    placeholder: "e.g. ABC1234567",
  },
  {
    value: "NATIONAL_ID",
    label: "National ID",
    placeholder: "Government ID Number",
  },
  {
    value: "OTHER",
    label: "Other Gov ID",
    placeholder: "Document Number",
  },
];

export function getIdTypeLabel(idType?: string | null): string {
  const found = GUEST_ID_TYPE_OPTIONS.find((opt) => opt.value === idType);
  return found ? found.label : "Aadhaar / Gov ID";
}

export function normalizeGuestIdNumber(
  idType: GuestDocumentType | string | null | undefined,
  rawValue: string
): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return "";

  if (idType === "AADHAAR") {
    return trimmed.replace(/[\s-]+/g, "");
  }
  return trimmed.toUpperCase();
}

export function formatAadhaarInput(rawValue: string): string {
  const digits = rawValue.replace(/\D/g, "").slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function formatGuestIdForDisplay(
  idType: string | null | undefined,
  rawValue: string | null | undefined,
  masked = false
): string {
  const val = (rawValue || "").trim();
  if (!val) return "Not Provided";

  if (idType === "AADHAAR") {
    const digits = val.replace(/\D/g, "");
    if (digits.length === 12) {
      if (masked) {
        return `XXXX XXXX ${digits.slice(8)}`;
      }
      return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
    }
  }

  if (masked && val.length > 4) {
    return `${"X".repeat(Math.max(2, val.length - 4))}${val.slice(-4)}`;
  }

  return val;
}

export function validateSingleGuestId(entry: {
  fullName: string;
  idDocumentType: GuestDocumentType | string;
  idDocumentNumber: string;
}): string | null {
  const name = entry.fullName.trim();
  const normalized = normalizeGuestIdNumber(entry.idDocumentType, entry.idDocumentNumber);

  if (!normalized) {
    return null;
  }

  if (!name) {
    return "Guest name is required whenever an ID number is entered.";
  }

  if (entry.idDocumentType === "AADHAAR") {
    if (!/^\d{12}$/.test(normalized)) {
      return `${name}: Aadhaar number must be exactly 12 digits.`;
    }
    return null;
  }

  if (normalized.length < 4) {
    return `${name}: ${getIdTypeLabel(entry.idDocumentType)} must be at least 4 characters.`;
  }

  return null;
}

export function validateOccupantsForCheckIn(
  occupants: StayOccupantDraft[],
  options: { requireMinimumOneId?: boolean } = { requireMinimumOneId: true }
): {
  valid: boolean;
  error?: string;
  verifiedCount: number;
  normalizedOccupants: StayOccupantDraft[];
} {
  const requireMinOne = options.requireMinimumOneId !== false;
  const nonEmpty = occupants.filter(
    (o) => o.fullName.trim().length > 0 || o.idDocumentNumber.trim().length > 0
  );

  if (nonEmpty.length === 0) {
    return {
      valid: false,
      error: "At least one guest with a valid Aadhaar / Gov ID is required for check-in.",
      verifiedCount: 0,
      normalizedOccupants: [],
    };
  }

  const normalizedOccupants: StayOccupantDraft[] = [];
  let verifiedCount = 0;

  for (const occ of nonEmpty) {
    const name = occ.fullName.trim();
    if (!name) {
      return {
        valid: false,
        error: "Please enter a full name for every guest listed.",
        verifiedCount: 0,
        normalizedOccupants: [],
      };
    }

    const idError = validateSingleGuestId(occ);
    if (idError) {
      return {
        valid: false,
        error: idError,
        verifiedCount: 0,
        normalizedOccupants: [],
      };
    }

    const normalizedNum = normalizeGuestIdNumber(occ.idDocumentType, occ.idDocumentNumber);
    if (normalizedNum.length > 0) {
      verifiedCount += 1;
    }

    normalizedOccupants.push({
      ...occ,
      fullName: name,
      phone: occ.phone?.trim() || undefined,
      idDocumentType: occ.idDocumentType || "AADHAAR",
      idDocumentNumber: normalizedNum,
    });
  }

  if (requireMinOne && verifiedCount < 1) {
    return {
      valid: false,
      error: "Minimum one guest's Aadhaar or Gov ID is required to complete check-in.",
      verifiedCount: 0,
      normalizedOccupants: [],
    };
  }

  return {
    valid: true,
    verifiedCount,
    normalizedOccupants,
  };
}
