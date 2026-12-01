-- Rolls back 0040_item_images and 0041_item_images_rls: drops the sweep function, the link from deck_items to a picture (deck_items.image_id) and the item_images table.
-- The questions keep their text and their options; they only lose the picture. The picture files stay in the bucket (nothing points to them any more): remove the
-- folder u/<user id>/img/ there if the space matters. Run it by hand with the OWNER connection, then delete the last TWO rows of drizzle.__drizzle_migrations
-- (by created_at) so a later `npm run db:migrate` applies them again. It can be run twice.
DROP FUNCTION IF EXISTS nexus_sweep_item_images(interval);
--> statement-breakpoint
ALTER TABLE deck_items DROP CONSTRAINT IF EXISTS deck_items_image_fk;
--> statement-breakpoint
ALTER TABLE deck_items DROP COLUMN IF EXISTS image_id;
--> statement-breakpoint
DROP TABLE IF EXISTS item_images;
