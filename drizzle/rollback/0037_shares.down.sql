-- Rolls back 0037_shares and 0038_shares_rls: drops the recipients function and the shares table (with its policies). It holds only decks and notes
-- the owner sent and what became of them; whatever a recipient already added to their own data stays theirs. Run it by hand with the OWNER
-- connection, then delete the last two rows of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate` applies them
-- again. It can be run twice.
DROP FUNCTION IF EXISTS nexus_share_recipients();
--> statement-breakpoint
DROP TABLE IF EXISTS shares;
