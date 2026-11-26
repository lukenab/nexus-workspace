"use client";

import { live } from "@/lib/archive";
import { useMemo } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { comparePlanTasks, isLate } from "@/lib/plan-date";
import { usePlan } from "@/stores/plan-store";
import type { PlanFilter, PlanTask } from "@/types/nexus";

const FILTER_FNS: Record<PlanFilter, (t: PlanTask, now: Date) => boolean> = {
  all: () => true,
  open: (t) => t.status !== "done",
  late: (t, now) => isLate(t, now),
};

/** Filtered + searched + sorted tasks, filter counts, and the current minute (null before hydration). */
export function usePlanView() {
  const allTasks = usePlan((s) => s.tasks);
  const tasks = useMemo(() => live(allTasks), [allTasks]);
  const filter = usePlan((s) => s.filter);
  const query = usePlan((s) => s.query);
  const frozen = usePlan((s) => s.frozen);
  const minute = useNowMinute();
  // Rows wait for persisted tasks too, so sample/stale data never flashes.
  const now = usePersistedHydrated() ? minute : null;

  return useMemo(() => {
    if (!now) return { now, visible: [] as PlanTask[], counts: { all: 0, open: 0, late: 0 } };
    const q = query.trim().toLowerCase();
    // While a cell editor is open the rows keep their order (and stay listed) with fresh data,
    // so an edit never moves the row from under the pointer; the sort catches up after it closes.
    const visible = frozen
      ? frozen.map((id) => tasks.find((t) => t.id === id)).filter((t): t is PlanTask => t !== undefined)
      : tasks
          .filter((t) => FILTER_FNS[filter](t, now) && (!q || `${t.title} ${t.note}`.toLowerCase().includes(q)))
          .sort((a, b) => comparePlanTasks(a, b));
    const counts = {
      all: tasks.length,
      open: tasks.filter((t) => FILTER_FNS.open(t, now)).length,
      late: tasks.filter((t) => FILTER_FNS.late(t, now)).length,
    };
    return { now, visible, counts };
  }, [tasks, filter, query, frozen, now]);
}
