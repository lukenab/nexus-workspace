-- Rolls back 0030_admin_dashboard: drops the two dashboard functions (nothing is stored by them). Run it by hand with the OWNER connection,
-- then delete the last row of drizzle.__drizzle_migrations (by created_at). It can be run twice.
DROP FUNCTION IF EXISTS nexus_admin_signups(integer);
DROP FUNCTION IF EXISTS nexus_admin_usage();
