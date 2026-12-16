/** Streak (chuỗi ngày): rules are fixed and not shown in the UI. See SPEC section 13. */

/** Restores per calendar month (one restore covers one missed day). Never shown to the user. */
export const RESTORES_PER_MONTH = 3;
/** A new day starts at 04:00 (Asia/Saigon): 00:00–03:59 still belongs to the day before. */
export const DAY_START_HOUR = 4;
/** Vietnam has no daylight saving, so a fixed offset is exact. */
export const SAIGON_UTC_OFFSET_HOURS = 7;
/** Days of history kept (and the most that is walked after a long absence). */
export const HISTORY_DAYS = 35;
/** Toasts about the streak stay a little longer than the default. */
export const STREAK_TOAST_MS = 4000;
/** What studying in Học tập (an answer to a flashcard or a quiz question) is called in the list of what was done today, next to `habit:<id>` and the id of a task: the first one of the day lifts the streak. */
export const STREAK_LEARN_KEY = "learn:review";
/** Streak lengths that get the "Mốc …" toast. */
export const STREAK_MILESTONES = [7, 30, 100];

export const STREAK_MESSAGES = {
  counted: (n: number) => `Chuỗi ${n} ngày. Hôm nay đã lên chuỗi.`,
  milestone: (n: number) => `Mốc ${n} ngày liên tiếp!`,
  broken: "Chuỗi đã đứt.",
  restored: (prev: number) => `Đã khôi phục chuỗi ${prev} ngày.`,
} as const;

/** Flame, 24×24 viewBox: outer shape and inner core (both filled, no stroke). */
export const FLAME_PATHS = {
  outer: "M12 2.5c.6 3.4 5.5 5.6 5.5 10.4a5.5 5.5 0 0 1-11 0c0-2 .8-3.6 2-4.8.2 1.4.9 2.4 1.9 2.8C10 8.2 10.4 5 12 2.5z",
  inner: "M12 20a2.6 2.6 0 0 1-2.6-2.6c0-1.5 1.2-2.2 2.6-4 1.4 1.8 2.6 2.5 2.6 4A2.6 2.6 0 0 1 12 20z",
} as const;

export const WEEKDAY_LETTERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;
