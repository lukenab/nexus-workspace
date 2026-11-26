"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchAllTasks, fetchMe } from "@/lib/tasks-api";
import { applyServerTasks, setResyncHandler, startTaskSync } from "@/lib/tasks-sync-run";
import { useNotes } from "@/stores/notes-store";
import { useSubjects } from "@/stores/subjects-store";

/**
 * Keeps the tasks of this browser in step with the server (lib/tasks-sync-run.ts). It waits for the subjects and the notes to be synced
 * first, because a task points to a subject and to its notes by their server ids. Where the server cannot be reached nothing happens and the app carries on with its
 * local copy.
 */
export function useTasksSync() {
  const hydrated = usePersistedHydrated();
  const subjectsReady = useSubjects((s) => s.remote);
  const notesReady = useNotes((s) => s.remote);
  const enabled = hydrated && databaseOn() && subjectsReady && notesReady;
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  const tasks = useQuery({ queryKey: ["tasks"], queryFn: fetchAllTasks, enabled: enabled && !!me.data, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (!enabled) return;
    startTaskSync();
    setResyncHandler(() => void client.invalidateQueries({ queryKey: ["tasks"] }));
    return () => setResyncHandler(null);
  }, [enabled, client]);

  useEffect(() => {
    if (enabled && me.data && tasks.data) void applyServerTasks({ userId: me.data.userId, owner: me.data.owner, tasks: tasks.data });
  }, [enabled, me.data, tasks.data]);
}
