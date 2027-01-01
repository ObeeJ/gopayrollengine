-- Fails, changing nothing, if two sign-ups share an email: the older schema
-- cannot hold them. Remove the unconfirmed duplicates first.
CREATE UNIQUE INDEX IF NOT EXISTS uq_employer_users_email ON employer_users (lower(email));
DROP INDEX IF EXISTS uq_employer_users_email_confirmed;
DROP INDEX IF EXISTS idx_employer_users_email_unconfirmed;
CREATE OR REPLACE FUNCTION find_employer_user_for_login(p_email TEXT)
RETURNS SETOF employer_users
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
    SELECT * FROM employer_users WHERE lower(email) = lower(p_email) LIMIT 1;
$$;
ALTER TABLE employer_users DROP COLUMN IF EXISTS email_confirmed_at;
