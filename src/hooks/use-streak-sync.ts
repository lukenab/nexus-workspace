"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchStreak } from "@/lib/habits-api";
import { applyServerStreak, setStreakResyncHandler, startStreakSync } from "@/lib/streak-sync-run";
import { fetchMe } from "@/lib/tasks-api";
import { useHabits } from "@/stores/habits-store";
import { usePlan } from "@/stores/plan-store";

/**
 * Keeps the streak of this browser in step with the server (lib/streak-sync-run.ts). It starts after the tasks and the habits, because the
 * streak remembers the tasks and habits done today by id and those ids are re-pointed at the server's when they are first synced.
 */
export function useStreakSync() {
  const hydrated = usePersistedHydrated();
  const tasksReady = usePlan((s) => s.remote);
  const habitsReady = useHabits((s) => s.remote);
  const enabled = hydrated && databaseOn() && tasksReady && habitsReady;
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  const streak = useQuery({ queryKey: ["streak"], queryFn: fetchStreak, enabled: enabled && !!me.data, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (!enabled) return;
    startStreakSync();
    setStreakResyncHandler(() => void client.invalidateQueries({ queryKey: ["streak"] }));
    return () => setStreakResyncHandler(null);
  }, [enabled, client]);

  useEffect(() => {
    if (enabled && me.data && streak.data) void applyServerStreak({ userId: me.data.userId, owner: me.data.owner, state: streak.data.state, updatedAt: streak.data.updatedAt });
  }, [enabled, me.data, streak.data]);
}
