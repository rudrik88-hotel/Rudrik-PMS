import { describe, expect, it } from "vitest";
import {
  formatAadhaarDisplay,
  formatIfscInput,
  formatPanInput,
  formatStaffAadhaarInput,
  getStaffKycStatus,
  maskAadhaar,
  maskBankAccount,
  maskPan,
  validateStaffKycAndBankInput,
} from "@/lib/staff/kyc-validation";

describe("staff Aadhaar, PAN, and bank validation & masking helpers", () => {
  it("formats Aadhaar, PAN, and IFSC inputs cleanly", () => {
    expect(formatStaffAadhaarInput("123456789012")).toBe("1234 5678 9012");
    expect(formatPanInput("abcde1234f-extra")).toBe("ABCDE1234F");
    expect(formatIfscInput("sbin0001234xyz")).toBe("SBIN0001234");
  });

  it("masks sensitive Aadhaar, PAN, and bank account numbers", () => {
    expect(maskAadhaar("123456789012")).toBe("XXXX XXXX 9012");
    expect(formatAadhaarDisplay("123456789012", false)).toBe("1234 5678 9012");
    expect(formatAadhaarDisplay("123456789012", true)).toBe("XXXX XXXX 9012");
    expect(maskPan("ABCDE1234F")).toBe("ABXXXXXX4F");
    expect(maskBankAccount("12345678901234")).toBe("XXXXXXXXXX1234");
  });

  it("allows completely empty optional KYC and bank fields", () => {
    const res = validateStaffKycAndBankInput({});
    expect(res.valid).toBe(true);
    expect(res.normalized.aadhaar_number).toBeNull();
    expect(res.normalized.pan_number).toBeNull();
    expect(res.normalized.bank_account_number).toBeNull();
    expect(res.normalized.bank_ifsc_code).toBeNull();
  });

  it("rejects malformed Aadhaar, PAN, bank account, or IFSC when provided", () => {
    expect(
      validateStaffKycAndBankInput({ aadhaar_number: "1234 5678" }).valid
    ).toBe(false);

    expect(
      validateStaffKycAndBankInput({ pan_number: "ABC1234F" }).valid
    ).toBe(false);

    expect(
      validateStaffKycAndBankInput({ bank_account_number: "123" }).valid
    ).toBe(false);

    expect(
      validateStaffKycAndBankInput({ bank_ifsc_code: "SBIN1234567" }).valid
    ).toBe(false);
  });

  it("normalizes and accepts valid Aadhaar, PAN, and bank details", () => {
    const res = validateStaffKycAndBankInput({
      aadhaar_number: "1234 5678 9012",
      pan_number: " abcde1234f ",
      bank_account_holder_name: "Subrata Mahato",
      bank_name: "State Bank of India",
      bank_account_number: "1234-5678-9012",
      bank_ifsc_code: "sbin0001234",
      bank_branch_name: "Purulia Main",
      upi_id: "subrata@sbi",
    });

    expect(res.valid).toBe(true);
    expect(res.normalized).toEqual({
      aadhaar_number: "123456789012",
      pan_number: "ABCDE1234F",
      bank_account_holder_name: "Subrata Mahato",
      bank_name: "State Bank of India",
      bank_account_number: "123456789012",
      bank_ifsc_code: "SBIN0001234",
      bank_branch_name: "Purulia Main",
      upi_id: "subrata@sbi",
    });
  });

  it("computes KYC & bank completion status accurately", () => {
    expect(getStaffKycStatus({}).status).toBe("MISSING");
    expect(getStaffKycStatus({ aadhaar_number: "123456789012" }).status).toBe(
      "PARTIAL"
    );
    expect(
      getStaffKycStatus({
        aadhaar_number: "123456789012",
        pan_number: "ABCDE1234F",
        bank_account_number: "1234567890",
        bank_ifsc_code: "SBIN0001234",
      }).status
    ).toBe("COMPLETE");
  });
});

