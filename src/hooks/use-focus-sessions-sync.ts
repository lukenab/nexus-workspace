"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchFocusSessions } from "@/lib/focus-sessions-api";
import { flushFocusSessions, pendingFocusSessionRequests, setFocusSessionsResyncHandler, startFocusSessionsSync } from "@/lib/focus-sessions-sync-run";
import { fetchMe } from "@/lib/tasks-api";
import { useFocusSessions } from "@/stores/focus-sessions-store";

/**
 * Keeps the stretches of focus of this browser and the server's together (lib/focus-sessions-sync-run.ts). They point to nothing that has to be there first, so
 * they start as soon as the person is known. Where the server cannot be reached nothing happens and the app carries on with its local copy.
 */
export function useFocusSessionsSync() {
  const hydrated = usePersistedHydrated();
  const enabled = hydrated && databaseOn();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  const sessions = useQuery({ queryKey: ["focus-sessions"], queryFn: fetchFocusSessions, enabled: enabled && !!me.data, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (!enabled) return;
    startFocusSessionsSync();
    setFocusSessionsResyncHandler(() => void client.invalidateQueries({ queryKey: ["focus-sessions"] }));
    return () => setFocusSessionsResyncHandler(null);
  }, [enabled, client]);

  useEffect(() => {
    if (!enabled || !me.data || !sessions.data || pendingFocusSessionRequests() > 0) return;
    useFocusSessions.getState().replaceFromServer(sessions.data, me.data.userId);
    void flushFocusSessions();
  }, [enabled, me.data, sessions.data]);
}
