-- Rolls back 0023_feedback and 0024_feedback_rls: drops the two admin functions and the feedback table (with its policy).
-- Run it by hand with the OWNER connection, then delete the last two rows of drizzle.__drizzle_migrations (by created_at) so a later
-- `npm run db:migrate` applies them again. It can be run twice. The messages people sent are lost.
DROP FUNCTION IF EXISTS nexus_admin_feedback();
DROP FUNCTION IF EXISTS nexus_admin_delete_feedback(uuid);
DROP TABLE IF EXISTS feedback;
