-- Row level security for the Gmail tables (same rule as drizzle/0001_rls.sql), and the link from an email to the note
-- made from it.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['gmail_connections', 'gmail_items'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid) WITH CHECK (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid)',
      t || '_owner_only', t
    );
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO nexus_app', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- The note id is cleared (not the whole row) when the note is deleted, so deleting a note is never blocked by the email
-- it came from. The composite key keeps the note and the email the same person's. Needs PostgreSQL 15 or newer.
ALTER TABLE gmail_items
  ADD CONSTRAINT gmail_items_note_fk
  FOREIGN KEY (user_id, note_id) REFERENCES notes (user_id, id) ON DELETE SET NULL (note_id);
