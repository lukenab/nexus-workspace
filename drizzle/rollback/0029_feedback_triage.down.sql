-- Rolls back 0029_feedback_triage: puts the admin list function back as it was in 0024 and drops the category and the status of the
-- messages (what the owner sorted is lost; the messages stay). Run it by hand with the OWNER connection, then delete the last row of
-- drizzle.__drizzle_migrations (by created_at). It can be run twice.
DROP FUNCTION IF EXISTS nexus_admin_update_feedback(uuid, text, text);
DROP FUNCTION IF EXISTS nexus_admin_feedback();
ALTER TABLE feedback DROP CONSTRAINT IF EXISTS feedback_category_check;
ALTER TABLE feedback DROP CONSTRAINT IF EXISTS feedback_status_check;
ALTER TABLE feedback DROP COLUMN IF EXISTS category;
ALTER TABLE feedback DROP COLUMN IF EXISTS status;
CREATE FUNCTION nexus_admin_feedback()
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
REVOKE ALL ON FUNCTION nexus_admin_feedback() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION nexus_admin_feedback() TO nexus_app;
