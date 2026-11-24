import { POMODORO_LIMITS, POMODORO_MESSAGES, POMODORO_PRESETS } from "@/config/pomodoro";
import type { PomodoroConfig, PomodoroPhase, PomodoroPreset } from "@/types/nexus";

/** Raw custom inputs (strings, as typed). */
export type PomodoroCustom = Record<keyof PomodoroConfig, string>;

export type PomodoroTimer = {
  preset: PomodoroPreset;
  custom: PomodoroCustom;
  phase: PomodoroPhase;
  /** 1-based focus session within the current cycle. */
  session: number;
  running: boolean;
  /** Epoch ms when the phase ends (while running). */
  endAt: number;
  /** Remaining ms while paused; null = full phase. */
  remain: number | null;
  /** Shows the top-bar chip once the timer has been used. */
  started: boolean;
  /** Auto-start the next phase. */
  auto: boolean;
};

const clamp = (v: string, fallback: number, max: number) => {
  const n = Math.round(Number(v));
  return n >= 1 && n <= max ? n : fallback;
};

export function pomodoroConfig(p: Pick<PomodoroTimer, "preset" | "custom">): PomodoroConfig {
  if (p.preset !== "custom") return POMODORO_PRESETS[p.preset];
  const d = POMODORO_PRESETS["50"];
  return {
    focus: clamp(p.custom.focus, d.focus, POMODORO_LIMITS.focus),
    short: clamp(p.custom.short, d.short, POMODORO_LIMITS.short),
    long: clamp(p.custom.long, d.long, POMODORO_LIMITS.long),
    every: clamp(p.custom.every, d.every, POMODORO_LIMITS.every),
  };
}

export const phaseMs = (p: PomodoroTimer) => pomodoroConfig(p)[p.phase] * 60_000;

/** Remaining ms, computed from endAt (never counted down tick by tick). */
export function pomodoroRemaining(p: PomodoroTimer, now: number): number {
  if (p.running) return Math.max(0, p.endAt - now);
  return p.remain ?? phaseMs(p);
}

/**
 * Next phase. `completed` = the phase ran out (vs "Bỏ qua").
 * Returns the new timer and the toast message for a completed phase.
 */
export function advancePomodoro(p: PomodoroTimer, completed: boolean, now: number) {
  const cfg = pomodoroConfig(p);
  let phase: PomodoroPhase;
  let session = p.session;
  if (p.phase === "focus") {
    phase = p.session % cfg.every === 0 ? "long" : "short";
  } else {
    phase = "focus";
    session = p.phase === "long" ? 1 : p.session + 1;
  }
  const running = completed ? p.auto : p.running;
  const next: PomodoroTimer = {
    ...p,
    phase,
    session,
    remain: null,
    running,
    endAt: running ? now + cfg[phase] * 60_000 : 0,
    started: true,
  };
  const message =
    phase === "focus"
      ? POMODORO_MESSAGES.toFocus(session)
      : phase === "long"
        ? POMODORO_MESSAGES.toLong(cfg.every, cfg.long)
        : POMODORO_MESSAGES.toShort(cfg.short);
  return { next, message, focusCompleted: completed && p.phase === "focus" };
}

/** Focus sessions finished in the current cycle (for the dots). */
export const sessionsDone = (p: PomodoroTimer) => p.session - (p.phase === "focus" ? 1 : 0);
