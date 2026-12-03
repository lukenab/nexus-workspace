-- Rolls back 0045_shares_source: drops shares.source_id. The "Đã gửi" tab of the admin page then groups what was sent by kind and title again
-- (two documents with one title look alike), and the dialog "Gửi cho người dùng" marks people by title.
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate`
-- applies it again. It can be run twice.
ALTER TABLE shares DROP COLUMN IF EXISTS source_id;
