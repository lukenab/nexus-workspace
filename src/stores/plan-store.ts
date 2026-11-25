import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { COURSE_NAME_MAX, COURSES, DEFAULT_QUOTE, NEW_TASK_DEFAULTS, PLAN_MESSAGES } from "@/config/plan";
import { buildSamplePlan } from "@/data/sample-plan";
import { toYmd } from "@/lib/plan-date";
import { cloneTask, reinsertTask, removeTaskAt, type RemovedTask } from "@/lib/plan-task";
import { STORAGE_KEYS } from "@/lib/storage";
import { useStreak } from "@/stores/streak-store";
import type { PlanFilter, PlanStatus, PlanTask, Quote } from "@/types/nexus";

type PlanState = {
  /** Persisted. */
  tasks: PlanTask[];
  quote: Quote;
  /** Courses added with "+ Môn mới…" (after the defaults). Their pill color follows the index here. */
  customCourses: string[];
  /** Sample data is created once, on the client (dates are relative to the visitor's today). */
  seeded: boolean;
  /** Session only. */
  filter: PlanFilter;
  query: string;
  /**
   * Row order frozen while a cell editor (menu, popover, textarea) is open, so rows do not jump
   * under the pointer after a change. null = rows follow the normal sort.
   */
  frozen: string[] | null;
};

export type AddCourseResult = { ok: true; name: string } | { ok: false; error: string };

type PlanActions = {
  seedIfNeeded: () => void;
  /** Creates a task and returns its id. */
  addTask: (title?: string) => string;
  updateTask: (id: string, patch: Partial<PlanTask>) => void;
  /** Deletes a task; returns what was removed so the caller can offer "Hoàn tác" (null if it did not exist). */
  removeTask: (id: string) => RemovedTask | null;
  /** Puts a deleted task back at its old position. */
  restoreTask: (removed: RemovedTask) => void;
  /** Adds a copy (open, subtasks unticked) and returns its id. */
  duplicateTask: (id: string) => string | null;
  /** Single entry point for status changes (table pill, tick box and detail dialog all call it). */
  setStatus: (id: string, status: PlanStatus) => void;
  toggleStar: (id: string) => void;
  /** Tick box: Xong ↔ Chưa bắt đầu. */
  toggleDone: (id: string) => void;
  /** Adds a course (trimmed, upper-case, max 12, unique ignoring case). */
  addCourse: (name: string) => AddCourseResult;
  freezeOrder: (ids: string[]) => void;
  /** Unfreezes shortly after, so moving from one editor straight into another keeps the rows still. */
  releaseOrder: () => void;
  addSub: (id: string, text: string) => void;
  updateSub: (id: string, index: number, text: string) => void;
  removeSub: (id: string, index: number) => void;
  toggleSub: (id: string, index: number) => void;
  linkNote: (id: string, noteId: string) => void;
  unlinkNote: (id: string, noteId: string) => void;
  setQuote: (quote: Quote) => void;
  setFilter: (filter: PlanFilter) => void;
  setQuery: (query: string) => void;
  clear: () => void;
};

