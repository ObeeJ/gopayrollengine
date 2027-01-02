-- config/supabase-lockdown.sql
-- Prepares a Supabase database for this app. Run once per new database, as the
-- owner, before the first migration. Safe to run again (e.g. to change the
-- payroll_app password). New migrations do NOT need it: the server applies them
-- itself at startup, and the defaults set here cover whatever they create.
--
--   POSTGRES_APP_PASSWORD=... psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 \
--     --single-transaction -f config/supabase-lockdown.sql
--
-- Why: Supabase serves schema public over the internet through its Data API and
-- by default gives the roles behind its public key (anon, authenticated) full
-- rights on everything created there. organizations, users and
-- reconciliation_runs have no RLS, and find_employer_user_for_login returns a
-- password hash, so those defaults would expose them. This app never uses the
-- Data API. Without USAGE on the schema those roles can reach nothing in it,
-- whatever a later migration grants; the other revokes are a second layer.

\getenv app_password POSTGRES_APP_PASSWORD
\if :{?app_password}
\else
    \echo 'FATAL: POSTGRES_APP_PASSWORD is not set'
    \quit 1
\endif

-- 1. Shut the public roles out, now and for anything created later.
REVOKE ALL ON SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
-- PUBLIC's built-in EXECUTE can only be removed by the schema-less form.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- 2. The app's own login. No BYPASSRLS, so RLS keeps businesses apart.
SELECT NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'payroll_app') AS make_role \gset
\if :make_role
    CREATE ROLE payroll_app NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE LOGIN;
\endif
ALTER ROLE payroll_app PASSWORD :'app_password';

GRANT USAGE ON SCHEMA public TO payroll_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO payroll_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO payroll_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO payroll_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO payroll_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO payroll_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO payroll_app;
