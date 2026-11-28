-- Rolls back 0022_admin_overview: drops the two admin functions and users.last_seen_at.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later
-- `npm run db:migrate` applies it again. It can be run twice.
DROP FUNCTION IF EXISTS nexus_admin_stats();
DROP FUNCTION IF EXISTS nexus_admin_people();
ALTER TABLE users DROP COLUMN IF EXISTS last_seen_at;
