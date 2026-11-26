-- The guest list (allowed_emails) and each person's time zone (user_settings.tz). Every statement can be run again.
-- To go back, see drizzle/rollback/0009_allowed_emails.down.sql.
CREATE TABLE IF NOT EXISTS "allowed_emails" (
	"email" text PRIMARY KEY NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"gmail_beta" boolean DEFAULT false NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"invited_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "allowed_emails_email_check" CHECK ("allowed_emails"."email" = lower(btrim("allowed_emails"."email")) and "allowed_emails"."email" like '_%@_%._%'),
	CONSTRAINT "allowed_emails_role_check" CHECK ("allowed_emails"."role" in ('owner', 'member'))
);
--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "tz" text DEFAULT 'Asia/Ho_Chi_Minh' NOT NULL;
