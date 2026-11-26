"use client";

import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { migrateLegacySubjects, type LegacyData } from "@/lib/subject-migration";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";
import { useSubjects } from "@/stores/subjects-store";

const makeId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Once, after the saved data is restored: turns the subject names that older versions saved in tasks, decks, documents and the
 * review history into real subjects (lib/subject-migration.ts). A new person has nothing to turn, so their list stays empty.
 */
export function useSubjectMigration() {
  const hydrated = usePersistedHydrated();
  useEffect(() => {
    if (!hydrated || useSubjects.getState().migrated) return;
    const plan = usePlan.getState() as unknown as { tasks: LegacyData["tasks"]; customCourses?: string[] };
    const learn = useLearn.getState() as unknown as Pick<LegacyData, "decks" | "docs" | "log">;
    const done = migrateLegacySubjects(
      { subjects: useSubjects.getState().subjects, tasks: plan.tasks, customCourses: plan.customCourses ?? [], decks: learn.decks, docs: learn.docs, log: learn.log },
      makeId,
      new Date().toISOString(),
    );
    usePlan.setState({ tasks: done.tasks, customCourses: undefined } as never);
    useLearn.setState({ decks: done.decks, docs: done.docs, log: done.log });
    useSubjects.getState().markMigrated(done.subjects);
  }, [hydrated]);
}
