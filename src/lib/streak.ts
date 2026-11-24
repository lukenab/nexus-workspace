import {
  DAY_START_HOUR,
  HISTORY_DAYS,
  RESTORES_PER_MONTH,
  SAIGON_UTC_OFFSET_HOURS,
  STREAK_MILESTONES,
  WEEKDAY_LETTERS,
} from "@/config/streak";

/** Pure streak rules (no clock, no storage): every function takes `now` and returns a new state. */

export type StreakMark = "done" | "restored" | "miss";
export type PendingBreak = {
  /** Missed days waiting to be restored (one restore each). */
  k: number;
  /** Streak length before the break, kept if restored. */
  prev: number;
  /** Day (`dayKey`) the break was found. It expires when the next day starts. */
  since: string;
};

export type StreakState = {
  count: number;
  best: number;
  /** Last day the streak is satisfied through (counted or restored), 'YYYY-MM-DD'; '' = never. */
  lastCountedDay: string;
  /** The day `todayTaskIds` belongs to. */
  day: string;
  /** Tasks completed on `day` (kept even while pending, so a restore can count today at once). */
  todayTaskIds: string[];
  /** Last HISTORY_DAYS days. */
  history: Record<string, StreakMark>;
  /** 'YYYY-MM' of `restoreUsed`. */
  restoreMonth: string;
  restoreUsed: number;
  pending: PendingBreak | null;
};

export const INITIAL_STREAK: StreakState = {
  count: 0,
  best: 0,
  lastCountedDay: "",
  day: "",
  todayTaskIds: [],
  history: {},
  restoreMonth: "",
  restoreUsed: 0,
  pending: null,
};

/** What the UI should announce (toast) or open (dialog) after a change. */
export type StreakEvent =
  | { type: "counted"; count: number; milestone: boolean }
  | { type: "pending"; k: number; prev: number }
  | { type: "broken" }
  | { type: "restored"; prev: number };

export type StreakResult = { state: StreakState; events: StreakEvent[] };

/* ---------- days ---------- */

const HOUR = 3_600_000;
const DAY = 86_400_000;
const utc = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const keyOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The streak day of `now`: Asia/Saigon time, with the day starting at 04:00. */
export function dayKey(now: Date): string {
  return keyOf(now.getTime() + (SAIGON_UTC_OFFSET_HOURS - DAY_START_HOUR) * HOUR);
}

export const addDays = (key: string, n: number) => keyOf(utc(key) + n * DAY);
/** Whole days from `a` to `b` (b later = positive). */
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / DAY);
/** Monday = 0 … Sunday = 6. */
export const weekdayIndex = (key: string) => (new Date(utc(key)).getUTCDay() + 6) % 7;

/* ---------- rules ---------- */

/** Marks missed days (never overwrites done/restored) inside the kept window. */
function markMiss(history: Record<string, StreakMark>, first: string, last: string, today: string) {
  const oldest = addDays(today, -(HISTORY_DAYS - 1));
  for (let d = first < oldest ? oldest : first; d <= last; d = addDays(d, 1)) {
    history[d] ??= "miss";
  }
}

function trimHistory(history: Record<string, StreakMark>, today: string) {
  const oldest = addDays(today, -(HISTORY_DAYS - 1));
  for (const key of Object.keys(history)) if (key < oldest) delete history[key];
}

/** First completed task of the day lifts the streak (once a day, never while a break is pending). */
function countToday(s: StreakState, today: string, events: StreakEvent[]) {
  if (s.pending || s.lastCountedDay === today || s.todayTaskIds.length === 0) return;
  s.count += 1;
  s.best = Math.max(s.best, s.count);
  s.lastCountedDay = today;
  s.history[today] = "done";
  events.push({ type: "counted", count: s.count, milestone: STREAK_MILESTONES.includes(s.count) });
}

/**
 * Runs when the app opens and whenever the day changes: resets the monthly restores, starts a fresh
 * task list, expires a pending break from an earlier day, and finds days missed since the last count.
 * Safe to call any number of times: the same moment gives the same state and no repeated events.
 */
