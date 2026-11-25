import { addDaysYmd, toYmd } from "@/lib/plan-date";
import type { PlanTask, TaskGroup } from "@/types/nexus";

/** How many days ahead "Sắp tới" looks. */
export const SOON_DAYS = 7;

/** Tasks without a time sort after the timed ones of the same day. */
const timeKey = (t: PlanTask) => t.time || "99:99";
const byDeadline = (a: PlanTask, b: PlanTask) => {
  const ka = a.date + timeKey(a);
  const kb = b.date + timeKey(b);
  return ka < kb ? -1 : ka > kb ? 1 : 0;
};

/**
 * Hôm nay is a view of the plan (same tasks, same store):
 * - over: not done, dated before today
 * - today: dated today (done ones stay, struck out)
 * - soon: dated in the next SOON_DAYS days (done ones stay, struck out)
 * Days are calendar days of the visitor, like the dates in the plan table. Tasks with no date are not shown.
 */
export function groupTodayTasks(tasks: PlanTask[], now: Date): Record<TaskGroup, PlanTask[]> {
  const today = toYmd(now);
  const last = addDaysYmd(today, SOON_DAYS);
  return {
    over: tasks.filter((t) => t.status !== "done" && t.date !== "" && t.date < today).sort(byDeadline),
    today: tasks.filter((t) => t.date === today).sort(byDeadline),
    soon: tasks.filter((t) => t.date > today && t.date <= last).sort(byDeadline),
  };
}

/** Open tasks that are due today or already overdue (the number next to the page title). */
export function todayLeft(tasks: PlanTask[], now: Date): number {
  const today = toYmd(now);
  return tasks.filter((t) => t.status !== "done" && t.date !== "" && t.date <= today).length;
}
