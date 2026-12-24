-- Rolls back 0056_habit_no_water: a habit that still carries a step and is counted in "lần" goes back to "ml" (those are the ones the migration
-- changed; a habit set up again since then as a count of "lần" keeps its old step too, so look before running this long after the migration).
-- Run it by hand with the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate`
-- applies it again. It can be run twice.
DO $$
DECLARE
  u uuid;
BEGIN
  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);
    UPDATE habits SET unit = 'ml' WHERE user_id = u AND step > 1 AND unit = 'lần';
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
END $$;
