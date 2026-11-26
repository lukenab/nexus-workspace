"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchAllNotes, fetchCategories } from "@/lib/notes-api";
import { applyServerNotes, setNotesResyncHandler, startNoteSync } from "@/lib/notes-sync-run";
import { fetchMe } from "@/lib/tasks-api";
import { useSubjects } from "@/stores/subjects-store";

/**
 * Keeps the notes and categories of this browser in step with the server (lib/notes-sync-run.ts). It starts after the subjects (so the
 * order of the first sync is always subjects, notes, tasks: a task links to a note by its server id). Where the server cannot be reached
 * nothing happens and the app carries on with its local copy.
 */
export function useNotesSync() {
  const hydrated = usePersistedHydrated();
  const subjectsReady = useSubjects((s) => s.remote);
  const enabled = hydrated && databaseOn() && subjectsReady;
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  const notes = useQuery({ queryKey: ["notes"], queryFn: fetchAllNotes, enabled: enabled && !!me.data, refetchOnWindowFocus: true, retry: 1 });
  const categories = useQuery({ queryKey: ["note-categories"], queryFn: fetchCategories, enabled: enabled && !!me.data, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (!enabled) return;
    startNoteSync();
    setNotesResyncHandler(() => {
      void client.invalidateQueries({ queryKey: ["notes"] });
      void client.invalidateQueries({ queryKey: ["note-categories"] });
    });
    return () => setNotesResyncHandler(null);
  }, [enabled, client]);

  useEffect(() => {
    if (enabled && me.data && notes.data && categories.data) void applyServerNotes({ userId: me.data.userId, owner: me.data.owner, notes: notes.data, categories: categories.data });
  }, [enabled, me.data, notes.data, categories.data]);
}
