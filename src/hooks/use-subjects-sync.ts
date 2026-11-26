"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { fetchSubjects } from "@/lib/subjects-api";
import { databaseOn } from "@/lib/db-flag";
import { applyServerSubjects } from "@/lib/subjects-sync-run";

/**
 * Keeps the subjects of this browser in step with the server: fetches them once the saved data is restored and again when the
 * window regains focus, and hands what comes back to applyServerSubjects. Where the server cannot be reached or the person has no
 * account there yet, nothing happens and the app carries on with its local copy.
 */
export function useSubjectsSync() {
  const hydrated = usePersistedHydrated();
  const enabled = hydrated && databaseOn();
  const query = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects, enabled, refetchOnWindowFocus: true, retry: 1 });
  useEffect(() => {
    if (enabled && query.data) void applyServerSubjects(query.data);
  }, [enabled, query.data]);
}
