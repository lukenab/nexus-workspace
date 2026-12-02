ALTER TABLE "shares" DROP CONSTRAINT "shares_status_check";--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_status_check" CHECK ("shares"."status" in ('pending', 'accepted', 'declined', 'revoked'));--> statement-breakpoint
-- The sender takes back a share nobody has answered yet: the one change the sender may make to a share, from pending to revoked, with what was in it
-- emptied (so the pictures it held are swept like those of any unused picture, drizzle/0041). Both policies for UPDATE are added together (a row
-- is changed when ANY of them lets it through), so the recipient still answers theirs (drizzle/0038) and nobody can do anything else to somebody's share.
CREATE POLICY shares_revoke ON shares FOR UPDATE
  USING (sender_id = nullif(current_setting('app.user_id', true), '')::uuid AND status = 'pending')
  WITH CHECK (sender_id = nullif(current_setting('app.user_id', true), '')::uuid AND status = 'revoked' AND payload IS NULL);
