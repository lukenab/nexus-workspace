"use client";

import { useMemo } from "react";
import { COURSES } from "@/config/plan";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { learnDay, subjectList } from "@/lib/learn";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";

/**
 * What the Học tập page works with. `today` is null until the saved data is restored and the visitor's clock is
 * known, so nothing flashes before the real data arrives. `subjects` come from the plan's courses (the default
 * ones and those the user added) plus any other subject that already has a deck or a document.
 */
export function useLearnView() {
  const decks = useLearn((s) => s.decks);
  const docs = useLearn((s) => s.docs);
  const log = useLearn((s) => s.log);
  const customCourses = usePlan((s) => s.customCourses);
  const minute = useNowMinute();
  const hydrated = usePersistedHydrated();
  const today = hydrated && minute ? learnDay(new Date(minute)) : null;
  const subjects = useMemo(() => subjectList([...COURSES, ...customCourses], decks, docs), [customCourses, decks, docs]);
  return { today, decks, docs, log, subjects };
}
