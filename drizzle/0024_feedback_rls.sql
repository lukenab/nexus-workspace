-- "Feedback Nexus": what a person writes in the sidebar. A person may add rows and read their own; nothing else.
-- Row level security is ENABLED but not FORCED on this table, on purpose: the two admin functions below run as the owner of the
-- table and must read everybody's rows (the owner of the project reads them on the admin page). The app role is always bound by the policy.
ALTER TABLE "feedback" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feedback' AND policyname = 'feedback_owner_only') THEN
    CREATE POLICY feedback_owner_only ON feedback
      USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
      WITH CHECK (user_id = nullif(current_setting('app.user_id', true), '')::uuid);
  END IF;
END $$;
--> statement-breakpoint
GRANT SELECT, INSERT ON feedback TO nexus_app;
--> statement-breakpoint
-- The admin page: every message with who wrote it, newest first (at most 200). Who may CALL these (only the owner of the project) is
-- decided in the app by requireOwner(), like the other admin functions (drizzle/0022).
CREATE OR REPLACE FUNCTION nexus_admin_feedback()
RETURNS TABLE (id uuid, email text, name text, message text, page text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT f.id, u.email, u.name, f.message, f.page, f.created_at
  FROM feedback f
  JOIN users u ON u.id = f.user_id
  ORDER BY f.created_at DESC
  LIMIT 200
$$;
--> statement-breakpoint
-- Removes one message; true when there was one.
CREATE OR REPLACE FUNCTION nexus_admin_delete_feedback(p_id uuid)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH gone AS (DELETE FROM feedback WHERE id = p_id RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM gone)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_admin_feedback() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_admin_delete_feedback(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_admin_feedback() TO nexus_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_admin_delete_feedback(uuid) TO nexus_app;
