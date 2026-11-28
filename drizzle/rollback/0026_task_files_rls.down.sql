-- Rolls back 0025_task_files and 0026_task_files_rls: drops the purge helper and the task_files table (with its policy).
-- Run it by hand with the OWNER connection, then delete the last two rows of drizzle.__drizzle_migrations (by created_at) so a later
-- `npm run db:migrate` applies them again. It can be run twice. The files stay in the bucket (remove the u/<user>/<id>/ keys by hand).
DROP FUNCTION IF EXISTS nexus_purged_file_keys(interval);
DROP TABLE IF EXISTS task_files;
