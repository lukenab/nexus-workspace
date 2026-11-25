CREATE TABLE "habit_logs" (
	"user_id" uuid NOT NULL,
	"habit_id" uuid NOT NULL,
	"day" date NOT NULL,
	"value" integer NOT NULL,
	CONSTRAINT "habit_logs_user_id_habit_id_day_pk" PRIMARY KEY("user_id","habit_id","day"),
	CONSTRAINT "habit_logs_value_check" CHECK ("habit_logs"."value" > 0)
);
--> statement-breakpoint
CREATE TABLE "habits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"color" text NOT NULL,
	"days" smallint[] NOT NULL,
	"target" integer DEFAULT 0 NOT NULL,
	"unit" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "habits_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "habits_days_check" CHECK (cardinality("habits"."days") between 1 and 7),
	CONSTRAINT "habits_target_check" CHECK ("habits"."target" between 0 and 99)
);
--> statement-breakpoint
CREATE TABLE "note_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text DEFAULT '#8a9592' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "note_categories_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "note_categories_user_name_key" UNIQUE("user_id","name")
);
--> statement-breakpoint
CREATE TABLE "notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid,
	"title" text DEFAULT '' NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"draft" text DEFAULT '' NOT NULL,
	"blocks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notes_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "notes_source_check" CHECK ("notes"."source" in ('manual', 'gmail'))
);
--> statement-breakpoint
CREATE TABLE "plan_courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_courses_user_name_key" UNIQUE("user_id","name")
);
--> statement-breakpoint
CREATE TABLE "plan_subtasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"text" text DEFAULT '' NOT NULL,
	"done" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"course" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'todo' NOT NULL,
	"prio" text DEFAULT 'mid' NOT NULL,
	"due_date" date,
	"due_time" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"starred" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_tasks_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "plan_tasks_status_check" CHECK ("plan_tasks"."status" in ('todo', 'doing', 'done')),
	CONSTRAINT "plan_tasks_prio_check" CHECK ("plan_tasks"."prio" in ('high', 'mid', 'low'))
);
--> statement-breakpoint
CREATE TABLE "streak_state" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"best" integer DEFAULT 0 NOT NULL,
	"last_counted_day" date,
	"day" date,
	"today_task_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"history" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"restore_month" text DEFAULT '' NOT NULL,
	"restore_used" integer DEFAULT 0 NOT NULL,
	"pending" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_note_links" (
	"user_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"note_id" uuid NOT NULL,
	CONSTRAINT "task_note_links_user_id_task_id_note_id_pk" PRIMARY KEY("user_id","task_id","note_id")
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"quote" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"image" text,
	"onboarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "habit_logs" ADD CONSTRAINT "habit_logs_habit_fk" FOREIGN KEY ("user_id","habit_id") REFERENCES "public"."habits"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_categories" ADD CONSTRAINT "note_categories_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_category_fk" FOREIGN KEY ("user_id","category_id") REFERENCES "public"."note_categories"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_courses" ADD CONSTRAINT "plan_courses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_subtasks" ADD CONSTRAINT "plan_subtasks_task_fk" FOREIGN KEY ("user_id","task_id") REFERENCES "public"."plan_tasks"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_tasks" ADD CONSTRAINT "plan_tasks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "streak_state" ADD CONSTRAINT "streak_state_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_note_links" ADD CONSTRAINT "task_note_links_task_fk" FOREIGN KEY ("user_id","task_id") REFERENCES "public"."plan_tasks"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_note_links" ADD CONSTRAINT "task_note_links_note_fk" FOREIGN KEY ("user_id","note_id") REFERENCES "public"."notes"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "habit_logs_user_idx" ON "habit_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "habit_logs_user_day_idx" ON "habit_logs" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "habits_user_idx" ON "habits" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "note_categories_user_idx" ON "note_categories" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "notes_user_idx" ON "notes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "notes_user_category_idx" ON "notes" USING btree ("user_id","category_id");--> statement-breakpoint
CREATE INDEX "plan_courses_user_idx" ON "plan_courses" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "plan_subtasks_user_idx" ON "plan_subtasks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "plan_subtasks_task_idx" ON "plan_subtasks" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "plan_tasks_user_idx" ON "plan_tasks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "plan_tasks_user_due_idx" ON "plan_tasks" USING btree ("user_id","due_date");--> statement-breakpoint
CREATE INDEX "task_note_links_user_idx" ON "task_note_links" USING btree ("user_id");