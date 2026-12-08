-- Rolls back 0049_tally_fresh: drops review_tally.fresh (with its check). The daily limit of new items then counts nothing already done today.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate`
-- applies it again. It can be run twice.
ALTER TABLE review_tally DROP CONSTRAINT IF EXISTS review_tally_fresh_check;
--> statement-breakpoint
ALTER TABLE review_tally DROP COLUMN IF EXISTS fresh;
