ALTER TABLE "task_files" ALTER COLUMN "task_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "task_files" ADD COLUMN "note_id" uuid;--> statement-breakpoint
ALTER TABLE "task_files" ADD CONSTRAINT "task_files_note_fk" FOREIGN KEY ("user_id","note_id") REFERENCES "public"."notes"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "task_files_user_note_idx" ON "task_files" USING btree ("user_id","note_id");--> statement-breakpoint
ALTER TABLE "task_files" ADD CONSTRAINT "task_files_owner_check" CHECK (("task_files"."task_id" is null) <> ("task_files"."note_id" is null));
--> statement-breakpoint
-- The purge helper (drizzle/0026) also returns the files of notes that nexus_purge_deleted() is about to wipe.
CREATE OR REPLACE FUNCTION nexus_purged_file_keys(p_older_than interval DEFAULT interval '24 hours')
RETURNS TABLE (file_key text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  u uuid;
BEGIN
  IF p_older_than < interval '1 hour' THEN
    RAISE EXCEPTION 'p_older_than must be at least one hour';
  END IF;
  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);
    RETURN QUERY
      SELECT f.storage_key
      FROM task_files f
      JOIN plan_tasks t ON t.user_id = f.user_id AND t.id = f.task_id
      WHERE f.user_id = u AND t.deleted_at IS NOT NULL AND t.deleted_at < now() - p_older_than;
    RETURN QUERY
      SELECT f.storage_key
      FROM task_files f
      JOIN notes n ON n.user_id = f.user_id AND n.id = f.note_id
      WHERE f.user_id = u AND n.deleted_at IS NOT NULL AND n.deleted_at < now() - p_older_than;
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
END
$$;
