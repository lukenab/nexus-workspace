ALTER TABLE "users" ADD COLUMN "last_seen_at" timestamp with time zone;--> statement-breakpoint
GRANT UPDATE (last_seen_at) ON users TO nexus_app;
--> statement-breakpoint
-- The numbers of the admin page. The app role cannot read other people's rows in users (row level security), so these two
-- functions (running as the owner) count and list them. They give counts and e-mail addresses, never anything a person wrote.
-- Who may CALL them (only the owner of the project) is decided in the app by requireOwner(), like the guest list functions.
CREATE OR REPLACE FUNCTION nexus_admin_stats()
RETURNS TABLE (total integer, joined_7d integer, joined_30d integer, active_1d integer, active_7d integer, active_30d integer)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    count(*)::integer,
    (count(*) FILTER (WHERE created_at > now() - interval '7 days'))::integer,
    (count(*) FILTER (WHERE created_at > now() - interval '30 days'))::integer,
    (count(*) FILTER (WHERE last_seen_at > now() - interval '1 day'))::integer,
    (count(*) FILTER (WHERE last_seen_at > now() - interval '7 days'))::integer,
    (count(*) FILTER (WHERE last_seen_at > now() - interval '30 days'))::integer
  FROM users
$$;
--> statement-breakpoint
-- Everybody who is on the guest list or has an account: one row per address.
CREATE OR REPLACE FUNCTION nexus_admin_people()
RETURNS TABLE (email text, listed boolean, role text, gmail_beta boolean, note text, invited_at timestamptz, joined_at timestamptz, last_seen_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(a.email, u.email), a.email IS NOT NULL, a.role, coalesce(a.gmail_beta, false), coalesce(a.note, ''), a.invited_at, u.created_at, u.last_seen_at
  FROM allowed_emails a
  FULL OUTER JOIN users u ON u.email = a.email
  ORDER BY coalesce(u.last_seen_at, u.created_at, a.invited_at) DESC NULLS LAST, 1
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_admin_stats() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_admin_people() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_admin_stats() TO nexus_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_admin_people() TO nexus_app;
