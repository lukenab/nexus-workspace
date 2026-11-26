-- Rolls back 0007_archive and 0008_purge_deleted: removes the archive and delete columns, their indexes and the wipe function.
-- Run it by hand with the OWNER connection (never by the migrator), then delete the last two rows of
-- drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate` applies them again. It can be run twice.
--
-- What it does to data: items that were deleted from Lưu trữ are removed for good first (they were meant to go), items that
-- were only archived come back into use (their data is untouched), except archived habits, which stay archived because
-- habits.archived_at came with the first schema and is kept.
BEGIN;

DROP FUNCTION IF EXISTS nexus_purge_deleted(interval);

-- The tables force row level security on the owner, so go through the people one at a time, the way the app does.
DO $$
DECLARE
  u uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'plan_tasks' AND column_name = 'deleted_at') THEN
    RETURN;
  END IF;
  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);
    DELETE FROM plan_tasks WHERE user_id = u AND deleted_at IS NOT NULL;
    DELETE FROM notes WHERE user_id = u AND deleted_at IS NOT NULL;
    DELETE FROM habits WHERE user_id = u AND deleted_at IS NOT NULL;
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
END $$;

DROP INDEX IF EXISTS habits_user_archived_idx;
DROP INDEX IF EXISTS habits_user_deleted_idx;
DROP INDEX IF EXISTS notes_user_archived_idx;
DROP INDEX IF EXISTS notes_user_deleted_idx;
DROP INDEX IF EXISTS plan_tasks_user_archived_idx;
DROP INDEX IF EXISTS plan_tasks_user_deleted_idx;

ALTER TABLE habits DROP COLUMN IF EXISTS deleted_at;
ALTER TABLE notes DROP COLUMN IF EXISTS archived_at, DROP COLUMN IF EXISTS deleted_at;
ALTER TABLE plan_tasks DROP COLUMN IF EXISTS archived_at, DROP COLUMN IF EXISTS deleted_at;

COMMIT;
