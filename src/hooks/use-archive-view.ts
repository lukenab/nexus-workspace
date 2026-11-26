"use client";

import { useMemo } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { buildArchive, type ArchiveSource, type ArchiveTab } from "@/lib/archive";
import { learnDay } from "@/lib/learn";
import { useHabits } from "@/stores/habits-store";
import { useLearn } from "@/stores/learn-store";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import { useSubjects } from "@/stores/subjects-store";

/**
 * What the Lưu trữ page reads: the archived items of the four kinds. `today` is null until the saved data is restored and
 * the visitor's clock is known, so nothing flashes before the real data arrives.
 */
export function useArchiveView(tab: ArchiveTab, q: string) {
  const tasks = usePlan((s) => s.tasks);
  const notes = useNotes((s) => s.notes);
  const categories = useNotes((s) => s.categories);
  const habits = useHabits((s) => s.habits);
  const decks = useLearn((s) => s.decks);
  const subjects = useSubjects((s) => s.subjects);
  const minute = useNowMinute();
  const hydrated = usePersistedHydrated();
  const today = hydrated && minute ? learnDay(new Date(minute)) : null;
  const built = useMemo(() => {
    const source: ArchiveSource = { tasks, notes, habits, decks, categories, subjects };
    return buildArchive(source, { tab, q });
  }, [tasks, notes, habits, decks, categories, subjects, tab, q]);
  return { today, ...built };
}

/** How many items are put away (the top bar shows it); null until the data is ready. */
export function useArchivedCount(): number | null {
  const { today, counts } = useArchiveView("all", "");
  return today === null ? null : counts.all;
}
