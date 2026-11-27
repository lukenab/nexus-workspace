"use client";

import { useMemo } from "react";
import { DAY_FOCUS_GOAL_MIN } from "@/config/day-summary";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { live } from "@/lib/archive";
import { habitDayKey } from "@/lib/habits";
import type { ReviewInput, SubjectInfo } from "@/lib/review";
import { useFocusLog } from "@/stores/focus-store";
import { useHabits } from "@/stores/habits-store";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";
import { useSubjects } from "@/stores/subjects-store";

/** What "Nhìn lại" and the bell read: tasks, habits, review numbers and focus minutes, with today's habit day. null until the saved data is restored and the clock is known. */
export function useReviewData(): { input: ReviewInput; subjects: SubjectInfo[] } | null {
  const tasks = usePlan((s) => s.tasks);
  const habits = useHabits((s) => s.habits);
  const log = useLearn((s) => s.log);
  const focus = useFocusLog((s) => s.minutes);
  const subjects = useSubjects((s) => s.subjects);
  const minute = useNowMinute();
  const hydrated = usePersistedHydrated();

  return useMemo(() => {
    if (!hydrated || !minute) return null;
    return {
      input: {
        // a task put away is still work that was done; only a deleted one is gone
        tasks: tasks.filter((t) => !t.deletedAt),
        habits: live(habits),
        log,
        focus,
        today: habitDayKey(minute),
        focusGoal: DAY_FOCUS_GOAL_MIN,
      },
      subjects: subjects.map((s) => ({ id: s.id, name: s.name, color: s.color })),
    };
  }, [hydrated, minute, tasks, habits, log, focus, subjects]);
}
