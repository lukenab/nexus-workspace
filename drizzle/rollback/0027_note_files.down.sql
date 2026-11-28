-- Rolls back 0027_note_files: removes the files attached to notes, then the note_id column and its constraints, and puts the purge
-- helper back as it was in 0026. Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations
-- (by created_at). The files stay in the bucket (remove the u/<user>/<id>/ keys by hand). It can be run twice.
DELETE FROM task_files WHERE note_id IS NOT NULL;
ALTER TABLE task_files DROP CONSTRAINT IF EXISTS task_files_owner_check;
ALTER TABLE task_files DROP CONSTRAINT IF EXISTS task_files_note_fk;
DROP INDEX IF EXISTS task_files_user_note_idx;
ALTER TABLE task_files DROP COLUMN IF EXISTS note_id;
ALTER TABLE task_files ALTER COLUMN task_id SET NOT NULL;
CREATE OR REPLACE FUNCTION nexus_purged_file_keys(p_older_than interval DEFAULT interval '24 hours')
RETURNS TABLE (file_key text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  u uuid;
BEGIN
  IF p_older_than < interval '1 hour' THEN
    RAISE EXCEPTION 'p_older_than must be at least one hour';
  END IF;
  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);
    RETURN QUERY
      SELECT f.storage_key
      FROM task_files f
      JOIN plan_tasks t ON t.user_id = f.user_id AND t.id = f.task_id
      WHERE f.user_id = u AND t.deleted_at IS NOT NULL AND t.deleted_at < now() - p_older_than;
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
END
$$;
