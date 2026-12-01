-- Row level security for shares, which has two people instead of one user_id: both the sender and the recipient see a share, only the sender
-- makes one (as themselves), only the recipient answers it (changes its status and empties its payload), and nobody deletes one (an answered
-- share stays as the record; it goes with either person's account). Forced like the other personal tables.
ALTER TABLE shares ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shares FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY shares_select ON shares FOR SELECT
  USING (sender_id = nullif(current_setting('app.user_id', true), '')::uuid OR recipient_id = nullif(current_setting('app.user_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY shares_insert ON shares FOR INSERT
  WITH CHECK (sender_id = nullif(current_setting('app.user_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY shares_update ON shares FOR UPDATE
  USING (recipient_id = nullif(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK (recipient_id = nullif(current_setting('app.user_id', true), '')::uuid);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON shares TO nexus_app;
--> statement-breakpoint
-- Who the owner can send to: everybody who has signed in (id, address, name), by name. The app role may not read the users table, so, like
-- the other admin functions (drizzle/0022), this runs as the owner; who may CALL it (only the owner of the project) is decided in the app by requireOwner().
CREATE FUNCTION nexus_share_recipients()
RETURNS TABLE (id uuid, email text, name text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.id, u.email, coalesce(u.name, '')
  FROM users u
  ORDER BY lower(coalesce(nullif(u.name, ''), u.email)), u.email
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_share_recipients() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_share_recipients() TO nexus_app;
