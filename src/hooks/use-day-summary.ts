"use client";

import { useMemo } from "react";
import { DAY_FOCUS_GOAL_MIN } from "@/config/day-summary";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useDayLimits } from "@/hooks/use-day-limits";
import { useHabitsToday } from "@/hooks/use-habits-view";
import { useNowMinute } from "@/hooks/use-now";
import { live } from "@/lib/archive";
import { habitDayKey } from "@/lib/habits";
import { dueToday, learnDay } from "@/lib/learn";
import { buildDaySummary, type DaySummary } from "@/lib/day-summary";
import { useFocusLog } from "@/stores/focus-store";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";
import { usePomodoro } from "@/stores/pomodoro-store";
import { useStreak } from "@/stores/streak-store";

/**
 * What the sum-up of the day uses, read from the stores the app already has (tasks, the streak's list of what was finished today, habits, the review
 * numbers of Học tập, the minutes of the Pomodoro timer). null until the saved data is restored and the visitor's clock is known.
 */
export function useDaySummary(): DaySummary | null {
  const allTasks = usePlan((s) => s.tasks);
  const doneTodayIds = useStreak((s) => s.todayTaskIds);
  const streak = useStreak((s) => s.count);
  const habits = useHabitsToday();
  const decks = useLearn((s) => s.decks);
  const log = useLearn((s) => s.log);
  const limits = useDayLimits();
  const minutes = useFocusLog((s) => s.minutes);
  const timerUsed = usePomodoro((s) => s.started);
  const minute = useNowMinute();
  const hydrated = usePersistedHydrated();

  return useMemo(() => {
    if (!hydrated || !minute || !habits) return null;
    const today = learnDay(minute);
    const tally = Object.values(log[String(today)] ?? {});
    const n = tally.reduce((sum, t) => sum + t.n, 0);
    const right = tally.reduce((sum, t) => sum + t.right, 0);
    const dueLeft = dueToday(live(decks), log, today, limits);
    const focusMinutes = minutes[habitDayKey(minute)] ?? 0;
    return buildDaySummary({
      now: minute,
      tasks: live(allTasks),
      doneTodayIds,
      habits,
      review: { n, right, dueLeft },
      focusMinutes,
      focusUsed: timerUsed || focusMinutes > 0,
      focusGoal: DAY_FOCUS_GOAL_MIN,
      streak,
    });
  }, [hydrated, minute, habits, allTasks, doneTodayIds, streak, decks, log, limits, minutes, timerUsed]);
}
