import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DEFAULT_QUOTE, NEW_TASK_DEFAULTS } from "@/config/plan";
import { buildSamplePlan } from "@/data/sample-plan";
import { databaseOn } from "@/lib/db-flag";
import { toYmd } from "@/lib/plan-date";
import { withCondition, withoutField, type FilterField, type PlanCondition } from "@/lib/plan-filter";
import type { Lifecycle } from "@/lib/archive";
import { cloneTask, reinsertTask, removeTaskAt, type RemovedTask } from "@/lib/plan-task";
import { STORAGE_KEYS } from "@/lib/storage";
import { useStreak } from "@/stores/streak-store";
import type { PlanFilter, PlanPriority, PlanStatus, PlanTask, Quote } from "@/types/nexus";

type PlanState = {
  /** Persisted. */
  tasks: PlanTask[];
  quote: Quote;
  /** Sample data is created once, on the client (dates are relative to the visitor's today). */
  seeded: boolean;
  /** Persisted: who the tasks above were last synced with (users.id), so another person on this browser never inherits them. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with this list; changes are sent to it (lib/tasks-sync-run.ts). */
  remote: boolean;
  /** Session only. */
  filter: PlanFilter;
  query: string;
  /** Session only: what the "Lọc" button holds (lib/plan-filter.ts). */
  conditions: PlanCondition[];
  /**
   * Row order frozen while a cell editor (menu, popover, textarea) is open, so rows do not jump
   * under the pointer after a change. null = rows follow the normal sort.
   */
  frozen: string[] | null;
};

type PlanActions = {
  seedIfNeeded: () => void;
  /** The server's list becomes this browser's list, and from now on changes are sent to the server too. */
  replaceFromServer: (tasks: PlanTask[], userId: string) => void;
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
  setStatus: (id: string, status: PlanStatus, statusKey?: string | null) => void;
  /** Sets the priority: `prioKey` is the id of one the person made (then `prio` stays "mid"), or none for the built-in one. */
  setPrio: (id: string, prio: PlanPriority, prioKey?: string | null) => void;
  toggleStar: (id: string) => void;
  /** Tick box: Xong ↔ Chưa bắt đầu. */
  toggleDone: (id: string) => void;
  /** Sets or clears archivedAt / deletedAt of one item (lib/archive.ts, stores/archive-actions.ts); nothing else about it changes. */
  setLifecycle: (id: string, patch: Pick<Lifecycle, "archivedAt" | "deletedAt">) => void;
  /** Wipes for good the items deleted before `cutoffMs`; returns their ids. */
  purgeDeleted: (cutoffMs: number) => string[];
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
  /** Sets the condition of its field (one for each field); one that says nothing takes the field out. */
  setCondition: (condition: PlanCondition) => void;
  removeCondition: (field: FilterField) => void;
  clearConditions: () => void;
  clear: () => void;
};

const RELEASE_DELAY_MS = 250;
let releaseTimer: ReturnType<typeof setTimeout> | undefined;

const newId = () => crypto.randomUUID();

export const usePlan = create<PlanState & PlanActions>()(
  persist(
    (set, get) => {
      const patch = (id: string, fn: (t: PlanTask) => Partial<PlanTask>) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...fn(t) } : t)) }));

      return {
        tasks: [],
        quote: DEFAULT_QUOTE,
        seeded: false,
        syncedFor: null,
        remote: false,
        filter: "all",
        query: "",
        conditions: [],
        frozen: null,

        seedIfNeeded: () => {
          // With a server nobody gets sample tasks: a new person starts with an empty list.
          if (!get().seeded) set(databaseOn() ? { seeded: true } : { tasks: buildSamplePlan(new Date()), seeded: true });
        },
        replaceFromServer: (tasks, userId) => set({ tasks, syncedFor: userId, remote: true, seeded: true }),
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
        setStatus: (id, status, statusKey = null) => {
          const before = get().tasks.find((t) => t.id === id)?.status;
          if (before === undefined) return;
          // Becoming Xong stamps the time ("Nhìn lại" counts tasks per day from it); moving between statuses that count as Xong keeps it.
          patch(id, (t) => ({ status, statusKey, doneAt: status !== "done" ? null : before === "done" ? (t.doneAt ?? null) : new Date().toISOString() }));
          // The streak counts a day when a task becomes Xong; leaving Xong never takes a counted day back.
          if (status === "done" && before !== "done") useStreak.getState().recordTaskDone(id);
          else if (status !== "done" && before === "done") useStreak.getState().unrecordTask(id);
        },
        setPrio: (id, prio, prioKey = null) => patch(id, () => ({ prio, prioKey })),
        toggleStar: (id) => patch(id, (t) => ({ star: !t.star })),
        toggleDone: (id) => get().setStatus(id, get().tasks.find((t) => t.id === id)?.status === "done" ? "todo" : "done"),
        setLifecycle: (id, p) => patch(id, () => p),
        purgeDeleted: (cutoffMs) => {
          const gone = get().tasks.filter((t) => t.deletedAt && Date.parse(t.deletedAt) < cutoffMs).map((t) => t.id);
          if (gone.length) set((s) => ({ tasks: s.tasks.filter((t) => !gone.includes(t.id)) }));
          return gone;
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
        setCondition: (condition) => set((s) => ({ conditions: withCondition(s.conditions, condition) })),
        removeCondition: (field) => set((s) => ({ conditions: withoutField(s.conditions, field) })),
        clearConditions: () => set({ conditions: [] }),
        clear: () => set({ tasks: [] }),
      };
    },
    {
      name: STORAGE_KEYS.plan,
      version: 4,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      // v1/v2 quotes had a separate author, now part of the text; v3 tasks had no star. Tasks saved before the subject list keep
      // their `course` name and the old `customCourses` until lib/subject-migration.ts turns them into subjects.
      migrate: (persisted, version) => {
        let state = { ...(persisted as Record<string, unknown>) };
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
      partialize: (s) => ({ tasks: s.tasks, quote: s.quote, seeded: s.seeded, syncedFor: s.syncedFor }),
      onRehydrateStorage: () => (state) => state?.seedIfNeeded(),
    },
  ),
);