/** "Cá nhân" is the label of the empty course, so it cannot be added as a name. */
const RESERVED_COURSES = ["CÁ NHÂN"];
const RELEASE_DELAY_MS = 250;
let releaseTimer: ReturnType<typeof setTimeout> | undefined;

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const usePlan = create<PlanState & PlanActions>()(
  persist(
    (set, get) => {
      const patch = (id: string, fn: (t: PlanTask) => Partial<PlanTask>) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...fn(t) } : t)) }));

      return {
        tasks: [],
        quote: DEFAULT_QUOTE,
        customCourses: [],
        seeded: false,
        filter: "all",
        query: "",
        frozen: null,

        seedIfNeeded: () => {
          if (!get().seeded) set({ tasks: buildSamplePlan(new Date()), seeded: true });
        },
        addTask: (title = "") => {
          const id = newId();
          const task: PlanTask = {
            id,
            title,
            ...NEW_TASK_DEFAULTS,
            date: toYmd(new Date()),
            note: "",
            star: false,
            subs: [],
            links: [],
          };
          set((s) => ({ tasks: [...s.tasks, task] }));
          return id;
        },
        updateTask: (id, p) => patch(id, () => p),
        removeTask: (id) => {
          const r = removeTaskAt(get().tasks, id);
          if (!r) return null;
          set({ tasks: r.tasks });
          return { task: r.task, index: r.index };
        },
        restoreTask: ({ task, index }) => set((s) => ({ tasks: reinsertTask(s.tasks, task, index) })),
        duplicateTask: (id) => {
          const original = get().tasks.find((t) => t.id === id);
          if (!original) return null;
          const copy = cloneTask(original, newId());
          set((s) => ({ tasks: [...s.tasks, copy] }));
          return copy.id;
        },
        setStatus: (id, status) => {
          const before = get().tasks.find((t) => t.id === id)?.status;
          if (before === undefined) return;
          patch(id, () => ({ status }));
          // The streak counts a day when a task becomes Xong; leaving Xong never takes a counted day back.
          if (status === "done" && before !== "done") useStreak.getState().recordTaskDone(id);
          else if (status !== "done" && before === "done") useStreak.getState().unrecordTask(id);
        },
        toggleStar: (id) => patch(id, (t) => ({ star: !t.star })),
        toggleDone: (id) => get().setStatus(id, get().tasks.find((t) => t.id === id)?.status === "done" ? "todo" : "done"),
        addCourse: (name) => {
          const clean = name.trim().replace(/\s+/g, " ").toUpperCase().slice(0, COURSE_NAME_MAX);
          if (!clean) return { ok: false, error: PLAN_MESSAGES.courseEmpty };
          const taken = [...COURSES, ...get().customCourses, ...RESERVED_COURSES].some((c) => c.toUpperCase() === clean);
          if (taken) return { ok: false, error: PLAN_MESSAGES.courseDuplicate };
          set((s) => ({ customCourses: [...s.customCourses, clean] }));
          return { ok: true, name: clean };
        },
        freezeOrder: (ids) => {
          clearTimeout(releaseTimer);
          set((s) => (s.frozen ? {} : { frozen: ids }));
        },
        releaseOrder: () => {
          clearTimeout(releaseTimer);
          releaseTimer = setTimeout(() => set({ frozen: null }), RELEASE_DELAY_MS);
        },
        addSub: (id, text) => patch(id, (t) => ({ subs: [...t.subs, { t: text, done: false }] })),
        updateSub: (id, index, text) =>
          patch(id, (t) => ({ subs: t.subs.map((s, i) => (i === index ? { ...s, t: text } : s)) })),
        removeSub: (id, index) => patch(id, (t) => ({ subs: t.subs.filter((_, i) => i !== index) })),
        toggleSub: (id, index) =>
          patch(id, (t) => ({ subs: t.subs.map((s, i) => (i === index ? { ...s, done: !s.done } : s)) })),
        linkNote: (id, noteId) =>
          patch(id, (t) => ({ links: t.links.includes(noteId) ? t.links : [...t.links, noteId] })),
        unlinkNote: (id, noteId) => patch(id, (t) => ({ links: t.links.filter((l) => l !== noteId) })),
        setQuote: (quote) => set({ quote }),
        setFilter: (filter) => set({ filter }),
        setQuery: (query) => set({ query }),
        clear: () => set({ tasks: [] }),
      };
    },
    {
      name: STORAGE_KEYS.plan,
      version: 4,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      // v1 had no customCourses; v1/v2 quotes had a separate author, now part of the text; v3 tasks had no star.
      migrate: (persisted, version) => {
        let state = { ...(persisted as Record<string, unknown>) };
        if (version < 2) state = { ...state, customCourses: [] };
        if (version < 3) {
          const old = (state.quote ?? {}) as { text?: string; by?: string };
          const text = old.text ?? DEFAULT_QUOTE.text;
          state = { ...state, quote: { text: old.by ? `${text} — ${old.by}` : text } };
        }
        if (version < 4 && Array.isArray(state.tasks)) {
          state = { ...state, tasks: (state.tasks as PlanTask[]).map((t) => ({ ...t, star: t.star ?? false })) };
        }
        return state;
      },
      partialize: (s) => ({ tasks: s.tasks, quote: s.quote, customCourses: s.customCourses, seeded: s.seeded }),
      onRehydrateStorage: () => (state) => state?.seedIfNeeded(),
    },
  ),
);
