ALTER TABLE "quiz_runs" ADD COLUMN "kind" text DEFAULT 'quiz' NOT NULL;--> statement-breakpoint
ALTER TABLE "quiz_runs" DROP CONSTRAINT "quiz_runs_user_id_deck_id_pk";--> statement-breakpoint
ALTER TABLE "quiz_runs" ADD CONSTRAINT "quiz_runs_user_id_deck_id_kind_pk" PRIMARY KEY("user_id","deck_id","kind");--> statement-breakpoint
ALTER TABLE "quiz_runs" ADD CONSTRAINT "quiz_runs_kind_check" CHECK ("quiz_runs"."kind" in ('quiz', 'cards'));
