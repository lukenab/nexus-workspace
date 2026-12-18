import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { POMODORO_PRESETS } from "@/config/pomodoro";
import {
  advancePomodoro,
  pomodoroConfig,
  pomodoroRemaining,
  type PomodoroCustom,
  type PomodoroTimer,
} from "@/lib/pomodoro";
import { STORAGE_KEYS } from "@/lib/storage";
import { useFocusLog } from "@/stores/focus-store";
import { useFocusTask } from "@/stores/focus-task-store";
import { useUi } from "@/stores/ui-store";
import type { PomodoroConfig, PomodoroPhase, PomodoroPreset } from "@/types/nexus";

/** Last phase change, consumed by PomodoroDriver for toast / chime / music. */
export type PomodoroEvent = { id: number; message: string };

type PomodoroState = PomodoroTimer & {
  lastEvent: PomodoroEvent | null;
};

type PomodoroActions = {
  setPreset: (preset: PomodoroPreset) => void;
  setCustom: (key: keyof PomodoroConfig, value: string) => void;
  toggle: () => void;
  reset: () => void;
  /** Called by the shared ticker; advances (and keeps running) when the phase has run out. */
  tick: () => void;
};

const fresh = { phase: "focus" as const, running: false, endAt: 0, remain: null, started: false };
const d = POMODORO_PRESETS["50"];
const DEFAULT_CUSTOM: PomodoroCustom = { focus: String(d.focus), short: String(d.short) };

/** Persisted shape (v2). v1 also had long/every/session/auto/taskId/counts. */
type Persisted = Pick<PomodoroTimer, "preset" | "custom" | "phase" | "running" | "endAt" | "remain" | "started">;

/** v1 → v2: drop the long-break/session/task fields; a saved "long" phase goes back to focus. */
function migrate(persisted: unknown, version: number): Persisted {
  const old = (persisted ?? {}) as Partial<Record<string, unknown>>;
  if (version >= 2) return old as unknown as Persisted;
  const custom = (old.custom ?? {}) as Partial<Record<string, string>>;
  const preset = old.preset === "25" || old.preset === "custom" ? old.preset : "50";
  const phase = old.phase === "short" ? "short" : "focus";
  const lost = old.phase === "long";
  return {
    preset,
    custom: { focus: custom.focus ?? DEFAULT_CUSTOM.focus, short: custom.short ?? DEFAULT_CUSTOM.short },
    phase: lost ? "focus" : (phase as PomodoroPhase),
    // The saved long break no longer exists: restart at the top of a focus phase, stopped.
    running: lost ? false : old.running === true,
    endAt: lost ? 0 : typeof old.endAt === "number" ? old.endAt : 0,
    remain: lost ? null : typeof old.remain === "number" ? old.remain : null,
    started: old.started === true,
  };
}

export const usePomodoro = create<PomodoroState & PomodoroActions>()(
  persist(
    (set, get) => {
      const advance = () => {
        const before = get();
        const now = Date.now();
        const { next, message } = advancePomodoro(before, now);
        // a focus phase that ran out ends at its own end (not when the tab came back); the next phase, if it is a focus one, starts now
        if (before.phase === "focus") useFocusLog.getState().stop(now, before.endAt);
        if (next.phase === "focus") useFocusLog.getState().start(now);
        set({ ...next, lastEvent: { id: now, message } });
      };
      /** Stops counting focus time (the timer is leaving a running focus phase). */
      const stopFocus = () => {
        const s = get();
        if (s.running && s.phase === "focus") useFocusLog.getState().stop(Date.now());
      };

      return {
        preset: "50",
        custom: DEFAULT_CUSTOM,
        ...fresh,
        lastEvent: null,

        // Changing the method stops the clock and returns to the start of a focus phase.
        // Leaving a fixed method for "Tùy chỉnh" pre-fills the inputs with that method's numbers.
        setPreset: (preset) => {
          const s = get();
          if (preset === s.preset) return;
          const cur = pomodoroConfig(s);
          const custom =
            preset === "custom" && s.preset !== "custom" ? { focus: String(cur.focus), short: String(cur.short) } : s.custom;
          stopFocus();
          useUi.getState().leaveFocus();
          set({ preset, custom, ...fresh });
        },
        setCustom: (key, value) =>
          set((s) => ({ custom: { ...s.custom, [key]: value }, remain: s.running ? s.remain : null })),
        toggle: () => {
          const s = get();
          const now = Date.now();
          if (s.running) {
            stopFocus();
            set({ running: false, remain: pomodoroRemaining(s, now) });
          } else {
            // the stopwatch and the Pomodoro never count together: starting this one closes the other's stretch
            if (useFocusTask.getState().manual) {
              useFocusLog.getState().stop(now);
              useFocusTask.getState().setManual(false);
            }
            if (s.phase === "focus") useFocusLog.getState().start(now);
            set({ running: true, started: true, endAt: now + pomodoroRemaining(s, now), remain: null });
            // Starting or resuming restarts the 10 s countdown to the big clock (and lifts a snooze).
            useUi.getState().markFocusStart();
          }
        },
        reset: () => {
          stopFocus();
          useUi.getState().leaveFocus();
          set({ ...fresh });
        },
        tick: () => {
          const s = get();
          if (s.running && Date.now() >= s.endAt) advance();
        },
      };
    },
    {
      name: STORAGE_KEYS.pomodoro,
      version: 2,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      migrate: (persisted, version) => migrate(persisted, version),
      partialize: (s): Persisted => ({
        preset: s.preset,
        custom: s.custom,
        phase: s.phase,
        running: s.running,
        endAt: s.endAt,
        remain: s.remain,
        started: s.started,
      }),
    },
  ),
);
