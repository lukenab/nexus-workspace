-- Statuses and priorities the person adds to the built-in ones. A task keeps its built-in `status` (what it counts as) and, when it
-- uses a status the person made, that status's id in `status_key`; the options themselves (name, color, what a status counts as)
-- are one document in user_settings. Every statement can be run again without error.
ALTER TABLE "plan_tasks" ADD COLUMN IF NOT EXISTS "status_key" text;--> statement-breakpoint
ALTER TABLE "plan_tasks" ADD COLUMN IF NOT EXISTS "prio_key" text;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "plan_options" jsonb DEFAULT '{"status":[],"prio":[]}'::jsonb NOT NULL;
