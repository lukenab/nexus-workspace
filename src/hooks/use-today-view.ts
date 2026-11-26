"use client";

import { live } from "@/lib/archive";
import { useMemo } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { groupTodayTasks, todayLeft } from "@/lib/today";
import { usePlan } from "@/stores/plan-store";

/**
 * Hôm nay, read from the plan store: tasks grouped as overdue / today / soon, plus the number of open
 * tasks due today or overdue. `now` is null until the saved plan is restored and the visitor's clock
 * is known, so nothing flashes before the real data arrives.
 */
export function useTodayView() {
  const allTasks = usePlan((s) => s.tasks);
  const tasks = useMemo(() => live(allTasks), [allTasks]);
  const minute = useNowMinute();
  const now = usePersistedHydrated() ? minute : null;
  return useMemo(
    () => ({ now, groups: now ? groupTodayTasks(tasks, now) : null, left: now ? todayLeft(tasks, now) : 0 }),
    [tasks, now],
  );
}
