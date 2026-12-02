-- Rolls back 0044_shares_revoked: removes the sender's right to take a share back and the status 'revoked' (a revoked share becomes 'declined', which is
-- how the recipient would have seen it: gone from their bell). Run it by hand with the OWNER connection, then delete the last row of
-- drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate` applies it again. It can be run twice.
DROP POLICY IF EXISTS shares_revoke ON shares;
--> statement-breakpoint
ALTER TABLE shares NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
UPDATE shares SET status = 'declined' WHERE status = 'revoked';
--> statement-breakpoint
ALTER TABLE shares FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shares DROP CONSTRAINT IF EXISTS shares_status_check;
--> statement-breakpoint
ALTER TABLE shares ADD CONSTRAINT shares_status_check CHECK (status in ('pending', 'accepted', 'declined'));
