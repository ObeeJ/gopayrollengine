-- WARNING: this removes the record of who has not been verified. Deactivate
-- unverified organizations first, or the older release will let them move money.
DROP TABLE IF EXISTS business_verifications;
DROP INDEX IF EXISTS idx_organizations_pending_verification;
ALTER TABLE organizations DROP CONSTRAINT IF EXISTS organizations_verification_status_check;
ALTER TABLE organizations DROP COLUMN IF EXISTS verification_status;
