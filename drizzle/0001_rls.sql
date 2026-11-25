-- Row level security: the second lock behind the user_id filters in the data layer.
-- The app connects as `nexus_app` (not the owner) and every request runs in a transaction that first sets
-- `app.user_id` (src/db/with-user.ts). With no value set, a policy matches nothing (fails closed).

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_app') THEN
    CREATE ROLE nexus_app NOLOGIN NOBYPASSRLS;
  END IF;
END $$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO nexus_app;
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'user_settings', 'plan_courses', 'plan_tasks', 'plan_subtasks', 'note_categories',
    'notes', 'task_note_links', 'habits', 'habit_logs', 'streak_state'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    -- FORCE: the rule also binds the table owner, so a mistaken connection as the owner is still limited.
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid) WITH CHECK (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid)',
      t || '_owner_only', t
    );
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO nexus_app', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- users: a person sees and edits only their own row; rows are created by the function below.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY users_self_select ON users FOR SELECT
  USING (id = nullif(current_setting('app.user_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY users_self_update ON users FOR UPDATE
  USING (id = nullif(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK (id = nullif(current_setting('app.user_id', true), '')::uuid);
--> statement-breakpoint
GRANT SELECT ON users TO nexus_app;
--> statement-breakpoint
GRANT UPDATE (name, image, onboarded_at) ON users TO nexus_app;
--> statement-breakpoint
-- Sign-in happens before any user id is known, so this one function (running as the owner) creates or updates
-- the row for an email and returns its id. It is the only way the app role can insert into users.
CREATE OR REPLACE FUNCTION nexus_upsert_user(p_email text, p_name text, p_image text)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO users (email, name, image)
  VALUES (lower(p_email), p_name, p_image)
  ON CONFLICT (email) DO UPDATE SET name = excluded.name, image = excluded.image
  RETURNING id
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_upsert_user(text, text, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_upsert_user(text, text, text) TO nexus_app;
