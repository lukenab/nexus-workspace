-- Rolls back 0009_allowed_emails and 0010_allowed_emails_functions: drops the guest list, its functions and user_settings.tz.
-- Run it by hand with the OWNER connection, then delete the last two rows of drizzle.__drizzle_migrations (by created_at) so a
-- later `npm run db:migrate` applies them again. Afterwards sign-in falls back to the ALLOWED_EMAILS variable. It can be run twice.
BEGIN;
DROP FUNCTION IF EXISTS nexus_allowed_email(text);
DROP FUNCTION IF EXISTS nexus_allow_email(text, text, boolean, text);
DROP FUNCTION IF EXISTS nexus_disallow_email(text);
DROP FUNCTION IF EXISTS nexus_list_allowed_emails();
DROP TABLE IF EXISTS allowed_emails;
ALTER TABLE user_settings DROP COLUMN IF EXISTS tz;
COMMIT;
