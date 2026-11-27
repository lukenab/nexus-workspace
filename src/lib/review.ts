import { applies, dayLabel, habitDayKey, isDone, parts } from "@/lib/habits";
import { addDays, weekdayIndex } from "@/lib/streak";
import type { Habit } from "@/types/habits";
import type { ReviewLog } from "@/types/learn";
import type { PlanTask } from "@/types/nexus";

/**
 * "Nhìn lại": what was done in a day, a week or a month, worked out from what the app already keeps (tasks with the time they became
 * Xong, the habits' logs, the review numbers of Học tập, the minutes of the Pomodoro). All pure arithmetic over habit-day keys
 * ('YYYY-MM-DD', Asia/Saigon, the day starting at 04:00).
 */

export type ReviewRange = "day" | "week" | "month";
export type ReviewMetric = "tasks" | "habits" | "learn" | "focus";

const DAY_MS = 86_400_000;

/** A calendar day number, as Học tập keys its review log. */
const learnKey = (key: string) => {
  const { year, month, day } = parts(key);
  return String(Math.floor(Date.UTC(year, month - 1, day) / DAY_MS));
};

/* ---------- periods ---------- */

export type Period = {
  range: ReviewRange;
  /** First and last day of the period. */
  from: string;
  to: string;
  /** Every day of the period, oldest first. */
  days: string[];
  /** The period holds today (so its end is still to come). */
  current: boolean;
};

const monthOf = (key: string) => {
  const { year, month } = parts(key);
  return { year, month };
};
const monthStart = (year: number, month: number) => {
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toISOString().slice(0, 10);
};
const monthLength = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The period of `range` that holds `anchor`: the day, the week Monday to Sunday, or the calendar month. */
export function periodOf(range: ReviewRange, anchor: string, today: string): Period {
  let from = anchor;
  let length = 1;
  if (range === "week") {
    from = addDays(anchor, -weekdayIndex(anchor));
    length = 7;
  } else if (range === "month") {
    const { year, month } = monthOf(anchor);
    from = monthStart(year, month);
    length = monthLength(year, month);
  }
  const days = Array.from({ length }, (_, i) => addDays(from, i));
  return { range, from, to: days[length - 1], days, current: days.includes(today) };
}

/** The anchor of the period `n` periods away (negative = earlier). */
export function shiftAnchor(range: ReviewRange, anchor: string, n: number): string {
  if (range === "day") return addDays(anchor, n);
  if (range === "week") return addDays(anchor, 7 * n);
  const { year, month } = monthOf(anchor);
  const index = year * 12 + (month - 1) + n;
  return monthStart(Math.floor(index / 12), (index % 12) + 1);
}

const WEEKDAY_NAMES = ["Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy", "Chủ nhật"];

/** "Thứ ba, 24 tháng 11" · "23 – 29 tháng 11" · "Tháng 11 2026" (the year is in its own control for a week). */
export function periodLabel(p: Period): string {
  const a = parts(p.from);
  const b = parts(p.to);
  if (p.range === "day") return `${WEEKDAY_NAMES[weekdayIndex(p.from)]}, ${a.day} tháng ${a.month}`;
  if (p.range === "month") return `Tháng ${a.month}`;
  return a.month === b.month ? `${a.day} – ${b.day} tháng ${b.month}` : `${a.day}/${a.month} – ${b.day}/${b.month}`;
}

export const periodYear = (p: Period) => parts(p.to).year;

/** "tuần này" / "tuần trước" / "hôm qua": how the period is called in a sentence. */
export function periodName(p: Period, today: string): string {
  if (p.range === "day") {
    if (p.from === today) return "hôm nay";
    if (p.from === addDays(today, -1)) return "hôm qua";
    return dayLabel(p.from);
  }
  const thisOne = periodOf(p.range, today, today);
  const noun = p.range === "week" ? "tuần" : "tháng";
  if (p.from === thisOne.from) return `${noun} này`;
  if (p.from === periodOf(p.range, shiftAnchor(p.range, today, -1), today).from) return `${noun} trước`;
  return periodLabel(p);
}

/* ---------- one day ---------- */

export type ReviewInput = {
  /** Tasks that are not deleted (a task put away is still work that was done). */
  tasks: PlanTask[];
  /** Habits in use. */
  habits: Habit[];
  log: ReviewLog;
  /** Minutes of focus per habit day. */
  focus: Record<string, number>;
  today: string;
  /** Minutes of focus that count as a good day. */
  focusGoal: number;
};

export type DayStat = {
  key: string;
  /** After today: nothing to count yet. */
  future: boolean;
  tasksDone: number;
  habitsDone: number;
  habitsDue: number;
  cards: number;
  right: number;
  focus: number;
};

/** The day a task became Xong, or null (not done, or finished before the time was recorded). */
export const doneDayOf = (t: PlanTask): string | null => (t.status === "done" && t.doneAt ? habitDayKey(new Date(t.doneAt)) : null);

