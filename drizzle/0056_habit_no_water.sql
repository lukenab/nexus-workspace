-- The choice "Nước (ml)" is gone: a habit can no longer be counted in ml, where one tap added 500 ml. Every such habit becomes a plain count
-- ("lần"): 2000 ml in steps of 500 ml was saved as a target of 4, with a number of taps for each day, so it is now 4 lần with the same history.
-- A unit "ml" that goes one by one (typed by hand before the choice existed, step 1) is the person's own and stays. habits.step is left as it
-- was: the app no longer reads it, and the rollback needs it to tell which habits were counted in ml. The person is set the way the app sets it
-- (app.user_id), so it also works when the table forces row level security. It can be run again without error: with nothing left it does nothing.
DO $$
DECLARE
  u uuid;
BEGIN
  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);
    UPDATE habits SET unit = 'lần' WHERE user_id = u AND step > 1 AND lower(btrim(unit)) = 'ml';
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
END $$;
