-- Rolls back 0048_deck_pause: drops decks.paused and decks.paused_until. Every deck counts as due again.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate`
-- applies it again. It can be run twice.
ALTER TABLE decks DROP COLUMN IF EXISTS paused_until;
--> statement-breakpoint
ALTER TABLE decks DROP COLUMN IF EXISTS paused;
