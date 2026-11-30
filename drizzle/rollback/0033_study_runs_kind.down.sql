-- Rolls back 0033_study_runs_kind: removes the places where flashcard rounds stopped, then the `kind` column, and puts the primary key of
-- quiz_runs back as it was in 0031 (one row for each person and deck). Run it by hand with the OWNER connection, then delete the last row of
-- drizzle.__drizzle_migrations (by created_at). It can be run twice.
DELETE FROM quiz_runs WHERE kind <> 'quiz';
ALTER TABLE quiz_runs DROP CONSTRAINT IF EXISTS quiz_runs_kind_check;
ALTER TABLE quiz_runs DROP CONSTRAINT IF EXISTS quiz_runs_user_id_deck_id_kind_pk;
ALTER TABLE quiz_runs DROP COLUMN IF EXISTS kind;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'quiz_runs_user_id_deck_id_pk') THEN
    ALTER TABLE quiz_runs ADD CONSTRAINT quiz_runs_user_id_deck_id_pk PRIMARY KEY (user_id, deck_id);
  END IF;
END $$;
