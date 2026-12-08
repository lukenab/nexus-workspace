-- Rolls back 0047_item_result: drops deck_items.last_result (with its check). The bar of a deck row then reads each item from its schedule again.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate`
-- applies it again. It can be run twice.
ALTER TABLE deck_items DROP CONSTRAINT IF EXISTS deck_items_last_result_check;
--> statement-breakpoint
ALTER TABLE deck_items DROP COLUMN IF EXISTS last_result;
