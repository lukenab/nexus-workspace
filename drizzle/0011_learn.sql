CREATE TABLE "deck_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"deck_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"question" text DEFAULT '' NOT NULL,
	"answer" text DEFAULT '' NOT NULL,
	"options" jsonb,
	"answer_index" integer,
	"explanation" text,
	"ease" double precision DEFAULT 2.5 NOT NULL,
	"interval_days" integer DEFAULT 0 NOT NULL,
	"due_date" date NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deck_items_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "deck_items_interval_check" CHECK ("deck_items"."interval_days" between 0 and 36500)
);
--> statement-breakpoint
CREATE TABLE "decks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"subject_id" uuid,
	"title" text DEFAULT '' NOT NULL,
	"kind" text DEFAULT 'cards' NOT NULL,
	"last_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "decks_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "decks_kind_check" CHECK ("decks"."kind" in ('cards', 'quiz'))
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"subject_id" uuid,
	"name" text NOT NULL,
	"ext" text NOT NULL,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"storage_key" text,
	"status" text DEFAULT 'uploading' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "documents_status_check" CHECK ("documents"."status" in ('uploading', 'ready', 'nofile'))
);
--> statement-breakpoint
CREATE TABLE "review_tally" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"subject_id" uuid,
	"n" integer DEFAULT 0 NOT NULL,
	"right" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "review_tally_check" CHECK ("review_tally"."n" >= 0 and "review_tally"."right" between 0 and "review_tally"."n")
);
--> statement-breakpoint
ALTER TABLE "deck_items" ADD CONSTRAINT "deck_items_deck_fk" FOREIGN KEY ("user_id","deck_id") REFERENCES "public"."decks"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decks" ADD CONSTRAINT "decks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decks" ADD CONSTRAINT "decks_subject_fk" FOREIGN KEY ("user_id","subject_id") REFERENCES "public"."subjects"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_subject_fk" FOREIGN KEY ("user_id","subject_id") REFERENCES "public"."subjects"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_tally" ADD CONSTRAINT "review_tally_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_tally" ADD CONSTRAINT "review_tally_subject_fk" FOREIGN KEY ("user_id","subject_id") REFERENCES "public"."subjects"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deck_items_user_idx" ON "deck_items" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "deck_items_deck_idx" ON "deck_items" USING btree ("user_id","deck_id");--> statement-breakpoint
CREATE INDEX "decks_user_idx" ON "decks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "decks_user_subject_idx" ON "decks" USING btree ("user_id","subject_id");--> statement-breakpoint
CREATE INDEX "decks_user_archived_idx" ON "decks" USING btree ("user_id","archived_at");--> statement-breakpoint
CREATE INDEX "decks_user_deleted_idx" ON "decks" USING btree ("user_id","deleted_at");--> statement-breakpoint
CREATE INDEX "documents_user_idx" ON "documents" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "documents_user_subject_idx" ON "documents" USING btree ("user_id","subject_id");--> statement-breakpoint
CREATE UNIQUE INDEX "review_tally_key" ON "review_tally" USING btree ("user_id","day",coalesce("subject_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "review_tally_user_idx" ON "review_tally" USING btree ("user_id");