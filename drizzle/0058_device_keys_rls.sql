-- Row level security for device_keys (same rule as drizzle/0001_rls.sql): a person sees and changes only their own key (its hash).
DO $$
DECLARE
  t text := 'device_keys';
BEGIN
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t AND policyname = t || '_owner_only') THEN
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid) WITH CHECK (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid)',
      t || '_owner_only', t
    );
  END IF;
  -- The function below runs as the owner of the table, before anybody is known, and FORCE binds the owner too (as in drizzle/0010).
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t AND policyname = t || '_lookup') THEN
    EXECUTE format('CREATE POLICY %I ON %I TO CURRENT_USER USING (true) WITH CHECK (true)', t || '_lookup', t);
  END IF;
  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO nexus_app', t);
END $$;
--> statement-breakpoint
-- Whose key is this? A call of the desk assistant has no session, so nobody is set in app.user_id yet. Answers only for the exact hash (64 hex characters of 256 random bits), never lists
-- anybody, and notes that the key was used (at most one write a minute). Whether that person may use it (the owner of the project) is decided in the app by requireDevice().
CREATE OR REPLACE FUNCTION nexus_device_key_person(p_hash text)
RETURNS TABLE (user_id uuid, email text)
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE device_keys k SET last_used_at = now()
  WHERE k.key_hash = p_hash AND (k.last_used_at IS NULL OR k.last_used_at < now() - interval '1 minute');
  SELECT u.id, u.email FROM device_keys k JOIN users u ON u.id = k.user_id WHERE k.key_hash = p_hash
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_device_key_person(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_device_key_person(text) TO nexus_app;