/**
 * A habit has no "created on", so it counts from its first recorded day: earlier days were before it existed as far as anyone can
 * tell. One with no record yet counts from today.
 */
const habitSince = (h: Habit, today: string): string => Object.keys(h.log).reduce((first, k) => (k < first ? k : first), today);

const habitDue = (h: Habit, key: string, today: string) => applies(h, key) && key >= habitSince(h, today);

export function dayStat(input: ReviewInput, key: string): DayStat {
  const { today } = input;
  if (key > today) return { key, future: true, tasksDone: 0, habitsDone: 0, habitsDue: 0, cards: 0, right: 0, focus: 0 };
  const due = input.habits.filter((h) => habitDue(h, key, today));
  const tally = Object.values(input.log[learnKey(key)] ?? {});
  return {
    key,
    future: false,
    tasksDone: input.tasks.filter((t) => doneDayOf(t) === key).length,
    habitsDone: due.filter((h) => isDone(h, key)).length,
    habitsDue: due.length,
    cards: tally.reduce((n, t) => n + t.n, 0),
    right: tally.reduce((n, t) => n + t.right, 0),
    focus: input.focus[key] ?? 0,
  };
}

/* ---------- totals ---------- */

export type Totals = { tasksDone: number; habitsDone: number; habitsDue: number; habitRate: number | null; cards: number; right: number; accuracy: number | null; focus: number; activeDays: number };

export function totalsOf(days: DayStat[]): Totals {
  const past = days.filter((d) => !d.future);
  const habitsDone = past.reduce((n, d) => n + d.habitsDone, 0);
  const habitsDue = past.reduce((n, d) => n + d.habitsDue, 0);
  const cards = past.reduce((n, d) => n + d.cards, 0);
  const right = past.reduce((n, d) => n + d.right, 0);
  return {
    tasksDone: past.reduce((n, d) => n + d.tasksDone, 0),
    habitsDone,
    habitsDue,
    habitRate: habitsDue > 0 ? habitsDone / habitsDue : null,
    cards,
    right,
    accuracy: cards > 0 ? right / cards : null,
    focus: past.reduce((n, d) => n + d.focus, 0),
    activeDays: past.filter((d) => d.tasksDone > 0 || d.habitsDone > 0 || d.cards > 0 || d.focus > 0).length,
  };
}

/* ---------- the detail of each metric ---------- */

export type TaskRow = { id: string; title: string; state: "done" | "open"; /** done: the day it was finished; open: its due date */ day: string };
export type HabitRow = { id: string; name: string; color: string; done: number; total: number };
export type LearnRow = { subjectId: string; name: string; color: string | null; n: number; right: number };
export type FocusRow = { key: string; minutes: number; reachedGoal: boolean };

export type Segment = { id: string; label: string; value: number; tone: "good" | "mid" | "bad" | "plain" };

export type Review = {
  period: Period;
  /** The same number of days before it (as many as have passed, for the current period): what the deltas compare with. */
  previous: Totals;
  days: DayStat[];
  totals: Totals;
  tasks: { rows: TaskRow[]; segments: Segment[] };
  habits: { rows: HabitRow[]; segments: Segment[] };
  learn: { rows: LearnRow[]; segments: Segment[] };
  focus: { rows: FocusRow[]; segments: Segment[]; goalDays: number };
  /** Done tasks before this day have no time recorded, so the period cannot count them. null = nothing was ever recorded. */
  tasksRecordedSince: string | null;
  /** Tasks that are Xong but were finished before the time was recorded: no period can count them. */
  unrecordedDone: number;
};

export type SubjectInfo = { id: string; name: string; color: string };

