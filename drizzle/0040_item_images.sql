CREATE TABLE "item_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"storage_key" text NOT NULL,
	"mime" text NOT NULL,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'uploading' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "item_images_user_id_key" UNIQUE("user_id","id"),
	CONSTRAINT "item_images_status_check" CHECK ("item_images"."status" in ('uploading', 'ready')),
	CONSTRAINT "item_images_mime_check" CHECK ("item_images"."mime" in ('image/webp', 'image/jpeg', 'image/png'))
);
--> statement-breakpoint
ALTER TABLE "deck_items" ADD COLUMN "image_id" uuid;--> statement-breakpoint
ALTER TABLE "item_images" ADD CONSTRAINT "item_images_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "item_images_user_idx" ON "item_images" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "deck_items" ADD CONSTRAINT "deck_items_image_fk" FOREIGN KEY ("user_id","image_id") REFERENCES "public"."item_images"("user_id","id") ON DELETE no action ON UPDATE no action;