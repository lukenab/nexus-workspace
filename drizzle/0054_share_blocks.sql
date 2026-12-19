CREATE TABLE "share_blocks" (
	"user_id" uuid NOT NULL,
	"blocked_id" uuid NOT NULL,
	"blocked_name" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "share_blocks_user_id_blocked_id_pk" PRIMARY KEY("user_id","blocked_id"),
	CONSTRAINT "share_blocks_not_self_check" CHECK ("share_blocks"."user_id" <> "share_blocks"."blocked_id"),
	CONSTRAINT "share_blocks_name_check" CHECK (char_length("share_blocks"."blocked_name") <= 300)
);
--> statement-breakpoint
ALTER TABLE "share_blocks" ADD CONSTRAINT "share_blocks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "share_blocks" ADD CONSTRAINT "share_blocks_blocked_id_users_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;