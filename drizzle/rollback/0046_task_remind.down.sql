-- Rolls back 0046_task_remind: drops plan_tasks.remind_min (with its check). Every task then reminds by the person's default again.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate`
-- applies it again. It can be run twice.
ALTER TABLE plan_tasks DROP CONSTRAINT IF EXISTS plan_tasks_remind_check;
--> statement-breakpoint
ALTER TABLE plan_tasks DROP COLUMN IF EXISTS remind_min;
