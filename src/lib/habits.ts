import { BEST_STREAK_LOOKBACK, CURRENT_STREAK_LOOKBACK, HABIT_MESSAGES, RATE_DAYS, WATER_STEP, WATER_UNIT } from "@/config/habits";
import { WEEKDAY_LETTERS } from "@/config/streak";
import { addDays, dayKey, weekdayIndex } from "@/lib/streak";
import type { Habit } from "@/types/habits";

/**
 * Pure habit rules (no clock, no storage). Days are 'YYYY-MM-DD' keys in Asia/Saigon time; a new day
 * starts at 04:00, exactly like the streak (lib/streak.ts), so there is one definition of "today".
 */

/** How much one tap adds, in the habit's unit (1 for a habit without a step). */
export const stepOf = (h: Habit): number => (h.step !== undefined && h.step >= 1 ? h.step : 1);

/** The step a unit is counted in: water in ml goes by 500 ml, everything else one by one. */
export const stepForUnit = (unit: string): number => (unit.trim().toLowerCase() === WATER_UNIT ? WATER_STEP : 1);

/** What `n` taps are worth in the habit's unit: 3 taps of a 500 ml step are 1500 ml. A value of the log is a number of taps. */
export const amountOf = (h: Habit, n: number): number => n * stepOf(h);

/** The daily target in the habit's unit: 2000 for 4 steps of 500 ml. */
export const totalTarget = (h: Habit): number => amountOf(h, h.target);

/** Joins a number and its unit so a narrow card never leaves the unit alone on a line. */
const NBSP = " ";

/** The habit day of `now`: before 04:00 it is still yesterday. */
export const habitDayKey = (now: Date): string => dayKey(now);

export const valueOn = (h: Habit, key: string): number => h.log[key] ?? 0;

/** Finished on that day: the target reached, or one tick when there is no target. */
export const isDone = (h: Habit, key: string): boolean => valueOn(h, key) >= (h.target > 0 ? h.target : 1);

/** The habit is scheduled on that day (a day it does not apply to is never a miss). */
export const applies = (h: Habit, key: string): boolean => h.days.includes(weekdayIndex(key));

/** Value to record when the tick is pressed: back to 0 if done, else the target (or 1). */
export const toggledValue = (h: Habit, key: string): number => (isDone(h, key) ? 0 : h.target > 0 ? h.target : 1);

/** Value after − / +, kept between 0 and twice the target. */
export const steppedValue = (h: Habit, key: string, delta: number): number =>
  Math.max(0, Math.min(h.target * 2, valueOn(h, key) + delta));

/** Log with `value` stored for the day (0 removes the entry). */
export function withLogValue(log: Habit["log"], key: string, value: number): Habit["log"] {
  const next = { ...log };
  if (value <= 0) delete next[key];
  else next[key] = value;
  return next;
}

/** Monday of the week that is `offset` weeks away from the one containing `todayKey`. */
export const mondayOf = (todayKey: string, offset = 0): string => addDays(todayKey, -weekdayIndex(todayKey) + offset * 7);

export const weekKeys = (mondayKey: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(mondayKey, i));

/** Applicable days in the week, and how many of the ones up to today are done. */
export function weekStats(h: Habit, mondayKey: string, todayKey: string): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const key of weekKeys(mondayKey)) {
    if (!applies(h, key)) continue;
    total++;
    if (key <= todayKey && isDone(h, key)) done++;
  }
  return { done, total };
}

/**
 * Run of finished applicable days ending today. A pending today (applicable, not done yet) does not
 * break it: counting starts from yesterday. Days the habit does not apply on are skipped.
 */
export function currentStreak(h: Habit, todayKey: string): number {
  let key = applies(h, todayKey) && !isDone(h, todayKey) ? addDays(todayKey, -1) : todayKey;
  let run = 0;
  for (let i = 0; i < CURRENT_STREAK_LOOKBACK; i++, key = addDays(key, -1)) {
    if (!applies(h, key)) continue;
    if (!isDone(h, key)) break;
    run++;
  }
  return run;
}

/** Longest run of consecutive applicable days that were all done, over the last BEST_STREAK_LOOKBACK days. */
export function bestStreak(h: Habit, todayKey: string): number {
  let best = 0;
  let run = 0;
  for (let i = BEST_STREAK_LOOKBACK; i >= 0; i--) {
    const key = addDays(todayKey, -i);
    if (!applies(h, key)) continue;
    if (isDone(h, key)) best = Math.max(best, ++run);
    else run = 0;
  }
  return best;
}

/** Percent of applicable days done over the last RATE_DAYS days; today only counts once it is done. */
export function rate30(h: Habit, todayKey: string): number {
  let total = 0;
  let done = 0;
  for (let i = RATE_DAYS - 1; i >= 0; i--) {
    const key = addDays(todayKey, -i);
    if (!applies(h, key)) continue;
    const ok = isDone(h, key);
    if (key === todayKey && !ok) continue;
    total++;
    if (ok) done++;
  }
  return total ? Math.round((done / total) * 100) : 0;
}

/** "Mỗi ngày" or "T2 T4 T6 CN", plus " · 8 ly" for a counted habit. */
export function scheduleLabel(h: Habit): string {
  const days =
    h.days.length === 7
      ? HABIT_MESSAGES.everyDay
      : [...h.days]
          .sort((a, b) => a - b)
          .map((i) => WEEKDAY_LETTERS[i])
          .join(" ");
  return h.target > 0 ? `${days} · ${totalTarget(h)}${NBSP}${h.unit}`.trimEnd() : days;
}

/** "3/8 ly": progress of a counted habit on a day. */
export const progressLabel = (h: Habit, key: string): string => `${amountOf(h, valueOn(h, key))}/${totalTarget(h)}${NBSP}${h.unit}`.trimEnd();

/** Year, month (1-12) and day of a key, e.g. "2026-11-18" → { year: 2026, month: 11, day: 18 }. */
export function parts(key: string): { year: number; month: number; day: number } {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month, day };
}

/** "T3 24/11": weekday letters and day/month of a key (used in labels and notices). */
export function dayLabel(key: string): string {
  const { day, month } = parts(key);
  return `${WEEKDAY_LETTERS[weekdayIndex(key)]} ${day}/${month}`;
}

/** "16/11 – 22/11" for the week starting at `mondayKey`. */
export function weekRangeLabel(mondayKey: string): string {
  const a = parts(mondayKey);
  const b = parts(addDays(mondayKey, 6));
  return `${a.day}/${a.month} – ${b.day}/${b.month}`;
}

export type MonthGrid = {
  year: number;
  /** 1–12 */
  month: number;
  /** Blank cells before the 1st, Monday first. */
  lead: number;
  /** One key per day of the month. */
  keys: string[];
};

/** The calendar month that is `offset` months away from the one containing `todayKey`. */
export function monthGrid(todayKey: string, offset = 0): MonthGrid {
  const t = parts(todayKey);
  const first = new Date(Date.UTC(t.year, t.month - 1 + offset, 1));
  const year = first.getUTCFullYear();
  const month = first.getUTCMonth() + 1;
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstKey = first.toISOString().slice(0, 10);
  const keys = Array.from({ length }, (_, i) => addDays(firstKey, i));
  return { year, month, lead: weekdayIndex(firstKey), keys };
}

/** Days of the month (up to today) on which the habit was done. */
export const monthDoneCount = (h: Habit, grid: MonthGrid, todayKey: string): number =>
  grid.keys.filter((k) => k <= todayKey && applies(h, k) && isDone(h, k)).length;
