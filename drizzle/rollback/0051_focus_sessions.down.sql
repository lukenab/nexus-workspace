-- Rolls back 0051_focus_sessions and 0052_focus_sessions_rls: drops the table focus_sessions (its policy and grants go with it). The record of focus per task is lost; focus_tally (minutes per day) stays.
-- Run it by hand with the OWNER connection, then delete the last two rows of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate` applies them again. It can be run twice.
DROP TABLE IF EXISTS focus_sessions;
