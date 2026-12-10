import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DEFAULT_COUNT_TARGET,
  DEFAULT_COUNT_UNIT,
  HABIT_COLORS,
  HABIT_MESSAGES,
  MAX_COUNT_TARGET,
  MAX_STEP,
  MAX_UNIT_LENGTH,
  NEW_HABIT_NAME,
  SEED_DEMO,
} from "@/config/habits";
import { seedHabits } from "@/data/sample-habits";
import { isLive, live, type Lifecycle } from "@/lib/archive";
import { habitDayKey, isDone, steppedValue, toggledValue, withLogValue } from "@/lib/habits";
import { databaseOn } from "@/lib/db-flag";
import { habitsRepo } from "@/lib/habits-repo";
import { STORAGE_KEYS } from "@/lib/storage";
import { useStreak } from "@/stores/streak-store";
import { useUi } from "@/stores/ui-store";
import type { Habit } from "@/types/habits";

type HabitsState = {
  /** Persisted. */
  habits: Habit[];
  /** Demo habits are made once, on the client, and never with a server (a new person starts with none). */
  seeded: boolean;
  /** Persisted: who the habits above were last synced with (users.id), so another person on this browser never inherits them. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with these habits; changes are sent to it (lib/habits-sync-run.ts). */
  remote: boolean;
  /** Session only: the habit shown in "Chi tiết" (the first one when it is empty or gone). */
  selectedId: string;
  /** Session only: the edit panel of "Chi tiết" is open. */
  editing: boolean;
  /** Session only: a habit made with "+ Thói quen mới" that has not been saved ("Lưu") yet; "Hủy" removes it again. */
  unsavedId: string;
};

type HabitsActions = {
  seedIfNeeded: () => void;
  /** The server's habits become this browser's, and from now on changes are sent to the server too. */
  replaceFromServer: (habits: Habit[], userId: string) => void;
  /** Creates a habit (every day, tick once), selects it, and returns its id. */
  addHabit: (name?: string) => string;
  /** "+ Thói quen mới": a habit with its edit panel open, which stays "unsaved" until saveNewHabit (an older unsaved one is dropped). */
  startNewHabit: () => string;
  /** "Lưu" on a new habit: it is kept. */
  saveNewHabit: () => void;
  /** "Hủy" on a new habit: it is removed again, quietly (it never had a name, days or a log of its own). */
  discardNewHabit: () => void;
  updateHabit: (id: string, patch: Partial<Omit<Habit, "id" | "log">>) => void;
  removeHabit: (id: string) => void;
  /** Records `value` for a day (0 clears it). */
  setLog: (id: string, dateKey: string, value: number) => void;
  /** Done → cleared, otherwise done (the target, or 1). */
  toggleDay: (id: string, dateKey: string) => void;
  /** − / + of a counted habit. */
  stepValue: (id: string, dateKey: string, delta: number) => void;
  select: (id: string) => void;
  setEditing: (editing: boolean) => void;
  /** Sets or clears archivedAt / deletedAt of one item (lib/archive.ts, stores/archive-actions.ts); nothing else about it changes. */
  setLifecycle: (id: string, patch: Pick<Lifecycle, "archivedAt" | "deletedAt">) => void;
  /** Wipes for good the items deleted before `cutoffMs`; returns their ids. */
  purgeDeleted: (cutoffMs: number) => string[];
};

const newId = () => crypto.randomUUID();
const streakKey = (id: string) => `habit:${id}`;

/**
 * Keeps the shared streak in step with a habit: finishing it today counts as "a task done today", and
 * going back to not finished removes it again. Other days never touch the streak.
 */
function syncStreak(before: Habit | undefined, after: Habit | undefined, todayKey: string) {
  const was = before ? isDone(before, todayKey) : false;
  const now = after ? isDone(after, todayKey) : false;
  const id = (after ?? before)?.id;
  if (!id || was === now) return;
  const streak = useStreak.getState();
  if (now) streak.recordTaskDone(streakKey(id));
  else streak.unrecordTask(streakKey(id));
}

