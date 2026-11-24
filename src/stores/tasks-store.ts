import { create } from "zustand";
import { SAMPLE_TASKS } from "@/data/sample";
import type { Task } from "@/types/nexus";

type TasksState = {
  tasks: Task[];
  /** Counter for "Việc mới số n". */
  added: number;
  toggleDone: (id: string) => void;
  toggleStar: (id: string) => void;
  addSample: () => void;
  clear: () => void;
};

const patch = (tasks: Task[], id: string, fn: (t: Task) => Partial<Task>) =>
  tasks.map((t) => (t.id === id ? { ...t, ...fn(t) } : t));

/** In-memory only for now: reloading restores the sample data. */
export const useTasks = create<TasksState>()((set) => ({
  tasks: SAMPLE_TASKS,
  added: 0,
  toggleDone: (id) => set((s) => ({ tasks: patch(s.tasks, id, (t) => ({ done: !t.done })) })),
  toggleStar: (id) => set((s) => ({ tasks: patch(s.tasks, id, (t) => ({ star: !t.star })) })),
  addSample: () =>
    set((s) => {
      const n = s.added + 1;
      const task: Task = { id: `n${n}`, g: "today", when: "20:30", title: `Việc mới số ${n}`, tag: "Dự án", done: false, star: false };
      return { added: n, tasks: [...s.tasks, task] };
    }),
  clear: () => set({ tasks: [] }),
}));

/** Today's tasks sorted by time (used by the timeline and the header count). */
export const selectToday = (tasks: Task[]) =>
  tasks.filter((t) => t.g === "today").sort((a, b) => (a.when < b.when ? -1 : a.when > b.when ? 1 : 0));

export const selectTodayLeft = (s: TasksState) => s.tasks.filter((t) => t.g === "today" && !t.done).length;
