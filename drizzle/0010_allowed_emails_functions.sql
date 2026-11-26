-- The guest list is not personal data (it has no user_id), so it is not opened to the app role with a policy. Instead the table
-- is locked (row level security on, no policy, no grants) and the app role works with it only through these functions, which
-- run as the owner. Who may CALL the changing ones (only the owner of the project) is decided in the app by requireOwner();
-- reading is what sign-in needs, before anybody is signed in.
ALTER TABLE allowed_emails ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE allowed_emails FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON allowed_emails FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
  -- Not an app-role policy: the functions below run as the owner, and the owner needs a policy because FORCE binds it too.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'allowed_emails' AND policyname = 'allowed_emails_owner_only') THEN
    CREATE POLICY allowed_emails_owner_only ON allowed_emails TO CURRENT_USER USING (true) WITH CHECK (true);
  END IF;
END $$;
--> statement-breakpoint
-- Is this address on the list? Returns its role and whether it may use the Gmail trial; no row when it is not on the list.
CREATE OR REPLACE FUNCTION nexus_allowed_email(p_email text)
RETURNS TABLE (role text, gmail_beta boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT a.role, a.gmail_beta FROM allowed_emails a WHERE a.email = lower(btrim(p_email))
$$;
--> statement-breakpoint
-- Adds an address, or changes its role, Gmail access and note.
CREATE OR REPLACE FUNCTION nexus_allow_email(p_email text, p_role text, p_gmail_beta boolean, p_note text)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO allowed_emails (email, role, gmail_beta, note)
  VALUES (lower(btrim(p_email)), p_role, p_gmail_beta, coalesce(p_note, ''))
  ON CONFLICT (email) DO UPDATE SET role = excluded.role, gmail_beta = excluded.gmail_beta, note = excluded.note
$$;
--> statement-breakpoint
-- Removes an address; true when it was on the list. People who already signed in keep their data: only a new sign-in is refused.
CREATE OR REPLACE FUNCTION nexus_disallow_email(p_email text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  n integer;
BEGIN
  DELETE FROM allowed_emails WHERE email = lower(btrim(p_email));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION nexus_list_allowed_emails()
RETURNS SETOF allowed_emails
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT * FROM allowed_emails ORDER BY invited_at, email
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_allowed_email(text), nexus_allow_email(text, text, boolean, text), nexus_disallow_email(text), nexus_list_allowed_emails() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_allowed_email(text), nexus_allow_email(text, text, boolean, text), nexus_disallow_email(text), nexus_list_allowed_emails() TO nexus_app;
