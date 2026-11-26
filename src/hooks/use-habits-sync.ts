"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchAllHabits } from "@/lib/habits-api";
import { applyServerHabits, setHabitsResyncHandler, startHabitSync } from "@/lib/habits-sync-run";
import { fetchMe } from "@/lib/tasks-api";

/**
 * Keeps the habits of this browser in step with the server (lib/habits-sync-run.ts). Habits do not point to anything else, so they start
 * as soon as the person is known. Where the server cannot be reached nothing happens and the app carries on with its local copy.
 */
export function useHabitsSync() {
  const hydrated = usePersistedHydrated();
  const enabled = hydrated && databaseOn();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  const habits = useQuery({ queryKey: ["habits"], queryFn: fetchAllHabits, enabled: enabled && !!me.data, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (!enabled) return;
    startHabitSync();
    setHabitsResyncHandler(() => void client.invalidateQueries({ queryKey: ["habits"] }));
    return () => setHabitsResyncHandler(null);
  }, [enabled, client]);

  useEffect(() => {
    if (enabled && me.data && habits.data) void applyServerHabits({ userId: me.data.userId, owner: me.data.owner, habits: habits.data });
  }, [enabled, me.data, habits.data]);
}
