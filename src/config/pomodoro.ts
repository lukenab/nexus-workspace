import type { PomodoroConfig, PomodoroPhase, PomodoroPreset } from "@/types/nexus";

export const POMODORO_PRESETS: Record<Exclude<PomodoroPreset, "custom">, PomodoroConfig> = {
  "50": { focus: 50, short: 10, long: 20, every: 4 }, // default
  "25": { focus: 25, short: 5, long: 15, every: 4 },
};
export const PRESET_OPTIONS: { id: PomodoroPreset; label: string }[] = [
  { id: "50", label: "50/10" },
  { id: "25", label: "25/5" },
  { id: "custom", label: "Tùy chỉnh" },
];

/** Custom inputs accept 1..limit; invalid values fall back to the 50/10 preset. */
export const POMODORO_LIMITS: PomodoroConfig = { focus: 180, short: 60, long: 90, every: 8 };
export const CUSTOM_FIELDS: { key: keyof PomodoroConfig; label: string }[] = [
  { key: "focus", label: "Tập trung (phút)" },
  { key: "short", label: "Nghỉ ngắn (phút)" },
  { key: "long", label: "Nghỉ dài (phút)" },
  { key: "every", label: "Số phiên trước nghỉ dài" },
];

export const PHASE_LABEL: Record<PomodoroPhase, string> = { focus: "Tập trung", short: "Nghỉ ngắn", long: "Nghỉ dài" };

export const POMODORO_MESSAGES = {
  toShort: (min: number) => `Xong phiên tập trung. Nghỉ ${min} phút.`,
  toLong: (every: number, min: number) => `Xong ${every} phiên. Nghỉ dài ${min} phút nhé.`,
  toFocus: (session: number) => `Hết giờ nghỉ. Bắt đầu phiên tập trung ${session}.`,
  focusStill: "Đang trong phiên tập trung: nền tạm đứng yên.",
} as const;

/** Toasts for phase changes stay a bit longer than the default. */
export const POMODORO_TOAST_MS = 4000;

export const TIMER_ICONS = {
  play: "M7 4l13 8-13 8z",
  pause: "M8 5v14M16 5v14",
} as const;
