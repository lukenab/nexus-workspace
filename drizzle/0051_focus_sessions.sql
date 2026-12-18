CREATE TABLE "focus_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"task_id" uuid,
	"title" text DEFAULT '' NOT NULL,
	"subject_id" uuid,
	"kind" text DEFAULT 'pomodoro' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"seconds" integer NOT NULL,
	"day" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "focus_sessions_kind_check" CHECK ("focus_sessions"."kind" in ('pomodoro', 'manual')),
	CONSTRAINT "focus_sessions_seconds_check" CHECK ("focus_sessions"."seconds" between 1 and 14400),
	CONSTRAINT "focus_sessions_title_check" CHECK (char_length("focus_sessions"."title") <= 200)
);
--> statement-breakpoint
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "focus_sessions_user_day_idx" ON "focus_sessions" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "focus_sessions_user_task_idx" ON "focus_sessions" USING btree ("user_id","task_id");