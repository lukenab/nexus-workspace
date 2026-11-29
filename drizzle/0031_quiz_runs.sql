CREATE TABLE "quiz_runs" (
	"user_id" uuid NOT NULL,
	"deck_id" uuid NOT NULL,
	"state" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quiz_runs_user_id_deck_id_pk" PRIMARY KEY("user_id","deck_id"),
	CONSTRAINT "quiz_runs_size_check" CHECK (pg_column_size("quiz_runs"."state") <= 262144)
);
--> statement-breakpoint
ALTER TABLE "quiz_runs" ADD CONSTRAINT "quiz_runs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_runs" ADD CONSTRAINT "quiz_runs_deck_fk" FOREIGN KEY ("user_id","deck_id") REFERENCES "public"."decks"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quiz_runs_user_idx" ON "quiz_runs" USING btree ("user_id");