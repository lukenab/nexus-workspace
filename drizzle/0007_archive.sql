-- Lưu trữ: tasks, notes and habits can be put away (archived_at) and deleted with a short undo (deleted_at). Habits already
-- had archived_at. Decks have no table yet. Every statement can be run again without error.
ALTER TABLE "habits" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN IF NOT EXISTS "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "plan_tasks" ADD COLUMN IF NOT EXISTS "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "plan_tasks" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "habits_user_archived_idx" ON "habits" USING btree ("user_id","archived_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "habits_user_deleted_idx" ON "habits" USING btree ("user_id","deleted_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notes_user_archived_idx" ON "notes" USING btree ("user_id","archived_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notes_user_deleted_idx" ON "notes" USING btree ("user_id","deleted_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "plan_tasks_user_archived_idx" ON "plan_tasks" USING btree ("user_id","archived_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "plan_tasks_user_deleted_idx" ON "plan_tasks" USING btree ("user_id","deleted_at");
