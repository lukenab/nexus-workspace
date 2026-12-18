-- Rolls back 0053_task_estimate: drops plan_tasks.estimate_min (with its check). The estimates of the tasks are lost; the focus sessions stay.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate`
-- applies it again. It can be run twice.
ALTER TABLE plan_tasks DROP CONSTRAINT IF EXISTS plan_tasks_estimate_check;
--> statement-breakpoint
ALTER TABLE plan_tasks DROP COLUMN IF EXISTS estimate_min;
