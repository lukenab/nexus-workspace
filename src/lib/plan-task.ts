import type { PlanTask, SubTask } from "@/types/nexus";

/** Pure helpers for task details: subtask progress, duplicating, and deleting with undo. */

export type SubProgress = { done: number; total: number; /** 0–100, rounded */ pct: number };

export function subProgress(subs: SubTask[]): SubProgress {
  const total = subs.length;
  const done = subs.filter((s) => s.done).length;
  return { done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
}

/** Appended to the title of a duplicated task. */
export const COPY_SUFFIX = " (bản sao)";

/**
 * A copy of a task with a new id: not done yet, subtasks unticked, same course/priority/date/notes/links.
 * (Copying a finished task as "done" would also be a streak-worthy completion, so it starts open.)
 */
export function cloneTask(task: PlanTask, id: string): PlanTask {
  return {
    ...task,
    id,
    title: task.title ? `${task.title}${COPY_SUFFIX}` : "",
    status: "todo",
    doneAt: null,
    archivedAt: null,
    deletedAt: null,
    subs: task.subs.map((s) => ({ t: s.t, done: false })),
    links: [...task.links],
  };
}

export type RemovedTask = { task: PlanTask; index: number };

/** Removes a task and remembers where it was, so it can be put back. */
export function removeTaskAt(tasks: PlanTask[], id: string): (RemovedTask & { tasks: PlanTask[] }) | null {
  const index = tasks.findIndex((t) => t.id === id);
  if (index < 0) return null;
  return { task: tasks[index], index, tasks: tasks.filter((t) => t.id !== id) };
}

/** Puts a removed task back at its old position (clamped); does nothing if it is already there. */
export function reinsertTask(tasks: PlanTask[], task: PlanTask, index: number): PlanTask[] {
  if (tasks.some((t) => t.id === task.id)) return tasks;
  const at = Math.max(0, Math.min(index, tasks.length));
  return [...tasks.slice(0, at), task, ...tasks.slice(at)];
}
