-- ============================================================
-- STAFF KYC (AADHAAR & PAN) + BANK DETAILS MIGRATION
-- Adds optional Indian KYC (12-digit Aadhaar, 10-char PAN)
-- and Bank Account payout fields to public.staff_members.
-- ============================================================

ALTER TABLE public.staff_members
  ADD COLUMN IF NOT EXISTS aadhaar_number TEXT,
  ADD COLUMN IF NOT EXISTS pan_number TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_holder_name TEXT,
  ADD COLUMN IF NOT EXISTS bank_name TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_number TEXT,
  ADD COLUMN IF NOT EXISTS bank_ifsc_code TEXT,
  ADD COLUMN IF NOT EXISTS bank_branch_name TEXT,
  ADD COLUMN IF NOT EXISTS upi_id TEXT,
  ADD COLUMN IF NOT EXISTS kyc_updated_at TIMESTAMPTZ;

DO $$
BEGIN
  ALTER TABLE public.staff_members
    DROP CONSTRAINT IF EXISTS staff_members_aadhaar_check;
  ALTER TABLE public.staff_members
    ADD CONSTRAINT staff_members_aadhaar_check
    CHECK (aadhaar_number IS NULL OR aadhaar_number ~ '^[0-9]{12}$');

  ALTER TABLE public.staff_members
    DROP CONSTRAINT IF EXISTS staff_members_pan_check;
  ALTER TABLE public.staff_members
    ADD CONSTRAINT staff_members_pan_check
    CHECK (pan_number IS NULL OR pan_number ~ '^[A-Z]{5}[0-9]{4}[A-Z]$');

  ALTER TABLE public.staff_members
    DROP CONSTRAINT IF EXISTS staff_members_ifsc_check;
  ALTER TABLE public.staff_members
    ADD CONSTRAINT staff_members_ifsc_check
    CHECK (bank_ifsc_code IS NULL OR bank_ifsc_code ~ '^[A-Z]{4}0[A-Z0-9]{6}$');
END
$$;

