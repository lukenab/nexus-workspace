-- Rolls back 0039_multi_answer: drops deck_items.answer_indexes (with its check). A multiple-choice question that had two or more right answers is
-- left with only its first right answer (answer_index, which was kept up to date), so it still works as an ordinary question. Run it by hand with
-- the OWNER connection, then delete the last row of drizzle.__drizzle_migrations (by created_at) so a later `npm run db:migrate` applies it again.
-- It can be run twice.
ALTER TABLE deck_items DROP CONSTRAINT IF EXISTS deck_items_answer_indexes_check;
--> statement-breakpoint
ALTER TABLE deck_items DROP COLUMN IF EXISTS answer_indexes;
