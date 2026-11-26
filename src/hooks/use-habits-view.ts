"use client";

import { useMemo } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { live } from "@/lib/archive";
import { applies, habitDayKey, isDone } from "@/lib/habits";
import { useHabits } from "@/stores/habits-store";

/**
 * Habits plus "today" in the habit day (Asia/Saigon, starting at 04:00). `todayKey` is null until the saved
 * habits are restored and the visitor's clock is known, so nothing flashes before the real data arrives.
 */
export function useHabitsView() {
  const allHabits = useHabits((s) => s.habits);
  const habits = useMemo(() => live(allHabits), [allHabits]);
  const minute = useNowMinute();
  const hydrated = usePersistedHydrated();
  const todayKey = hydrated && minute ? habitDayKey(minute) : null;
  return { habits, todayKey };
}

/** Habits scheduled today and how many of them are finished; null until the data is ready. */
export function useHabitsToday(): { done: number; total: number } | null {
  const { habits, todayKey } = useHabitsView();
  return useMemo(() => {
    if (!todayKey) return null;
    const today = habits.filter((h) => applies(h, todayKey));
    return { done: today.filter((h) => isDone(h, todayKey)).length, total: today.length };
  }, [habits, todayKey]);
}
