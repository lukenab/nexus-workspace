-- Row level security for share_blocks (same rule as drizzle/0001_rls.sql): a person sees and changes only their own rows, that is the people THEY blocked.
DO $$
DECLARE
  t text := 'share_blocks';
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
-- Who a person can send to, by id and/or by exact e-mail address. The app role cannot read other people's rows in users, so, like nexus_share_recipients (drizzle/0038), this runs as the
-- owner. It answers only about the people asked for, never lists anybody, and it leaves out the caller (the id comes from `app.user_id`, set by withUser, so it cannot be asked on
-- somebody else's behalf) and everybody who blocked the caller: to the sender such a person does not exist, the same answer as an address with no account. It must be called inside withUser().
CREATE OR REPLACE FUNCTION nexus_share_people(ids uuid[], mail text DEFAULT NULL)
RETURNS TABLE (id uuid, email text, name text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.id, u.email, coalesce(u.name, '')
  FROM users u
  WHERE (u.id = ANY (coalesce(ids, ARRAY[]::uuid[])) OR (mail IS NOT NULL AND u.email = lower(btrim(mail))))
    AND u.id IS DISTINCT FROM nullif(current_setting('app.user_id', true), '')::uuid
    AND NOT EXISTS (
      SELECT 1 FROM share_blocks b
      WHERE b.user_id = u.id AND b.blocked_id = nullif(current_setting('app.user_id', true), '')::uuid
    )
  ORDER BY lower(coalesce(nullif(u.name, ''), u.email)), u.email
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_share_people(uuid[], text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_share_people(uuid[], text) TO nexus_app;
--> statement-breakpoint
-- The owner's list of everybody who signed in (drizzle/0038), now without the people who blocked the caller. Called inside withUser() too.
CREATE OR REPLACE FUNCTION nexus_share_recipients()
RETURNS TABLE (id uuid, email text, name text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.id, u.email, coalesce(u.name, '')
  FROM users u
  WHERE NOT EXISTS (
    SELECT 1 FROM share_blocks b
    WHERE b.user_id = u.id AND b.blocked_id = nullif(current_setting('app.user_id', true), '')::uuid
  )
  ORDER BY lower(coalesce(nullif(u.name, ''), u.email)), u.email
$$;
