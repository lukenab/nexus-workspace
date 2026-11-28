ALTER TABLE "feedback" ADD COLUMN "category" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback" ADD COLUMN "status" text DEFAULT 'new' NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_category_check" CHECK ("feedback"."category" in ('', 'bug', 'idea', 'ui', 'other'));--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_status_check" CHECK ("feedback"."status" in ('new', 'doing', 'done'));--> statement-breakpoint
-- The owner sorts what people wrote (a category) and says where they are with it (a status). The person who wrote it sees neither:
-- the app role can only add and read its own rows' text, and it cannot change these columns (no UPDATE grant on the table).
-- The admin list now returns both, and one more owner function changes them. Who may CALL them (only the owner of the project) is
-- decided in the app by requireOwner(), like the other admin functions.
DROP FUNCTION IF EXISTS nexus_admin_feedback();
--> statement-breakpoint
CREATE FUNCTION nexus_admin_feedback()
RETURNS TABLE (id uuid, email text, name text, message text, page text, category text, status text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT f.id, u.email, u.name, f.message, f.page, f.category, f.status, f.created_at
  FROM feedback f
  JOIN users u ON u.id = f.user_id
  ORDER BY f.created_at DESC
  LIMIT 200
$$;
--> statement-breakpoint
-- Changes the category and/or the status of one message (NULL leaves it as it is); true when there was one. A value that is not one of
-- the allowed ones is refused by the table's checks.
CREATE FUNCTION nexus_admin_update_feedback(p_id uuid, p_category text, p_status text)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH changed AS (
    UPDATE feedback SET category = coalesce(p_category, category), status = coalesce(p_status, status) WHERE id = p_id RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM changed)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_admin_feedback() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_admin_update_feedback(uuid, text, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_admin_feedback() TO nexus_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_admin_update_feedback(uuid, text, text) TO nexus_app;
