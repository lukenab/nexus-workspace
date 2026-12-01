-- Rolls back 0043_shares_deck_kind: drops shares.deck_kind (with its check). The "Đã gửi" tab of the admin page then says "Bộ thẻ" for every deck.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate`
-- applies it again. It can be run twice.
ALTER TABLE shares DROP CONSTRAINT IF EXISTS shares_deck_kind_check;
--> statement-breakpoint
ALTER TABLE shares DROP COLUMN IF EXISTS deck_kind;
