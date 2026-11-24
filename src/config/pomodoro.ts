import type { PomodoroConfig, PomodoroPhase, PomodoroPreset } from "@/types/nexus";

export const POMODORO_PRESETS: Record<Exclude<PomodoroPreset, "custom">, PomodoroConfig> = {
  "50": { focus: 50, short: 10 }, // default
  "25": { focus: 25, short: 5 },
};
export const PRESET_OPTIONS: { id: PomodoroPreset; label: string }[] = [
  { id: "50", label: "50/10" },
  { id: "25", label: "25/5" },
  { id: "custom", label: "Tùy chỉnh" },
];

/** Custom inputs accept 1..limit; invalid values fall back to the 50/10 preset. */
export const POMODORO_LIMITS: PomodoroConfig = { focus: 180, short: 60 };
export const CUSTOM_FIELDS: { key: keyof PomodoroConfig; label: string }[] = [
  { key: "focus", label: "Tập trung (phút)" },
  { key: "short", label: "Nghỉ (phút)" },
];

export const PHASE_LABEL: Record<PomodoroPhase, string> = { focus: "Tập trung", short: "Nghỉ" };
/** Big-clock caption (shown uppercase). */
export const FOCUS_LABEL: Record<PomodoroPhase, string> = { focus: "Stay focused", short: "Take a break" };

export const POMODORO_MESSAGES = {
  toShort: (min: number) => `Xong phiên tập trung. Nghỉ ${min} phút.`,
  toFocus: "Hết giờ nghỉ. Bắt đầu tập trung.",
  fullscreenDenied: "Trình duyệt không cho bật toàn màn hình ở đây.",
} as const;

/** Toasts for phase changes stay a bit longer than the default. */
export const POMODORO_TOAST_MS = 4000;

export const TIMER_ICONS = {
  play: "M7 4l13 8-13 8z",
  pause: "M8 5v14M16 5v14",
} as const;

/** Icons of the big clock (focus view). */
export const FOCUS_ICONS = {
  alarm: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M5 3L2 6M22 6l-3-3M6.4 19.4L5 21M17.6 19.4L19 21",
  reset: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5",
  fullscreen: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  close: "M18 6L6 18M6 6l12 12",
} as const;

/** Time the big clock waits after Bắt đầu/Tiếp tục before taking over Relax. */
export const FOCUS_VIEW_DELAY_MS = 10_000;
/** Controls of the big clock hide this long after the last pointer movement. */
export const FOCUS_CONTROLS_MS = 3000;
