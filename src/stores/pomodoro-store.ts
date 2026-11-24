import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { POMODORO_PRESETS } from "@/config/pomodoro";
import { advancePomodoro, pomodoroRemaining, type PomodoroCustom, type PomodoroTimer } from "@/lib/pomodoro";
import { STORAGE_KEYS } from "@/lib/storage";
import type { PomodoroConfig, PomodoroPreset } from "@/types/nexus";

/** Last phase change, consumed by PomodoroDriver for toast / chime / music. */
export type PomodoroEvent = { id: number; completed: boolean; message: string };

type PomodoroState = PomodoroTimer & {
  /** Plan task the sessions count towards ('' = none). */
  taskId: string;
  /** Completed focus sessions per plan task. */
  counts: Record<string, number>;
  lastEvent: PomodoroEvent | null;
};

type PomodoroActions = {
  setPreset: (preset: PomodoroPreset) => void;
  setCustom: (key: keyof PomodoroConfig, value: string) => void;
  toggle: () => void;
  skip: () => void;
  reset: () => void;
  /** Called by the shared ticker; advances when the phase has run out. */
  tick: () => void;
  setAuto: (auto: boolean) => void;
  setTaskId: (taskId: string) => void;
};

const fresh = { phase: "focus" as const, session: 1, running: false, endAt: 0, remain: null, started: false };
const d = POMODORO_PRESETS["50"];
const DEFAULT_CUSTOM: PomodoroCustom = { focus: String(d.focus), short: String(d.short), long: String(d.long), every: String(d.every) };

export const usePomodoro = create<PomodoroState & PomodoroActions>()(
  persist(
    (set, get) => {
      const advance = (completed: boolean) => {
        const s = get();
        const { next, message, focusCompleted } = advancePomodoro(s, completed, Date.now());
        const counts =
          focusCompleted && s.taskId ? { ...s.counts, [s.taskId]: (s.counts[s.taskId] ?? 0) + 1 } : s.counts;
        set({ ...next, counts, lastEvent: { id: Date.now(), completed, message } });
      };

      return {
        preset: "50",
        custom: DEFAULT_CUSTOM,
        ...fresh,
        auto: true,
        taskId: "p1",
        counts: { p1: 2 },
        lastEvent: null,

        setPreset: (preset) => set({ preset, ...fresh }),
        setCustom: (key, value) =>
          set((s) => ({ custom: { ...s.custom, [key]: value }, remain: s.running ? s.remain : null })),
        toggle: () => {
          const s = get();
          const now = Date.now();
          if (s.running) set({ running: false, remain: pomodoroRemaining(s, now) });
          else set({ running: true, started: true, endAt: now + pomodoroRemaining(s, now), remain: null });
        },
        skip: () => advance(false),
        reset: () => set({ ...fresh }),
        tick: () => {
          const s = get();
          if (s.running && Date.now() >= s.endAt) advance(true);
        },
        setAuto: (auto) => set({ auto }),
        setTaskId: (taskId) => set({ taskId }),
      };
    },
    {
      name: STORAGE_KEYS.pomodoro,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({
        preset: s.preset,
        custom: s.custom,
        phase: s.phase,
        session: s.session,
        running: s.running,
        endAt: s.endAt,
        remain: s.remain,
        started: s.started,
        auto: s.auto,
        taskId: s.taskId,
        counts: s.counts,
      }),
    },
  ),
);

/** Focus phase running: the scene goes still on every page. */
export const selectFocusing = (s: PomodoroState) => s.running && s.phase === "focus";
