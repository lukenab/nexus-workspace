ALTER TABLE "allowed_emails" ADD COLUMN "spotify" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- Who may use Spotify in Nexus is one more flag on the guest list, next to the Gmail trial. The functions that read and change the
-- list return and take it (the app role still reaches the table only through them, see 0010); the owner of the project always may,
-- which the app decides from OWNER_EMAIL, so the flag of the owner's own row means nothing.
DROP FUNCTION IF EXISTS nexus_allowed_email(text);
--> statement-breakpoint
CREATE FUNCTION nexus_allowed_email(p_email text)
RETURNS TABLE (role text, gmail_beta boolean, spotify boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT a.role, a.gmail_beta, a.spotify FROM allowed_emails a WHERE a.email = lower(btrim(p_email))
$$;
--> statement-breakpoint
DROP FUNCTION IF EXISTS nexus_allow_email(text, text, boolean, text);
--> statement-breakpoint
CREATE FUNCTION nexus_allow_email(p_email text, p_role text, p_gmail_beta boolean, p_note text, p_spotify boolean)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO allowed_emails (email, role, gmail_beta, note, spotify)
  VALUES (lower(btrim(p_email)), p_role, p_gmail_beta, coalesce(p_note, ''), p_spotify)
  ON CONFLICT (email) DO UPDATE SET role = excluded.role, gmail_beta = excluded.gmail_beta, note = excluded.note, spotify = excluded.spotify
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
DROP FUNCTION IF EXISTS nexus_admin_people();
--> statement-breakpoint
CREATE FUNCTION nexus_admin_people()
RETURNS TABLE (email text, listed boolean, role text, gmail_beta boolean, spotify boolean, note text, invited_at timestamptz, joined_at timestamptz, last_seen_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(a.email, u.email), a.email IS NOT NULL, a.role, coalesce(a.gmail_beta, false), coalesce(a.spotify, false), coalesce(a.note, ''), a.invited_at, u.created_at, u.last_seen_at
  FROM allowed_emails a
  FULL OUTER JOIN users u ON u.email = a.email
  ORDER BY coalesce(u.last_seen_at, u.created_at, a.invited_at) DESC NULLS LAST, 1
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_allowed_email(text), nexus_allow_email(text, text, boolean, text, boolean), nexus_list_allowed_emails(), nexus_admin_people() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_allowed_email(text), nexus_allow_email(text, text, boolean, text, boolean), nexus_list_allowed_emails(), nexus_admin_people() TO nexus_app;
