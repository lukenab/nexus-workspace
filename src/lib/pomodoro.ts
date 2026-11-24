import { POMODORO_LIMITS, POMODORO_MESSAGES, POMODORO_PRESETS } from "@/config/pomodoro";
import type { PomodoroConfig, PomodoroPhase, PomodoroPreset } from "@/types/nexus";

/** Raw custom inputs (strings, as typed). */
export type PomodoroCustom = Record<keyof PomodoroConfig, string>;

export type PomodoroTimer = {
  preset: PomodoroPreset;
  custom: PomodoroCustom;
  phase: PomodoroPhase;
  running: boolean;
  /** Epoch ms when the phase ends (while running). */
  endAt: number;
  /** Remaining ms while paused; null = full phase. */
  remain: number | null;
  /** Shows the top-bar chip once the timer has been used. */
  started: boolean;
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
  };
}

export const phaseMs = (p: PomodoroTimer) => pomodoroConfig(p)[p.phase] * 60_000;

/** Remaining ms, computed from endAt (never counted down tick by tick). */
export function pomodoroRemaining(p: PomodoroTimer, now: number): number {
  if (p.running) return Math.max(0, p.endAt - now);
  return p.remain ?? phaseMs(p);
}

/** The phase ran out: switch focus ↔ short and keep running. Returns the new timer and the toast text. */
export function advancePomodoro(p: PomodoroTimer, now: number) {
  const cfg = pomodoroConfig(p);
  const phase: PomodoroPhase = p.phase === "focus" ? "short" : "focus";
  const next: PomodoroTimer = {
    ...p,
    phase,
    remain: null,
    running: true,
    endAt: now + cfg[phase] * 60_000,
    started: true,
  };
  const message = phase === "short" ? POMODORO_MESSAGES.toShort(cfg.short) : POMODORO_MESSAGES.toFocus;
  return { next, message };
}
