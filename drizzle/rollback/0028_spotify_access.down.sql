-- Rolls back 0028_spotify_access: puts the guest list functions back as they were in 0010 and 0022 and drops the spotify column.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at). It can be run twice.
DROP FUNCTION IF EXISTS nexus_allowed_email(text);
DROP FUNCTION IF EXISTS nexus_allow_email(text, text, boolean, text, boolean);
DROP FUNCTION IF EXISTS nexus_admin_people();
ALTER TABLE allowed_emails DROP COLUMN IF EXISTS spotify;
CREATE FUNCTION nexus_allowed_email(p_email text)
RETURNS TABLE (role text, gmail_beta boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT a.role, a.gmail_beta FROM allowed_emails a WHERE a.email = lower(btrim(p_email))
$$;
CREATE OR REPLACE FUNCTION nexus_allow_email(p_email text, p_role text, p_gmail_beta boolean, p_note text)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO allowed_emails (email, role, gmail_beta, note)
  VALUES (lower(btrim(p_email)), p_role, p_gmail_beta, coalesce(p_note, ''))
  ON CONFLICT (email) DO UPDATE SET role = excluded.role, gmail_beta = excluded.gmail_beta, note = excluded.note
$$;
CREATE FUNCTION nexus_admin_people()
RETURNS TABLE (email text, listed boolean, role text, gmail_beta boolean, note text, invited_at timestamptz, joined_at timestamptz, last_seen_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(a.email, u.email), a.email IS NOT NULL, a.role, coalesce(a.gmail_beta, false), coalesce(a.note, ''), a.invited_at, u.created_at, u.last_seen_at
  FROM allowed_emails a
  FULL OUTER JOIN users u ON u.email = a.email
  ORDER BY coalesce(u.last_seen_at, u.created_at, a.invited_at) DESC NULLS LAST, 1
$$;
REVOKE ALL ON FUNCTION nexus_allowed_email(text), nexus_allow_email(text, text, boolean, text), nexus_admin_people() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION nexus_allowed_email(text), nexus_allow_email(text, text, boolean, text), nexus_admin_people() TO nexus_app;
