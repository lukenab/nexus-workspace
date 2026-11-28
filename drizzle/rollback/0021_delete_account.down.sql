-- Rolls back 0021_delete_account: removes the function that lets a person delete their own account.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later
-- `npm run db:migrate` applies it again. It can be run twice.
DROP FUNCTION IF EXISTS nexus_delete_user(uuid);
