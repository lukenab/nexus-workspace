CREATE TABLE IF NOT EXISTS "focus_tally" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"minutes" integer NOT NULL,
	CONSTRAINT "focus_tally_user_id_day_pk" PRIMARY KEY("user_id","day"),
	CONSTRAINT "focus_tally_minutes_check" CHECK ("focus_tally"."minutes" between 1 and 1440)
);
--> statement-breakpoint
ALTER TABLE "focus_tally" ADD CONSTRAINT "focus_tally_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "focus_tally_user_idx" ON "focus_tally" USING btree ("user_id");