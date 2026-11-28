-- A person may delete their own account. The app role cannot delete from users (there is no DELETE policy), so this one function
-- (running as the owner) does it, and only for the person the session says is asking: it refuses any other id. Every personal
-- table cascades from users (ON DELETE cascade), so everything of theirs goes in the same statement. The guest list
-- (allowed_emails) is not personal data and stays: whoever was invited may sign in again and start from nothing.
CREATE OR REPLACE FUNCTION nexus_delete_user(p_user uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_removed integer;
BEGIN
  IF p_user IS NULL OR p_user IS DISTINCT FROM nullif(current_setting('app.user_id', true), '')::uuid THEN
    RAISE EXCEPTION 'nexus_delete_user: only the signed-in person may delete their own account';
  END IF;
  DELETE FROM users WHERE id = p_user;
  GET DIAGNOSTICS v_removed = ROW_COUNT;
  RETURN v_removed = 1;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_delete_user(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_delete_user(uuid) TO nexus_app;
