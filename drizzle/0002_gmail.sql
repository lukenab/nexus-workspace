CREATE TABLE "gmail_connections" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"google_email" text NOT NULL,
	"refresh_token_enc" text NOT NULL,
	"scope" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"last_sync_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gmail_connections_status_check" CHECK ("gmail_connections"."status" in ('active', 'reauth'))
);
--> statement-breakpoint
CREATE TABLE "gmail_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"gmail_message_id" text NOT NULL,
	"thread_id" text DEFAULT '' NOT NULL,
	"from_name" text DEFAULT '' NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"snippet" text DEFAULT '' NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"note_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gmail_items_user_message_key" UNIQUE("user_id","gmail_message_id"),
	CONSTRAINT "gmail_items_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "gmail_items_status_check" CHECK ("gmail_items"."status" in ('pending', 'saved', 'skipped'))
);
--> statement-breakpoint
ALTER TABLE "gmail_connections" ADD CONSTRAINT "gmail_connections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gmail_items" ADD CONSTRAINT "gmail_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gmail_items_user_idx" ON "gmail_items" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "gmail_items_user_status_idx" ON "gmail_items" USING btree ("user_id","status","received_at");