export function buildReview(input: ReviewInput, period: Period, subjects: SubjectInfo[]): Review {
  const { today } = input;
  const days = period.days.map((k) => dayStat(input, k));
  const elapsed = days.filter((d) => !d.future).length;

  const prevPeriod = periodOf(period.range, shiftAnchor(period.range, period.from, -1), today);
  const previous = totalsOf(prevPeriod.days.slice(0, Math.max(elapsed, 1)).map((k) => dayStat(input, k)));

  const inPeriod = new Set(period.days.filter((k) => k <= today));
  const lastDay = period.days[period.days.length - 1];

  /* ---- tasks: done in the period, and still open with a due date in it ---- */
  const done = input.tasks.filter((t) => {
    const d = doneDayOf(t);
    return d !== null && inPeriod.has(d);
  });
  const openDue = input.tasks.filter((t) => t.status !== "done" && t.date !== "" && t.date >= period.from && t.date <= lastDay);
  const taskRows: TaskRow[] = [
    ...openDue.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((t): TaskRow => ({ id: t.id, title: t.title, state: "open", day: t.date })),
    ...done.sort((a, b) => (a.doneAt as string).localeCompare(b.doneAt as string)).reverse().map((t): TaskRow => ({ id: t.id, title: t.title, state: "done", day: doneDayOf(t) as string })),
  ];
  const recorded = input.tasks.map(doneDayOf).filter((d): d is string => d !== null).sort();

  /* ---- habits ---- */
  const habitRows: HabitRow[] = input.habits
    .map((h) => {
      const due = period.days.filter((k) => k <= today && habitDue(h, k, today));
      return { id: h.id, name: h.name, color: h.color, done: due.filter((k) => isDone(h, k)).length, total: due.length };
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.done / b.total - a.done / a.total || a.name.localeCompare(b.name, "vi"));

  /* ---- cards, by subject ---- */
  const bySubject = new Map<string, { n: number; right: number }>();
  for (const k of inPeriod) {
    for (const [subjectId, t] of Object.entries(input.log[learnKey(k)] ?? {})) {
      const cur = bySubject.get(subjectId) ?? { n: 0, right: 0 };
      bySubject.set(subjectId, { n: cur.n + t.n, right: cur.right + t.right });
    }
  }
  const learnRows: LearnRow[] = [...bySubject.entries()]
    .map(([subjectId, t]): LearnRow => {
      const s = subjects.find((x) => x.id === subjectId);
      return { subjectId, name: s?.name ?? "Không có môn", color: s?.color ?? null, ...t };
    })
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n);

  /* ---- focus: how many days reached the goal ---- */
  const focusRows: FocusRow[] = days.filter((d) => !d.future && d.focus > 0).map((d) => ({ key: d.key, minutes: d.focus, reachedGoal: d.focus >= input.focusGoal })).reverse();
  const goalDays = focusRows.filter((r) => r.reachedGoal).length;
  const someDays = focusRows.length - goalDays;

  const totals = totalsOf(days);
  return {
    period,
    previous,
    days,
    totals,
    tasks: {
      rows: taskRows,
      segments: [
        { id: "done", label: "Đã xong", value: done.length, tone: "good" },
        { id: "open", label: "Chưa xong", value: openDue.length, tone: "mid" },
      ],
    },
    habits: {
      rows: habitRows,
      segments: [
        { id: "done", label: "Đã làm", value: totals.habitsDone, tone: "good" },
        { id: "miss", label: "Bỏ lỡ", value: Math.max(0, totals.habitsDue - totals.habitsDone), tone: "bad" },
      ],
    },
    learn: {
      rows: learnRows,
      segments: [
        { id: "right", label: "Nhớ đúng", value: totals.right, tone: "good" },
        { id: "wrong", label: "Chưa nhớ", value: Math.max(0, totals.cards - totals.right), tone: "bad" },
      ],
    },
    focus: {
      rows: focusRows,
      segments: [
        { id: "goal", label: "Đạt mục tiêu", value: goalDays, tone: "good" },
        { id: "some", label: "Có tập trung", value: someDays, tone: "mid" },
        { id: "none", label: "Không tập trung", value: Math.max(0, elapsed - focusRows.length), tone: "plain" },
      ],
      goalDays,
    },
    tasksRecordedSince: recorded[0] ?? null,
    unrecordedDone: input.tasks.filter((t) => t.status === "done" && !t.doneAt).length,
  };
}

/* ---------- words ---------- */

export const durationText = (minutes: number): string => {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} phút`;
  const rest = m % 60;
  return rest ? `${Math.floor(m / 60)} giờ ${rest} phút` : `${Math.floor(m / 60)} giờ`;
};

export const percent = (ratio: number | null) => (ratio === null ? "–" : `${Math.round(ratio * 100)}%`);

/** "+3", "−2" or "" when equal: how a number moved since the period before. */
export function deltaText(now: number, before: number, unit = ""): string {
  const d = Math.round(now - before);
  if (d === 0) return "";
  return `${d > 0 ? "+" : "−"}${Math.abs(d)}${unit}`;
}

/** One sentence for the whole period; it only names what there is to say. */
export function reviewSentence(r: Review, name: string): string {
  const t = r.totals;
  const bits: string[] = [];
  if (t.tasksDone > 0) bits.push(`xong ${t.tasksDone} việc`);
  if (t.habitRate !== null && t.habitsDone > 0) bits.push(`giữ thói quen ${percent(t.habitRate)}`);
  if (t.cards > 0) bits.push(`ôn ${t.cards} thẻ, nhớ đúng ${percent(t.accuracy)}`);
  if (t.focus > 0) bits.push(`tập trung ${durationText(t.focus)}`);
  if (!bits.length) return r.period.current ? `Chưa có gì được ghi nhận ${name}. Khi có kết quả, bạn sẽ thấy hành trình của mình ở đây.` : `Không có gì được ghi nhận ${name}.`;
  const last = bits.pop() as string;
  const list = bits.length ? `${bits.join(", ")} và ${last}` : last;
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} bạn ${list}.`;
}
