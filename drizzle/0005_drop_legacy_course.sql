-- The old plain-text subject column and the table of added courses: everything in them was copied into subjects by 0004.
-- Re-runnable (IF EXISTS). To go back, see drizzle/rollback/0004_subjects.down.sql.
DROP TABLE IF EXISTS "plan_courses" CASCADE;--> statement-breakpoint
ALTER TABLE "plan_tasks" DROP COLUMN IF EXISTS "course";
