import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DEFAULT_QUOTE, NEW_TASK_DEFAULTS, STATUS_NEXT } from "@/config/plan";
import { buildSamplePlan } from "@/data/sample-plan";
import { toYmd } from "@/lib/plan-date";
import { STORAGE_KEYS } from "@/lib/storage";
import type { PlanFilter, PlanTask, Quote } from "@/types/nexus";

type PlanState = {
  /** Persisted. */
  tasks: PlanTask[];
  quote: Quote;
  /** Sample data is created once, on the client (dates are relative to the visitor's today). */
  seeded: boolean;
  /** Session only. */
  filter: PlanFilter;
  query: string;
};

type PlanActions = {
  seedIfNeeded: () => void;
  /** Creates a task and returns its id. */
  addTask: (title?: string) => string;
  updateTask: (id: string, patch: Partial<PlanTask>) => void;
  removeTask: (id: string) => void;
  toggleDone: (id: string) => void;
  cycleStatus: (id: string) => void;
  addSub: (id: string, text: string) => void;
  toggleSub: (id: string, index: number) => void;
  linkNote: (id: string, noteId: string) => void;
  unlinkNote: (id: string, noteId: string) => void;
  setQuote: (quote: Quote) => void;
  setFilter: (filter: PlanFilter) => void;
  setQuery: (query: string) => void;
  clear: () => void;
};

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const usePlan = create<PlanState & PlanActions>()(
  persist(
    (set, get) => {
      const patch = (id: string, fn: (t: PlanTask) => Partial<PlanTask>) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...fn(t) } : t)) }));

      return {
        tasks: [],
        quote: DEFAULT_QUOTE,
        seeded: false,
        filter: "all",
        query: "",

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
            subs: [],
            links: [],
          };
          set((s) => ({ tasks: [...s.tasks, task] }));
          return id;
        },
        updateTask: (id, p) => patch(id, () => p),
        removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
        toggleDone: (id) => patch(id, (t) => ({ status: t.status === "done" ? "todo" : "done" })),
        cycleStatus: (id) => patch(id, (t) => ({ status: STATUS_NEXT[t.status] })),
        addSub: (id, text) => patch(id, (t) => ({ subs: [...t.subs, { t: text, done: false }] })),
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
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ tasks: s.tasks, quote: s.quote, seeded: s.seeded }),
      onRehydrateStorage: () => (state) => state?.seedIfNeeded(),
    },
  ),
);
