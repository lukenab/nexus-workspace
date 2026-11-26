-- Rolls back 0004_subjects, 0005_drop_legacy_course and 0006_subjects_rls: puts the plain-text course column and the table of
-- added courses back (filled from subjects) and removes subjects. Run it by hand with the OWNER connection (never by the
-- migrator), then delete the three rows of those migrations from drizzle.__drizzle_migrations (the last three by created_at)
-- so that a later `npm run db:migrate` applies them again. It can be run twice.
BEGIN;

ALTER TABLE plan_tasks ADD COLUMN IF NOT EXISTS course text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS plan_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT plan_courses_user_name_key UNIQUE (user_id, name)
);
CREATE INDEX IF NOT EXISTS plan_courses_user_idx ON plan_courses (user_id);
ALTER TABLE plan_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_courses FORCE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'plan_courses' AND policyname = 'plan_courses_owner_only') THEN
    CREATE POLICY plan_courses_owner_only ON plan_courses
      USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
      WITH CHECK (user_id = nullif(current_setting('app.user_id', true), '')::uuid);
  END IF;
END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON plan_courses TO nexus_app;

-- Copy the names back, one person at a time (the tables force row level security on the owner).
DO $$
DECLARE
  u uuid;
BEGIN
  IF to_regclass('public.subjects') IS NULL THEN
    RETURN;
  END IF;
  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);
    UPDATE plan_tasks t SET course = s.name FROM subjects s WHERE t.user_id = u AND s.user_id = u AND s.id = t.subject_id;
    INSERT INTO plan_courses (user_id, name) SELECT u, s.name FROM subjects s WHERE s.user_id = u ON CONFLICT DO NOTHING;
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
END $$;

ALTER TABLE plan_tasks DROP CONSTRAINT IF EXISTS plan_tasks_subject_fk;
DROP INDEX IF EXISTS plan_tasks_user_subject_idx;
ALTER TABLE plan_tasks DROP COLUMN IF EXISTS subject_id;
DROP TABLE IF EXISTS subjects CASCADE;

COMMIT;
