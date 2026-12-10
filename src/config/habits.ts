/** Habit colors. White text and the white tick on these keep at least 3:1 contrast. Do not change the values. */
export const HABIT_COLORS = ["#1f6f78", "#7a56c4", "#3a73b8", "#3a8a5a", "#b87a12", "#c2453c"] as const;

/** Demo habits (with 10 days of history) on the very first run; set NEXT_PUBLIC_HABITS_SEED=off for a real start. */
export const SEED_DEMO = process.env.NEXT_PUBLIC_HABITS_SEED !== "off";
export const SEED_HISTORY_DAYS = 10;

export const NEW_HABIT_NAME = "Thói quen mới";
export const DEFAULT_COUNT_TARGET = 8;
export const DEFAULT_COUNT_UNIT = "lần";
export const MAX_COUNT_TARGET = 99;
export const MAX_UNIT_LENGTH = 12;
/** The most one tap may add (the same limit as the server's `habits_step_check`). */
export const MAX_STEP = 10_000;
/** Level buttons ("500 ml", "1000 ml"…) are shown in the count dialog when a habit has a step and at most this many of them. */
export const MAX_LEVEL_BUTTONS = 8;

/**
 * A habit counted in ml (water) is taken in steps: the number saved is of steps and each tap adds one, so 2000 ml is 4 steps of 500 ml. Any other unit counts one by one.
 */
export const WATER_UNIT = "ml";
export const WATER_STEP = 500;
export const WATER_DEFAULT_TOTAL = 2000;

/** Days walked back by each statistic. */
export const CURRENT_STREAK_LOOKBACK = 400;
export const BEST_STREAK_LOOKBACK = 120;
export const RATE_DAYS = 30;

/** Habits shown in "Thói quen tuần này" on Hôm nay. */
export const TODAY_PANEL_MAX = 4;

export const HABIT_MESSAGES = {
  untitled: "Chưa đặt tên",
  none: "Chưa có thói quen nào. Bấm “+ Thói quen mới” ở góc trên để thêm.",
  noneToday: "Hôm nay không có thói quen nào cần làm.",
  removed: "Đã xóa thói quen",
  save: "Lưu",
  cancel: "Hủy",
  remove: "Xóa",
  saved: "Đã lưu thói quen.",
  needName: "Hãy đặt tên cho thói quen.",
  times: "Số lần",
  water: "Nước (ml)",
  /** In the bar of the goal, where the unit is in the amount beside it. */
  waterShort: "Nước",
  /** Under the amount: what it is for, and with a step what one tap adds. */
  amountHint: (step: number, unit: string) => (step > 1 ? `Số ${unit} mỗi ngày · mỗi lần bấm + là ${step} ${unit}.` : "Mỗi ngày."),
  levels: "Đánh dấu theo nấc",
  stepUp: (name: string, amount: string) => `Thêm ${amount} · ${name}`,
  stepDown: (name: string, amount: string) => `Bớt ${amount} · ${name}`,
  everyDay: "Mỗi ngày",
  done: "Hoàn thành",
  undo: "Hoàn tác",
  /** `label` is a day like "T3 24/11". */
  marked: (label: string, name: string) => `Đã đánh dấu ${label} · ${name}`,
  unmarked: (label: string, name: string) => `Đã bỏ đánh dấu ${label} · ${name}`,
  updated: (label: string, name: string, value: string) => `Đã cập nhật ${label} · ${name}: ${value}`,
} as const;

/** How long a notice with "Hoàn tác" stays. */
export const HABIT_UNDO_MS = 5500;

export const monthLabel = (month: number, year: number) => `Tháng ${month}, ${year}`;
