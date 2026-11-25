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
  everyDay: "Mỗi ngày",
  done: "Hoàn thành",
} as const;

export const monthLabel = (month: number, year: number) => `Tháng ${month}, ${year}`;
