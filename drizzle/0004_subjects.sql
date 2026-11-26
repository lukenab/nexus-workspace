-- Subjects (môn): a per-person list that tasks point to by id, replacing the plain text in plan_tasks.course and the table
-- plan_courses. This file only ADDS things and copies the existing names into subjects; 0005 drops the old column and
-- table afterwards. Every statement can be run again without error (IF NOT EXISTS, guarded constraints, a guarded backfill).
-- To go back, see drizzle/rollback/0004_subjects.down.sql.

CREATE TABLE IF NOT EXISTS "subjects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subjects_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "subjects_name_check" CHECK (char_length("subjects"."name") between 1 and 30 and "subjects"."name" = btrim("subjects"."name"))
);
--> statement-breakpoint
ALTER TABLE "plan_tasks" ADD COLUMN IF NOT EXISTS "subject_id" uuid;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'subjects_user_id_users_id_fk') THEN
    ALTER TABLE "subjects" ADD CONSTRAINT "subjects_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
  -- A task and its subject are always the same person's (composite key); deleting a subject that is still used is refused.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plan_tasks_subject_fk') THEN
    ALTER TABLE "plan_tasks" ADD CONSTRAINT "plan_tasks_subject_fk" FOREIGN KEY ("user_id","subject_id") REFERENCES "public"."subjects"("user_id","id") ON DELETE no action ON UPDATE no action;
  END IF;
END $$;
--> statement-breakpoint
-- One name per person, whatever the case.
CREATE UNIQUE INDEX IF NOT EXISTS "subjects_user_name_key" ON "subjects" USING btree ("user_id",lower("name"));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subjects_user_idx" ON "subjects" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "plan_tasks_user_subject_idx" ON "plan_tasks" USING btree ("user_id","subject_id");
--> statement-breakpoint
-- Backfill, one person at a time: the subjects they already use (in tasks, or added with the old "+ Môn mới…") become real
-- subjects (the names the default courses had keep their old colors, the others take the palette in turn) and their tasks
-- point to them. The person is set the way the app sets it, so this also works when the tables force row level security on
-- the owner. Nobody gets subjects they never had. Skipped once the old column is gone.
DO $$
DECLARE
  u uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'plan_tasks' AND column_name = 'course'
  ) THEN
    RETURN;
  END IF;

  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);

    INSERT INTO subjects (user_id, name, color)
    SELECT
      u,
      n.name,
      coalesce(
        CASE n.name
          WHEN 'SWD392' THEN '#7a56c4' WHEN 'MMA301' THEN '#3a73b8' WHEN 'SDN302' THEN '#3a8a5a'
          WHEN 'EXE101' THEN '#c2453c' WHEN 'Tiếng Anh' THEN '#b87a12'
        END,
        (ARRAY['#7a56c4', '#3a73b8', '#3a8a5a', '#c2453c', '#b87a12', '#1f6f78', '#c96fa8', '#6b7a2e'])[
          ((SELECT count(*) FROM subjects s0 WHERE s0.user_id = u) + n.rn - 1) % 8 + 1
        ]
      )
    FROM (
      SELECT g.name, row_number() OVER (ORDER BY g.first_at, g.name) AS rn
      FROM (
        SELECT min(raw.name) AS name, min(raw.src) AS first_at
        FROM (
          SELECT left(btrim(regexp_replace(t.course, '\s+', ' ', 'g')), 30) AS name, 0 AS src
          FROM plan_tasks t WHERE t.user_id = u AND t.course <> ''
          UNION ALL
          SELECT left(btrim(regexp_replace(c.name, '\s+', ' ', 'g')), 30), 1
          FROM plan_courses c WHERE c.user_id = u
        ) raw
        WHERE raw.name <> '' AND lower(raw.name) <> 'cá nhân'
        GROUP BY lower(raw.name)
      ) g
    ) n
    WHERE NOT EXISTS (SELECT 1 FROM subjects s WHERE s.user_id = u AND lower(s.name) = lower(n.name))
    ON CONFLICT DO NOTHING;

    UPDATE plan_tasks t SET subject_id = s.id
    FROM subjects s
    WHERE t.user_id = u AND t.subject_id IS NULL AND t.course <> '' AND s.user_id = u
      AND lower(s.name) = lower(left(btrim(regexp_replace(t.course, '\s+', ' ', 'g')), 30));
  END LOOP;

  PERFORM set_config('app.user_id', '', true);
END $$;
