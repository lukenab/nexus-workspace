import type { FocusSession, PlanTask } from "@/types/nexus";

/** What "Nhìn lại → Tập trung" says about where the time went in a period. Pure: the sessions, the tasks and the subjects come in. */

export type TimeSubject = { id: string; name: string; color: string };

export type TaskTimeRow = {
  /** The task's id, or "-" for the stretches that had no task. */
  key: string;
  taskId: string | null;
  /** The task's title now, or as it was when the time was counted if the task is gone. */
  title: string;
  seconds: number;
  sessions: number;
  /** Minutes the person expected the task to take; null = not said, or the task is gone. */
  estimateMin: number | null;
  /** The task is Xong (so its time and its estimate can be compared). */
  done: boolean;
  /** Everything counted for the task, in any period the browser holds: what is compared with the estimate. */
  totalSeconds: number;
};

export type SubjectTimeRow = { subjectId: string | null; name: string; color: string | null; seconds: number };

export type EstimateSummary = {
  /** Tasks finished in the period that have an estimate and some time counted. */
  tasks: number;
  spentSeconds: number;
  estimatedSeconds: number;
  /** spent / estimated, null when nothing to compare. Over 1: the tasks took longer than expected. */
  ratio: number | null;
};

export type TimeReport = {
  totalSeconds: number;
  sessions: number;
  /** Seconds counted with a task, of the total. */
  withTaskSeconds: number;
  byTask: TaskTimeRow[];
  bySubject: SubjectTimeRow[];
  /** Seconds that began in each hour of the day (0-23, the person's own time). */
  byHour: number[];
  /** The two hours in a row with the most time, as the first of them, or null when there is nothing. */
  bestHour: number | null;
  estimates: EstimateSummary;
};

export const NO_TASK_KEY = "-";
export const NO_TASK_TITLE = "Không gắn việc nào";
export const NO_SUBJECT_NAME = "Cá nhân";

/** A task is Xong with its `doneAt` day in the period. */
const doneIn = (t: PlanTask | undefined, from: string, to: string, dayOf: (iso: string) => string): boolean => !!t && t.status === "done" && !!t.doneAt && dayOf(t.doneAt) >= from && dayOf(t.doneAt) <= to;

export function buildTimeReport(
  sessions: FocusSession[],
  period: { from: string; to: string },
  tasks: PlanTask[],
  subjects: TimeSubject[],
  opts: { hourOf?: (iso: string) => number; dayOf?: (iso: string) => string } = {},
): TimeReport {
  const hourOf = opts.hourOf ?? ((iso: string) => new Date(iso).getHours());
  const dayOf = opts.dayOf ?? ((iso: string) => iso.slice(0, 10));
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const inPeriod = sessions.filter((s) => s.day >= period.from && s.day <= period.to);
  const everything = new Map<string, number>();
  for (const s of sessions) if (s.taskId) everything.set(s.taskId, (everything.get(s.taskId) ?? 0) + s.seconds);

  const rows = new Map<string, TaskTimeRow>();
  const bySubject = new Map<string | null, number>();
  const byHour = Array.from({ length: 24 }, () => 0);
  let total = 0;
  let withTask = 0;
  for (const s of inPeriod) {
    total += s.seconds;
    if (s.taskId) withTask += s.seconds;
    byHour[hourOf(s.startedAt)] += s.seconds;
    const task = s.taskId ? taskById.get(s.taskId) : undefined;
    const key = s.taskId ?? NO_TASK_KEY;
    const row = rows.get(key) ?? {
      key,
      taskId: s.taskId,
      title: s.taskId ? (task?.title.trim() || s.title || "Việc chưa đặt tên") : NO_TASK_TITLE,
      seconds: 0,
      sessions: 0,
      estimateMin: task?.estimate ?? null,
      done: task?.status === "done",
      totalSeconds: s.taskId ? (everything.get(s.taskId) ?? 0) : 0,
    };
    row.seconds += s.seconds;
    row.sessions += 1;
    rows.set(key, row);
    // the subject the task has now; a task that is gone keeps the one it had
    const subjectId = task ? task.subjectId : s.subjectId;
    bySubject.set(subjectId, (bySubject.get(subjectId) ?? 0) + s.seconds);
  }

  const byTask = [...rows.values()].sort((a, b) => b.seconds - a.seconds);
  const subjectRows: SubjectTimeRow[] = [...bySubject.entries()]
    .map(([id, seconds]) => {
      const sub = id ? subjects.find((x) => x.id === id) : undefined;
      return { subjectId: id, name: sub?.name ?? NO_SUBJECT_NAME, color: sub?.color ?? null, seconds };
    })
    .sort((a, b) => b.seconds - a.seconds);

  // the pair of hours in a row with the most time (0-1 ... 22-23)
  let bestHour: number | null = null;
  let best = 0;
  for (let h = 0; h < 23; h++) {
    const v = byHour[h] + byHour[h + 1];
    if (v > best) {
      best = v;
      bestHour = h;
    }
  }

  const compared = byTask.filter((r) => r.taskId && r.estimateMin && doneIn(taskById.get(r.taskId), period.from, period.to, dayOf) && r.totalSeconds > 0);
  const spent = compared.reduce((n, r) => n + r.totalSeconds, 0);
  const estimated = compared.reduce((n, r) => n + (r.estimateMin ?? 0) * 60, 0);

  return {
    totalSeconds: total,
    sessions: inPeriod.length,
    withTaskSeconds: withTask,
    byTask,
    bySubject: subjectRows,
    byHour,
    bestHour,
    estimates: { tasks: compared.length, spentSeconds: spent, estimatedSeconds: estimated, ratio: estimated > 0 ? spent / estimated : null },
  };
}
