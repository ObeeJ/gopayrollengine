-- 000036_business_verification.up.sql
-- Self sign-up: anyone can open an account, so an account no longer proves the
-- business is real. verification_status is that proof, and the API refuses
-- money and staff changes until it says 'verified' (middleware.VerificationGate).
--
-- The default is 'verified' on purpose: every organization that exists today,
-- and every one an operator creates with create-org, was vetted by hand. Only
-- self sign-up writes 'unverified'. Expand-only and re-runnable.

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'verified';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'organizations_verification_status_check') THEN
        ALTER TABLE organizations ADD CONSTRAINT organizations_verification_status_check
            CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')) NOT VALID;
    END IF;
END $$;
ALTER TABLE organizations VALIDATE CONSTRAINT organizations_verification_status_check;

-- The reviewer's queue.
CREATE INDEX IF NOT EXISTS idx_organizations_pending_verification
    ON organizations (updated_at) WHERE verification_status = 'pending';

-- What the business told us about itself: one current answer per organization.
-- History lives in the audit log. Personal details are AES-256-GCM ciphertext.
CREATE TABLE IF NOT EXISTS business_verifications (
    organization_id     TEXT PRIMARY KEY REFERENCES organizations(id),
    legal_name          TEXT NOT NULL,
    registration_type   TEXT NOT NULL,
    registration_number TEXT NOT NULL DEFAULT '',
    address             TEXT NOT NULL,  -- ciphertext
    owner_name          TEXT NOT NULL,  -- ciphertext
    owner_phone         TEXT NOT NULL,  -- ciphertext
    submitted_by        TEXT NOT NULL DEFAULT '',
    submitted_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    reviewed_by         TEXT NOT NULL DEFAULT '',
    reviewed_at         TIMESTAMPTZ,
    review_note         TEXT NOT NULL DEFAULT '',
    CONSTRAINT business_verifications_type_check
        CHECK (registration_type IN ('company', 'business_name', 'organisation', 'not_registered')),
    CONSTRAINT business_verifications_number_check
        CHECK (registration_type = 'not_registered' OR registration_number <> '')
);

ALTER TABLE business_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_verifications FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS business_verifications_org_isolation ON business_verifications;
CREATE POLICY business_verifications_org_isolation ON business_verifications
    USING (organization_id = app_current_org_id())
    WITH CHECK (organization_id = app_current_org_id());
