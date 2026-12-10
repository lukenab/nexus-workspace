ALTER TABLE "habits" ADD COLUMN "step" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_step_check" CHECK ("habits"."step" between 1 and 10000);