export const useHabits = create<HabitsState & HabitsActions>()(
  persist(
    (set, get) => {
      const find = (id: string) => get().habits.find((h) => h.id === id);
      const replace = (id: string, fn: (h: Habit) => Habit) => {
        const before = find(id);
        if (!before) return;
        const after = fn(before);
        set((s) => ({ habits: s.habits.map((h) => (h.id === id ? after : h)) }));
        syncStreak(before, after, habitDayKey(new Date()));
      };

      return {
        habits: [],
        seeded: false,
        syncedFor: null,
        remote: false,
        selectedId: "",
        editing: false,
        unsavedId: "",

        seedIfNeeded: () => {
          if (get().seeded) return;
          set({ seeded: true, habits: SEED_DEMO && !databaseOn() ? seedHabits(habitDayKey(new Date())) : [] });
        },
        replaceFromServer: (habits, userId) => set((s) => ({ habits, syncedFor: userId, remote: true, seeded: true, selectedId: habits.some((h) => h.id === s.selectedId) ? s.selectedId : "" })),

        addHabit: (name = NEW_HABIT_NAME) => {
          const id = newId();
          set((s) => ({
            habits: [
              ...s.habits,
              { id, name, color: HABIT_COLORS[s.habits.length % HABIT_COLORS.length], days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", log: {} },
            ],
            selectedId: id,
          }));
          return id;
        },

        startNewHabit: () => {
          get().discardNewHabit();
          const id = get().addHabit();
          set({ editing: true, unsavedId: id });
          return id;
        },
        saveNewHabit: () => set({ unsavedId: "" }),
        discardNewHabit: () => {
          const id = get().unsavedId;
          if (!id) return;
          set((s) => {
            const habits = s.habits.filter((h) => h.id !== id);
            return { habits, unsavedId: "", editing: false, selectedId: s.selectedId === id ? (live(habits)[0]?.id ?? "") : s.selectedId };
          });
        },

        updateHabit: (id, patch) =>
          replace(id, (h) => {
            const next = { ...h, ...patch };
            if (!next.days.length) next.days = h.days; // at least one day
            next.target = next.target > 0 ? Math.min(Math.round(next.target), MAX_COUNT_TARGET) : 0;
            next.unit = next.target > 0 ? next.unit.slice(0, MAX_UNIT_LENGTH) : "";
            next.step = next.target > 0 ? Math.min(Math.max(Math.round(next.step ?? 1), 1), MAX_STEP) : 1;
            return next;
          }),

        removeHabit: (id) => {
          const before = find(id);
          if (!before) return;
          syncStreak(before, undefined, habitDayKey(new Date()));
          set((s) => {
            const habits = s.habits.filter((h) => h.id !== id);
            return { habits, selectedId: habits[0]?.id ?? "", editing: false };
          });
          useUi.getState().notify(HABIT_MESSAGES.removed);
        },

        setLog: (id, dateKey, value) => replace(id, (h) => ({ ...h, log: withLogValue(h.log, dateKey, value) })),

        toggleDay: (id, dateKey) => {
          const h = find(id);
          if (h) get().setLog(id, dateKey, toggledValue(h, dateKey));
        },

        stepValue: (id, dateKey, delta) => {
          const h = find(id);
          if (h) get().setLog(id, dateKey, steppedValue(h, dateKey, delta));
        },

        // Putting a habit away keeps its log and its place in the streak; it only leaves the lists. The panel moves to another habit.
        setLifecycle: (id, p) =>
          set((s) => {
            // "Chi tiết" shows the selected habit, or the first one while none is selected.
            const shown = s.selectedId || live(s.habits)[0]?.id;
            const habits = s.habits.map((h) => (h.id === id ? { ...h, ...p } : h));
            const gone = shown === id && !isLive(habits.find((h) => h.id === id) ?? {});
            return gone ? { habits, selectedId: live(habits)[0]?.id ?? "", editing: false } : { habits };
          }),
        purgeDeleted: (cutoffMs) => {
          const gone = get().habits.filter((h) => h.deletedAt && Date.parse(h.deletedAt) < cutoffMs).map((h) => h.id);
          if (gone.length) set((s) => ({ habits: s.habits.filter((h) => !gone.includes(h.id)) }));
          return gone;
        },
        select: (id) => {
          if (get().unsavedId && get().unsavedId !== id) get().discardNewHabit();
          set({ selectedId: id });
        },
        setEditing: (editing) => set({ editing }),
      };
    },
    {
      name: STORAGE_KEYS.habits,
      version: 2,
      // What was saved before demo habits were made on the client is somebody's own data: never replace it with demos.
      migrate: (persisted) => ({ ...(persisted as object), seeded: true }) as HabitsState & HabitsActions,
      storage: createJSONStorage(() => habitsRepo),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      // What is saved wins over the demo habits, so deleting them all stays deleted.
      partialize: (s) => ({ habits: s.habits, seeded: s.seeded, syncedFor: s.syncedFor }),
      onRehydrateStorage: () => (state) => state?.seedIfNeeded(),
    },
  ),
);

/** The habit "Chi tiết" is about: the selected one, else the first. */
export const selectSelectedHabit = (s: HabitsState): Habit | null => {
  const habits = live(s.habits);
  return habits.find((h) => h.id === s.selectedId) ?? habits[0] ?? null;
};

/** Default values used when switching a habit to "Số lượng". */
export const COUNT_DEFAULTS = { target: DEFAULT_COUNT_TARGET, unit: DEFAULT_COUNT_UNIT } as const;
