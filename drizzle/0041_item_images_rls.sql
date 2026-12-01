-- Row level security for item_images (same rule as drizzle/0001_rls.sql): a person sees and changes only their own rows.
DO $$
DECLARE
  t text := 'item_images';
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
-- Removes the pictures of questions that nothing uses any more, for every person, and returns their storage keys so the daily cron route can remove the
-- files from the bucket. A picture is unused when no item has it and no share still waiting for an answer holds its key in its payload (the recipient copies
-- it when they accept), and it is older than `p_older_than` (the browser sends a picture before the item that has it, so a young one may be waiting for its item).
-- Same walk through the people as nexus_purge_deleted (drizzle/0008): the tables force row level security, so each person is set in turn.
CREATE OR REPLACE FUNCTION nexus_sweep_item_images(p_older_than interval DEFAULT interval '48 hours')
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
      WITH gone AS (
        DELETE FROM item_images i
        WHERE i.user_id = u
          AND i.created_at < now() - p_older_than
          AND NOT EXISTS (SELECT 1 FROM deck_items d WHERE d.user_id = i.user_id AND d.image_id = i.id)
          AND NOT EXISTS (SELECT 1 FROM shares s WHERE s.sender_id = u AND s.status = 'pending' AND position(i.storage_key in s.payload::text) > 0)
        RETURNING i.storage_key
      )
      SELECT g.storage_key FROM gone g;
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_sweep_item_images(interval) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_sweep_item_images(interval) TO nexus_app;
