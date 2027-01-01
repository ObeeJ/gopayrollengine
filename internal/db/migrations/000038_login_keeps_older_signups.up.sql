-- 000038_login_keeps_older_signups.up.sql
-- Login used to look at the confirmed person and only the newest unconfirmed
-- sign-up, so a stranger signing up with your email after you locked you out
-- until you confirmed it. Return a small fixed set instead: the confirmed
-- person, the two newest unconfirmed sign-ups, and the oldest one, which nobody
-- who comes later can push out. At most four rows; the caller always does four
-- password checks. Re-runnable.
CREATE OR REPLACE FUNCTION find_employer_user_for_login(p_email TEXT)
RETURNS SETOF employer_users
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
    SELECT * FROM employer_users WHERE id IN (
        (SELECT id FROM employer_users
          WHERE lower(email) = lower(p_email) AND email_confirmed_at IS NOT NULL LIMIT 1)
        UNION
        (SELECT id FROM employer_users
          WHERE lower(email) = lower(p_email) AND email_confirmed_at IS NULL
          ORDER BY created_at DESC, id LIMIT 2)
        UNION
        (SELECT id FROM employer_users
          WHERE lower(email) = lower(p_email) AND email_confirmed_at IS NULL
          ORDER BY created_at, id LIMIT 1)
    );
$$;
GRANT EXECUTE ON FUNCTION find_employer_user_for_login(TEXT) TO PUBLIC;
