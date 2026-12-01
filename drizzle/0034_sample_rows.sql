CREATE TABLE "sample_rows" (
	"user_id" uuid NOT NULL,
	"table_name" text NOT NULL,
	"row_id" uuid NOT NULL,
	CONSTRAINT "sample_rows_user_id_table_name_row_id_pk" PRIMARY KEY("user_id","table_name","row_id"),
	CONSTRAINT "sample_rows_table_check" CHECK ("sample_rows"."table_name" in ('plan_tasks', 'notes', 'habits', 'decks'))
);
--> statement-breakpoint
ALTER TABLE "sample_rows" ADD CONSTRAINT "sample_rows_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sample_rows_user_idx" ON "sample_rows" USING btree ("user_id");