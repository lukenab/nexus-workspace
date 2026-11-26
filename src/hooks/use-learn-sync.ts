"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchAllDecks, fetchDocuments, fetchTally } from "@/lib/learn-api";
import { applyServerLearn, setLearnResyncHandler, startLearnSync } from "@/lib/learn-sync-run";
import { fetchMe } from "@/lib/tasks-api";
import { useSubjects } from "@/stores/subjects-store";

/**
 * Keeps the decks, documents and review numbers of this browser in step with the server (lib/learn-sync-run.ts). It waits for the
 * subjects to be synced first, because a deck and a document point to a subject by its server id. Where the server cannot be reached
 * nothing happens and the app carries on with its local copy.
 */
export function useLearnSync() {
  const hydrated = usePersistedHydrated();
  const subjectsReady = useSubjects((s) => s.remote);
  const enabled = hydrated && databaseOn() && subjectsReady;
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  const on = enabled && !!me.data;
  const decks = useQuery({ queryKey: ["decks"], queryFn: fetchAllDecks, enabled: on, refetchOnWindowFocus: true, retry: 1 });
  const docs = useQuery({ queryKey: ["documents"], queryFn: fetchDocuments, enabled: on, refetchOnWindowFocus: true, retry: 1 });
  const tally = useQuery({ queryKey: ["learn-log"], queryFn: fetchTally, enabled: on, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (!enabled) return;
    startLearnSync();
    setLearnResyncHandler(() => {
      for (const key of ["decks", "documents", "learn-log"]) void client.invalidateQueries({ queryKey: [key] });
    });
    return () => setLearnResyncHandler(null);
  }, [enabled, client]);

  useEffect(() => {
    if (enabled && me.data && decks.data && docs.data && tally.data) {
      void applyServerLearn({ userId: me.data.userId, owner: me.data.owner, decks: decks.data, docs: docs.data, entries: tally.data });
    }
  }, [enabled, me.data, decks.data, docs.data, tally.data]);
}
