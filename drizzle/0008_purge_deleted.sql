-- Wipes for good the tasks, notes and habits that were deleted from Lưu trữ more than `p_older_than` ago (24 hours by default),
-- for every person. Called once a day by the cron route (/api/cron/purge-deleted).
--
-- The app role can only see the rows of the person set in app.user_id, so the function (SECURITY DEFINER, run as the owner)
-- goes through the people one at a time and sets the user the same way the app does. That also works when the tables force
-- row level security on the owner. It only ever deletes rows that were already deleted, and what depends on them goes with
-- them (subtasks, links, habit history) through the foreign keys; an email's link to a deleted note is just cleared.
CREATE OR REPLACE FUNCTION nexus_purge_deleted(p_older_than interval DEFAULT interval '24 hours')
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  u uuid;
  n integer;
  total integer := 0;
BEGIN
  IF p_older_than < interval '1 hour' THEN
    RAISE EXCEPTION 'p_older_than must be at least one hour';
  END IF;
  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);
    DELETE FROM plan_tasks WHERE user_id = u AND deleted_at IS NOT NULL AND deleted_at < now() - p_older_than;
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    DELETE FROM notes WHERE user_id = u AND deleted_at IS NOT NULL AND deleted_at < now() - p_older_than;
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    DELETE FROM habits WHERE user_id = u AND deleted_at IS NOT NULL AND deleted_at < now() - p_older_than;
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
  RETURN total;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_purge_deleted(interval) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_purge_deleted(interval) TO nexus_app;
