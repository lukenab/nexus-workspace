-- Row level security for the Học tập tables (same rule as drizzle/0001_rls.sql): a person sees and changes only their own rows.
-- Also teaches nexus_purge_deleted() about decks (a deleted deck is wiped for good after 24 hours, its items go with it).
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['decks', 'deck_items', 'documents', 'review_tally'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t AND policyname = t || '_owner_only') THEN
      EXECUTE format(
        'CREATE POLICY %I ON %I USING (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid) WITH CHECK (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid)',
        t || '_owner_only', t
      );
    END IF;
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO nexus_app', t);
  END LOOP;
END $$;
--> statement-breakpoint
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
    DELETE FROM decks WHERE user_id = u AND deleted_at IS NOT NULL AND deleted_at < now() - p_older_than;
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    -- a document whose upload never finished (the browser was closed): its row is cleared after a day
    DELETE FROM documents WHERE user_id = u AND status = 'uploading' AND created_at < now() - interval '1 day';
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
  RETURN total;
END
$$;
