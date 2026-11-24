"use client";

import { PHASE_LABEL } from "@/config/pomodoro";
import { useSecond } from "@/hooks/use-second";
import { formatCountdown } from "@/lib/format-date";
import { phaseMs, pomodoroConfig, pomodoroRemaining } from "@/lib/pomodoro";
import { usePomodoro } from "@/stores/pomodoro-store";

/** Derived Pomodoro display values; re-renders every second while running (shared ticker). */
export function usePomodoroView() {
  const p = usePomodoro();
  // Only read while running; 0 during SSR/hydration (persisted state is restored after that).
  const now = useSecond(p.running);
  const remaining = pomodoroRemaining(p, now);
  return {
    p,
    cfg: pomodoroConfig(p),
    remaining,
    progress: Math.min(1, Math.max(0, 1 - remaining / phaseMs(p))),
    time: formatCountdown(Math.ceil(remaining / 1000)),
    phaseLabel: PHASE_LABEL[p.phase],
    /** "Bắt đầu" / "Tạm dừng" / "Tiếp tục" */
    playLabel: p.running ? "Tạm dừng" : p.started && p.remain != null ? "Tiếp tục" : "Bắt đầu",
  };
}
