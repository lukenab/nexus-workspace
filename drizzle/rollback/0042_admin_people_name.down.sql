-- Rolls back 0042_admin_people_name: nexus_admin_people() goes back to what drizzle/0028 made (no name column). Run it by hand with the OWNER connection,
-- then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate` applies it again. It can be run twice.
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
REVOKE ALL ON FUNCTION nexus_admin_people() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_admin_people() TO nexus_app;
