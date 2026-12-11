import { describe, expect, it } from "vitest";
import {
  formatAadhaarInput,
  formatGuestIdForDisplay,
  normalizeGuestIdNumber,
  validateOccupantsForCheckIn,
  validateSingleGuestId,
} from "@/lib/front-desk/guest-ids";

describe("guest Aadhaar and ID validation helpers", () => {
  it("formats Aadhaar typing cleanly into 4-4-4 digit blocks", () => {
    expect(formatAadhaarInput("123456789012")).toBe("1234 5678 9012");
    expect(formatAadhaarInput("1234-56ab78-901299")).toBe("1234 5678 9012");
    expect(formatAadhaarInput("98765")).toBe("9876 5");
  });

  it("normalizes Aadhaar digits and uppercases non-Aadhaar IDs", () => {
    expect(normalizeGuestIdNumber("AADHAAR", "1234 5678-9012")).toBe("123456789012");
    expect(normalizeGuestIdNumber("PASSPORT", " z1234567 ")).toBe("Z1234567");
    expect(normalizeGuestIdNumber("VOTER_ID", " abc1234567 ")).toBe("ABC1234567");
  });

  it("formats Aadhaar and other IDs for masked and unmasked display", () => {
    expect(formatGuestIdForDisplay("AADHAAR", "123456789012", false)).toBe("1234 5678 9012");
    expect(formatGuestIdForDisplay("AADHAAR", "123456789012", true)).toBe("XXXX XXXX 9012");
    expect(formatGuestIdForDisplay("PASSPORT", "Z1234567", true)).toBe("XXXX4567");
    expect(formatGuestIdForDisplay("AADHAAR", "", false)).toBe("Not Provided");
  });

  it("rejects invalid Aadhaar length and too-short alternative IDs", () => {
    expect(
      validateSingleGuestId({
        fullName: "Subrata Mahato",
        idDocumentType: "AADHAAR",
        idDocumentNumber: "1234 5678 901",
      })
    ).toBe("Subrata Mahato: Aadhaar number must be exactly 12 digits.");

    expect(
      validateSingleGuestId({
        fullName: "Anjali Murmu",
        idDocumentType: "PASSPORT",
        idDocumentNumber: "Z12",
      })
    ).toBe("Anjali Murmu: Passport must be at least 4 characters.");

    expect(
      validateSingleGuestId({
        fullName: "Subrata Mahato",
        idDocumentType: "AADHAAR",
        idDocumentNumber: "1234 5678 9012",
      })
    ).toBeNull();
  });

  it("enforces at least one valid guest ID at check-in while allowing companions without IDs yet", () => {
    const missingAllIds = validateOccupantsForCheckIn([
      {
        fullName: "Subrata Mahato",
        guestRole: "PRIMARY",
        idDocumentType: "AADHAAR",
        idDocumentNumber: "",
      },
      {
        fullName: "Companion Guest",
        guestRole: "COMPANION",
        idDocumentType: "AADHAAR",
        idDocumentNumber: "",
      },
    ]);
    expect(missingAllIds.valid).toBe(false);
    expect(missingAllIds.error).toContain("Minimum one guest");

    const oneValidPlusPendingCompanion = validateOccupantsForCheckIn([
      {
        fullName: "Subrata Mahato",
        guestRole: "PRIMARY",
        idDocumentType: "AADHAAR",
        idDocumentNumber: "1234 5678 9012",
      },
      {
        fullName: "Companion Guest",
        guestRole: "COMPANION",
        idDocumentType: "AADHAAR",
        idDocumentNumber: "",
      },
    ]);

    expect(oneValidPlusPendingCompanion.valid).toBe(true);
    expect(oneValidPlusPendingCompanion.verifiedCount).toBe(1);
    expect(oneValidPlusPendingCompanion.normalizedOccupants).toHaveLength(2);
    expect(oneValidPlusPendingCompanion.normalizedOccupants[0].idDocumentNumber).toBe(
      "123456789012"
    );
    expect(oneValidPlusPendingCompanion.normalizedOccupants[1].idDocumentNumber).toBe("");
  });

  it("rejects partial/invalid companion ID even when primary guest ID is valid", () => {
    const partialCompanion = validateOccupantsForCheckIn([
      {
        fullName: "Subrata Mahato",
        guestRole: "PRIMARY",
        idDocumentType: "AADHAAR",
        idDocumentNumber: "123456789012",
      },
      {
        fullName: "Companion Guest",
        guestRole: "COMPANION",
        idDocumentType: "AADHAAR",
        idDocumentNumber: "12345",
      },
    ]);

    expect(partialCompanion.valid).toBe(false);
    expect(partialCompanion.error).toContain("12 digits");
  });
});
