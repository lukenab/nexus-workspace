-- Row level security for task_files (same rule as drizzle/0001_rls.sql): a person sees and changes only their own rows.
DO $$
DECLARE
  t text := 'task_files';
BEGIN
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t AND policyname = t || '_owner_only') THEN
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid) WITH CHECK (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid)',
      t || '_owner_only', t
    );
  END IF;
  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO nexus_app', t);
END $$;
--> statement-breakpoint
-- The storage keys of the files of tasks that nexus_purge_deleted() is about to wipe (deleted from Lưu trữ more than `p_older_than` ago),
-- for every person, so the daily cron route can remove the files from the bucket first: the rows go with their task, the files would stay.
-- Same walk through the people as nexus_purge_deleted (drizzle/0008).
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
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_purged_file_keys(interval) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_purged_file_keys(interval) TO nexus_app;
