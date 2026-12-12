// ============================================================
// STAFF KYC (AADHAAR & PAN) & BANK VALIDATION / MASKING HELPERS
// ============================================================

export interface StaffKycBankFields {
  aadhaar_number?: string | null;
  pan_number?: string | null;
  bank_account_holder_name?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc_code?: string | null;
  bank_branch_name?: string | null;
  upi_id?: string | null;
}

export interface NormalizedStaffKycBank {
  aadhaar_number: string | null;
  pan_number: string | null;
  bank_account_holder_name: string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_ifsc_code: string | null;
  bank_branch_name: string | null;
  upi_id: string | null;
}

export function formatStaffAadhaarInput(rawValue: string): string {
  const digits = rawValue.replace(/\D/g, "").slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function formatPanInput(rawValue: string): string {
  return rawValue.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
}

export function formatIfscInput(rawValue: string): string {
  return rawValue.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
}

export function normalizeStaffAadhaar(rawValue?: string | null): string | null {
  const digits = (rawValue || "").replace(/[\s-]+/g, "").trim();
  return digits.length > 0 ? digits : null;
}

export function normalizePanNumber(rawValue?: string | null): string | null {
  const cleaned = (rawValue || "").replace(/\s+/g, "").toUpperCase().trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function normalizeIfscCode(rawValue?: string | null): string | null {
  const cleaned = (rawValue || "").replace(/\s+/g, "").toUpperCase().trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function normalizeBankAccountNumber(rawValue?: string | null): string | null {
  const cleaned = (rawValue || "").replace(/[\s-]+/g, "").toUpperCase().trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function maskAadhaar(rawValue?: string | null): string | null {
  const norm = normalizeStaffAadhaar(rawValue);
  if (!norm) return null;
  if (norm.length === 12) {
    return `XXXX XXXX ${norm.slice(8)}`;
  }
  return norm.length > 4 ? `${"X".repeat(norm.length - 4)}${norm.slice(-4)}` : norm;
}

export function formatAadhaarDisplay(rawValue?: string | null, masked = false): string {
  const norm = normalizeStaffAadhaar(rawValue);
  if (!norm) return "Not Provided";
  if (masked) return maskAadhaar(norm) || "Not Provided";
  if (norm.length === 12) {
    return `${norm.slice(0, 4)} ${norm.slice(4, 8)} ${norm.slice(8, 12)}`;
  }
  return norm;
}

export function maskPan(rawValue?: string | null): string | null {
  const norm = normalizePanNumber(rawValue);
  if (!norm) return null;
  if (norm.length === 10) {
    return `${norm.slice(0, 2)}XXXXXX${norm.slice(-2)}`;
  }
  return norm.length > 4 ? `${"X".repeat(norm.length - 4)}${norm.slice(-4)}` : norm;
}

export function maskBankAccount(rawValue?: string | null): string | null {
  const norm = normalizeBankAccountNumber(rawValue);
  if (!norm) return null;
  if (norm.length <= 4) return norm;
  return `${"X".repeat(Math.max(4, norm.length - 4))}${norm.slice(-4)}`;
}

export function validateStaffKycAndBankInput(
  input: StaffKycBankFields
): {
  valid: boolean;
  error?: string;
  normalized: NormalizedStaffKycBank;
} {
  const aadhaar = normalizeStaffAadhaar(input.aadhaar_number);
  const pan = normalizePanNumber(input.pan_number);
  const holder = input.bank_account_holder_name?.trim() || null;
  const bankName = input.bank_name?.trim() || null;
  const accountNo = normalizeBankAccountNumber(input.bank_account_number);
  const ifsc = normalizeIfscCode(input.bank_ifsc_code);
  const branch = input.bank_branch_name?.trim() || null;
  const upi = input.upi_id?.trim() || null;

  if (aadhaar && !/^\d{12}$/.test(aadhaar)) {
    return {
      valid: false,
      error: "Aadhaar Number must be exactly 12 digits (e.g. 1234 5678 9012).",
      normalized: {
        aadhaar_number: aadhaar,
        pan_number: pan,
        bank_account_holder_name: holder,
        bank_name: bankName,
        bank_account_number: accountNo,
        bank_ifsc_code: ifsc,
        bank_branch_name: branch,
        upi_id: upi,
      },
    };
  }

  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    return {
      valid: false,
      error: "PAN Number must be 10 characters in valid format (e.g. ABCDE1234F).",
      normalized: {
        aadhaar_number: aadhaar,
        pan_number: pan,
        bank_account_holder_name: holder,
        bank_name: bankName,
        bank_account_number: accountNo,
        bank_ifsc_code: ifsc,
        bank_branch_name: branch,
        upi_id: upi,
      },
    };
  }

  if (accountNo && !/^[0-9A-Z]{6,22}$/.test(accountNo)) {
    return {
      valid: false,
      error: "Bank Account Number must be 6 to 22 characters (letters/digits only).",
      normalized: {
        aadhaar_number: aadhaar,
        pan_number: pan,
        bank_account_holder_name: holder,
        bank_name: bankName,
        bank_account_number: accountNo,
        bank_ifsc_code: ifsc,
        bank_branch_name: branch,
        upi_id: upi,
      },
    };
  }

  if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
    return {
      valid: false,
      error: "IFSC Code must be 11 characters in valid Indian bank format (e.g. SBIN0001234).",
      normalized: {
        aadhaar_number: aadhaar,
        pan_number: pan,
        bank_account_holder_name: holder,
        bank_name: bankName,
        bank_account_number: accountNo,
        bank_ifsc_code: ifsc,
        bank_branch_name: branch,
        upi_id: upi,
      },
    };
  }

  return {
    valid: true,
    normalized: {
      aadhaar_number: aadhaar,
      pan_number: pan,
      bank_account_holder_name: holder,
      bank_name: bankName,
      bank_account_number: accountNo,
      bank_ifsc_code: ifsc,
      bank_branch_name: branch,
      upi_id: upi,
    },
  };
}

export function getStaffKycStatus(staff: StaffKycBankFields): {
  hasAadhaar: boolean;
  hasPan: boolean;
  hasBank: boolean;
  status: "COMPLETE" | "PARTIAL" | "MISSING";
} {
  const hasAadhaar = Boolean(normalizeStaffAadhaar(staff.aadhaar_number));
  const hasPan = Boolean(normalizePanNumber(staff.pan_number));
  const hasBank = Boolean(
    normalizeBankAccountNumber(staff.bank_account_number) &&
      normalizeIfscCode(staff.bank_ifsc_code)
  );

  if (hasAadhaar && hasPan && hasBank) {
    return { hasAadhaar, hasPan, hasBank, status: "COMPLETE" };
  }
  if (hasAadhaar || hasPan || hasBank || Boolean(staff.upi_id?.trim())) {
    return { hasAadhaar, hasPan, hasBank, status: "PARTIAL" };
  }
  return { hasAadhaar, hasPan, hasBank, status: "MISSING" };
}

