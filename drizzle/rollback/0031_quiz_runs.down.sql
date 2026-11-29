-- Rolls back 0031_quiz_runs and 0032_quiz_runs_rls: drops the quiz_runs table (with its policy). It holds only where a person stopped in a
-- round of multiple choice, nothing else of theirs. Run it by hand with the OWNER connection, then delete the last two rows of
-- drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate` applies them again. It can be run twice.
DROP TABLE IF EXISTS quiz_runs;