export function rolloverStreak(state: StreakState, now: Date): StreakResult {
  const today = dayKey(now);
  const events: StreakEvent[] = [];
  const s: StreakState = { ...state, history: { ...state.history }, todayTaskIds: [...state.todayTaskIds] };

  // Restores reset on the 1st (04:00 boundary), before anything is decided.
  const month = today.slice(0, 7);
  if (s.restoreMonth !== month) {
    s.restoreMonth = month;
    s.restoreUsed = 0;
  }
  if (s.day !== today) {
    s.day = today;
    s.todayTaskIds = [];
  }

  // An unanswered break ends at the next 04:00: the streak goes to 0 without a word.
  if (s.pending && today > s.pending.since) {
    s.count = 0;
    s.pending = null;
  }

  const yesterday = addDays(today, -1);
  if (s.lastCountedDay && s.lastCountedDay < yesterday) {
    const first = addDays(s.lastCountedDay, 1);
    if (s.count > 0 && !s.pending) {
      const k = daysBetween(first, yesterday) + 1;
      markMiss(s.history, first, yesterday, today);
      if (RESTORES_PER_MONTH - s.restoreUsed >= k) {
        s.pending = { k, prev: s.count, since: today };
        events.push({ type: "pending", k, prev: s.count });
      } else {
        s.count = 0;
        events.push({ type: "broken" });
      }
    } else if (s.count === 0) {
      markMiss(s.history, first, yesterday, today);
    }
    // count > 0 with a pending break: waiting for the user, nothing to do.
  }

  trimHistory(s.history, today);
  return { state: s, events };
}

/** A task was completed. Counts the day if it is the first one and nothing is pending. */
export function recordTaskDone(state: StreakState, taskId: string, now: Date): StreakResult {
  const { state: s, events } = rolloverStreak(state, now);
  if (!s.todayTaskIds.includes(taskId)) s.todayTaskIds = [...s.todayTaskIds, taskId];
  countToday(s, s.day, events);
  return { state: s, events };
}

/** A task is no longer done. Only the day's list changes: a day already counted is never taken back. */
export function unrecordTask(state: StreakState, taskId: string): StreakState {
  if (!state.todayTaskIds.includes(taskId)) return state;
  return { ...state, todayTaskIds: state.todayTaskIds.filter((id) => id !== taskId) };
}

/**
 * Restores the missed days of a pending break: spends `k` restores, keeps the streak at `prev`
 * (restored days add nothing), and counts today at once if a task is already done.
 */
export function restoreStreak(state: StreakState, now: Date): StreakResult {
  const { state: s, events } = rolloverStreak(state, now);
  const pd = s.pending;
  if (!pd || RESTORES_PER_MONTH - s.restoreUsed < pd.k) return { state: s, events };
  for (let i = 1; i <= pd.k; i++) s.history[addDays(pd.since, -i)] = "restored";
  s.restoreUsed += pd.k;
  s.pending = null;
  s.lastCountedDay = addDays(pd.since, -1);
  events.push({ type: "restored", prev: pd.prev });
  countToday(s, s.day, events);
  trimHistory(s.history, s.day);
  return { state: s, events };
}

/** Counted today (the flame is lit). */
export const isLitToday = (s: StreakState, now: Date) => s.lastCountedDay === dayKey(now) && s.count > 0;

export type WeekCellKind = "done" | "restored" | "miss" | "today" | "future" | "none";
export type WeekCell = { letter: string; key: string; isToday: boolean; kind: WeekCellKind };

/** The current week, Monday first. Today shows "done" once counted, otherwise "today" (not yet). */
export function weekCells(s: StreakState, now: Date): WeekCell[] {
  const today = dayKey(now);
  const dow = weekdayIndex(today);
  const lit = isLitToday(s, now);
  return WEEKDAY_LETTERS.map((letter, i) => {
    const key = addDays(today, i - dow);
    const isToday = i === dow;
    const kind: WeekCellKind = i > dow ? "future" : isToday ? (lit ? "done" : "today") : (s.history[key] ?? "none");
    return { letter, key, isToday, kind };
  });
}
