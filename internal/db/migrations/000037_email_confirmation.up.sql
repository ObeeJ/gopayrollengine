-- 000037_email_confirmation.up.sql
-- Self sign-up lets a stranger type any email. Until the owner of that inbox
-- confirms it, the address must not be reserved: otherwise one person could
-- hold another's email, and "already taken" would tell them who has an account.
--
-- The default is now() on purpose, like verification_status in 000036: people
-- an operator or a verified business adds are vouched for. Only self sign-up
-- writes NULL. Re-runnable.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema = current_schema() AND table_name = 'employer_users' AND column_name = 'email_confirmed_at') THEN
        ALTER TABLE employer_users ADD COLUMN email_confirmed_at TIMESTAMPTZ DEFAULT now();
        -- People who signed up by themselves before this existed never proved it.
        UPDATE employer_users u SET email_confirmed_at = NULL
          FROM organizations o WHERE o.id = u.organization_id AND o.verification_status <> 'verified';
    END IF;
END $$;

-- One CONFIRMED person per email (was: one person per email).
CREATE UNIQUE INDEX IF NOT EXISTS uq_employer_users_email_confirmed
    ON employer_users (lower(email)) WHERE email_confirmed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_employer_users_email_unconfirmed
    ON employer_users (lower(email), created_at DESC) WHERE email_confirmed_at IS NULL;
DROP INDEX IF EXISTS uq_employer_users_email;

-- At most two rows: the confirmed person, and the newest unconfirmed sign-up.
-- Both are needed: if an unconfirmed sign-up could not log in again whenever a
-- confirmed account exists, that failure would reveal the account.
CREATE OR REPLACE FUNCTION find_employer_user_for_login(p_email TEXT)
RETURNS SETOF employer_users
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
    (SELECT * FROM employer_users
      WHERE lower(email) = lower(p_email) AND email_confirmed_at IS NOT NULL LIMIT 1)
    UNION ALL
    (SELECT * FROM employer_users
      WHERE lower(email) = lower(p_email) AND email_confirmed_at IS NULL
      ORDER BY created_at DESC, id LIMIT 1);
$$;
GRANT EXECUTE ON FUNCTION find_employer_user_for_login(TEXT) TO PUBLIC;
