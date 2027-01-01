-- Back to the function as 000037 defined it.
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
