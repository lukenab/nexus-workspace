-- Rolls back 0050_habit_step: drops habits.step (and its check). A habit counted in steps (2000 ml in steps of 500 ml, saved as 4 steps) shows its steps again as the plain unit it was before ("4 ml"): put such habits right by hand first.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate`
-- applies it again. It can be run twice.
ALTER TABLE habits DROP CONSTRAINT IF EXISTS habits_step_check;
--> statement-breakpoint
ALTER TABLE habits DROP COLUMN IF EXISTS step;
