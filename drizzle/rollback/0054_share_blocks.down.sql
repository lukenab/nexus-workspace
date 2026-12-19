-- Rolls back 0054_share_blocks and 0055_share_blocks_rls: puts back the owner's list of recipients as it was in 0038 (everybody, blocked or not), drops the lookup function and drops the
-- table share_blocks (its policy and grants go with it). Who blocked whom is lost; what was sent stays.
-- Run it by hand with the OWNER connection, then delete the last two rows of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate` applies them again. It can be run twice.
CREATE OR REPLACE FUNCTION nexus_share_recipients()
RETURNS TABLE (id uuid, email text, name text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.id, u.email, coalesce(u.name, '')
  FROM users u
  ORDER BY lower(coalesce(nullif(u.name, ''), u.email)), u.email
$$;
DROP FUNCTION IF EXISTS nexus_share_people(uuid[], text);
DROP TABLE IF EXISTS share_blocks;
