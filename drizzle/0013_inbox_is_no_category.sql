-- Hộp thư is where notes with no category are: it is not a row of note_categories. Saving an email used to make a real category named
-- "Hộp thư", which then showed next to the built-in one. Every note in such a category goes back to "no category" and the category
-- is removed. The person is set the way the app sets it (app.user_id), so it also works when the tables force row level security.
-- It can be run again without error: with nothing left to change it does nothing.
DO $$
DECLARE
  u uuid;
BEGIN
  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);
    UPDATE notes SET category_id = NULL
      WHERE user_id = u AND category_id IN (SELECT id FROM note_categories WHERE user_id = u AND lower(name) = lower('Hộp thư'));
    DELETE FROM note_categories WHERE user_id = u AND lower(name) = lower('Hộp thư');
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
END $$;
