"use client";

import { useMemo } from "react";
import { activeSubjects, subjectById } from "@/lib/subjects";
import { useSubjects } from "@/stores/subjects-store";
import type { Subject } from "@/types/subjects";

/** The subject list: every subject, the ones still in use, and a lookup by id (null for none or a missing id). */
export function useSubjectList() {
  const all = useSubjects((s) => s.subjects);
  return useMemo(() => ({ all, active: activeSubjects(all), byId: (id: string | null | undefined): Subject | null => subjectById(all, id) }), [all]);
}
