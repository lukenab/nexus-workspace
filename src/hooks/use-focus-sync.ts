"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchFocus } from "@/lib/focus-api";
import { applyServerFocus, setFocusResyncHandler, startFocusSync } from "@/lib/focus-sync-run";
import { fetchMe } from "@/lib/tasks-api";

/**
 * Keeps the minutes of focus of this browser in step with the server (lib/focus-sync-run.ts). They point to nothing, so they start as
 * soon as the person is known. Where the server cannot be reached nothing happens and the app carries on with its local copy.
 */
export function useFocusSync() {
  const hydrated = usePersistedHydrated();
  const enabled = hydrated && databaseOn();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  const focus = useQuery({ queryKey: ["focus"], queryFn: fetchFocus, enabled: enabled && !!me.data, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (!enabled) return;
    startFocusSync();
    setFocusResyncHandler(() => void client.invalidateQueries({ queryKey: ["focus"] }));
    return () => setFocusResyncHandler(null);
  }, [enabled, client]);

  useEffect(() => {
    if (enabled && me.data && focus.data) void applyServerFocus({ userId: me.data.userId, entries: focus.data });
  }, [enabled, me.data, focus.data]);
}
