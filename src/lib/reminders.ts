import { toYmd } from "@/lib/plan-date";
import type { PlanTask } from "@/types/nexus";

/**
 * Reminders for tasks, in the manner of Google Calendar but quiet: a task with a time reminds `before` minutes ahead of it (or as the task says), a task with only a date does not
 * remind on its own (the morning summary covers it) unless it says so. A reminder is shown in the bell from its moment until two hours after the time of the task, and it interrupts
 * (a toast, a sound, a notice of the system) at most once, only while it is fresh and never in the quiet hours; what was missed is told in one line, not one by one. Pure: the clock,
 * the tasks, the settings and what was already done come in; `components/providers/reminder-driver.tsx` does the interrupting and `hooks/use-notices.ts` shows them in the bell.
 */

/** A reminder is "live" (it may interrupt) this long after it is due; after that it is "missed". */
export const REMIND_LIVE_MIN = 10;
/** It leaves the bell this long after the time of the task. */
export const REMIND_EXPIRE_MIN = 120;
/** Reminders that fall due within this many minutes of one that interrupts are told in the same notice. */
export const REMIND_BUNDLE_MIN = 5;
/** "Nhắc lại sau": how long, and how many times at most for one reminder. */
export const REMIND_SNOOZE_MIN = 10;
export const REMIND_SNOOZE_MAX = 3;
/** The most notices of the system (the operating system's own) in a day; the bell and the toast go on after it. */
export const REMIND_OS_PER_DAY = 5;
/** The morning summary may interrupt for this long after its hour. */
export const DIGEST_LIVE_MIN = 60;

export type ReminderSettings = {
  /** Reminders on at all. */
  on: boolean;
  /** Minutes before the time of a task, for a task that does not say. */
  before: number;
  /** The hour a task with only a date (and a reminder of its own) is reminded at, and the hour of the morning summary: 'HH:MM'. */
  at: string;
  quietOn: boolean;
  quietFrom: string;
  quietTo: string;
  digestOn: boolean;
};

/** What was done about reminders, kept by the browser: when each interrupted, and until when each was put off and how many times. */
export type ReminderState = { fired: Record<string, number>; snoozedUntil: Record<string, number>; snoozes: Record<string, number> };

export type Reminder = {
  id: string;
  taskId: string;
  title: string;
  /** The moment of the task (ms); for a task with only a date, the hour of reminders on that day. */
  at: number;
  hasTime: boolean;
  /** Minutes before `at` it was asked for. */
  minutes: number;
  /** When it is due: its own moment, or the end of the last "Nhắc lại sau". */
  due: number;
  /** How many times it was put off. */
  snoozes: number;
};

const DAY = 86_400_000;
const minuteOfDay = (hhmm: string): number => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const atOf = (date: string, hhmm: string): number => new Date(`${date}T${hhmm}`).getTime();

/** Whether the clock is in the quiet hours (they may go over midnight: 22:00 to 07:00). The end is the first minute that is not quiet. */
export function inQuiet(now: Date, s: Pick<ReminderSettings, "quietOn" | "quietFrom" | "quietTo">): boolean {
  if (!s.quietOn) return false;
  const from = minuteOfDay(s.quietFrom);
  const to = minuteOfDay(s.quietTo);
  const at = now.getHours() * 60 + now.getMinutes();
  if (from === to) return false;
  return from < to ? at >= from && at < to : at >= from || at < to;
}

/** When a task wants to be reminded, or null (done tasks are left out by the caller): its moment, the minutes ahead, and the moment of the reminder. */
export function reminderOf(task: PlanTask, s: ReminderSettings): { at: number; minutes: number; hasTime: boolean; fire: number } | null {
  if (task.date === "") return null;
  const asked = task.remind ?? null;
  if (asked !== null && asked < 0) return null;
  const hasTime = task.time !== "";
  // a task with only a date is reminded of only when it says so (the morning summary covers the rest)
  if (!hasTime && asked === null) return null;
  const minutes = asked ?? s.before;
  const at = atOf(task.date, hasTime ? task.time : s.at);
  if (Number.isNaN(at)) return null;
  return { at, minutes, hasTime, fire: at - minutes * 60_000 };
}

const idOf = (task: PlanTask, hasTime: boolean, minutes: number) => `rem:${task.id}:${task.date}T${hasTime ? task.time : "-"}:${minutes}`;

/** The reminders that are showing now: their moment has come, the task is not over for two hours, and they were not put off. Soonest task first. */
export function activeReminders(tasks: PlanTask[], now: Date, s: ReminderSettings, state: Pick<ReminderState, "snoozedUntil" | "snoozes">): Reminder[] {
  if (!s.on) return [];
  const t = now.getTime();
  const out: Reminder[] = [];
  for (const task of tasks) {
    if (task.status === "done") continue;
    const r = reminderOf(task, s);
    if (!r || r.fire > t || t >= r.at + REMIND_EXPIRE_MIN * 60_000) continue;
    const id = idOf(task, r.hasTime, r.minutes);
    const until = state.snoozedUntil[id] ?? 0;
    if (until > t) continue;
    out.push({ id, taskId: task.id, title: task.title, at: r.at, hasTime: r.hasTime, minutes: r.minutes, due: Math.max(r.fire, until), snoozes: state.snoozes[id] ?? 0 });
  }
  return out.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

/** The reminders that will be due within the next few minutes (not showing yet): they ride along with one that interrupts. */
function comingSoon(tasks: PlanTask[], now: Date, s: ReminderSettings, state: Pick<ReminderState, "snoozedUntil" | "snoozes">): Reminder[] {
  if (!s.on) return [];
  const t = now.getTime();
  const out: Reminder[] = [];
  for (const task of tasks) {
    if (task.status === "done") continue;
    const r = reminderOf(task, s);
    if (!r) continue;
    const id = idOf(task, r.hasTime, r.minutes);
    const due = Math.max(r.fire, state.snoozedUntil[id] ?? 0);
    if (due > t && due <= t + REMIND_BUNDLE_MIN * 60_000 && t < r.at + REMIND_EXPIRE_MIN * 60_000) out.push({ id, taskId: task.id, title: task.title, at: r.at, hasTime: r.hasTime, minutes: r.minutes, due, snoozes: state.snoozes[id] ?? 0 });
  }
  return out;
}

/**
 * What may interrupt now: `live` are fresh reminders (due in the last few minutes, never told before) together with the ones due in the next five minutes, to be told in one notice
 * and marked as told; `missed` are the ones that came due while nobody was looking (the app was closed, or it was the quiet hours), to be told in one line. Nothing at all in the quiet hours.
 */
export function toInterrupt(tasks: PlanTask[], now: Date, s: ReminderSettings, state: ReminderState): { live: Reminder[]; missed: Reminder[] } {
  if (!s.on || inQuiet(now, s)) return { live: [], missed: [] };
  const t = now.getTime();
  const fresh = (r: Reminder) => !((state.fired[r.id] ?? 0) >= r.due);
  const active = activeReminders(tasks, now, s, state).filter(fresh);
  const live = active.filter((r) => t - r.due <= REMIND_LIVE_MIN * 60_000);
  const missed = active.filter((r) => t - r.due > REMIND_LIVE_MIN * 60_000);
  const ride = live.length > 0 ? comingSoon(tasks, now, s, state).filter(fresh) : [];
  return { live: [...live, ...ride], missed };
}

/** The ids and times to remember after telling these (so none is told again). */
export const toldAt = (list: Reminder[], now: number): Record<string, number> => Object.fromEntries(list.map((r) => [r.id, Math.max(now, r.due)]));

const clock = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const span = (minutes: number) => {
  if (minutes < 60) return `${minutes} phút`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`;
};

/** How far the task is, in words: "còn 12 phút", "đã đến giờ", "trễ 20 phút", or the day when it is far. */
export function whenText(r: Pick<Reminder, "at" | "hasTime">, now: Date): string {
  const left = Math.round((r.at - now.getTime()) / 60_000);
  if (left >= 24 * 60) {
    const days = Math.round((new Date(toYmd(new Date(r.at))).getTime() - new Date(toYmd(now)).getTime()) / DAY);
    return days === 1 ? "ngày mai" : `còn ${days} ngày`;
  }
  if (left > 0) return `còn ${span(left)}`;
  if (left > -5) return "đã đến giờ";
  return `trễ ${span(-left)}`;
}

/** The line of a reminder in the bell and in a notice. */
export const reminderTitle = (r: Reminder, now: Date): string => {
  const name = `“${r.title || "Việc chưa đặt tên"}”`;
  return r.hasTime ? `${name} lúc ${clock(r.at)} · ${whenText(r, now)}` : `${name} · ${whenText(r, now)}`;
};

/** The text of one notice for the reminders that interrupt now (one reminder: its line; several: how many, with the first two). */
export function interruptText(list: Reminder[], now: Date): { title: string; body: string } {
  if (list.length === 1) return { title: reminderTitle(list[0], now), body: "" };
  const names = list.slice(0, 2).map((r) => `“${r.title || "Việc chưa đặt tên"}”`);
  return { title: `${list.length} việc sắp đến giờ`, body: `${names.join(", ")}${list.length > 2 ? ` và ${list.length - 2} việc khác` : ""}` };
}

/** The morning summary: whether it may interrupt now (once a day, from its hour for an hour, outside the quiet hours, when there is something to do) and what it says. */
export function digestNow(now: Date, s: ReminderSettings, counts: { today: number; overdue: number }, firedToday: boolean): { title: string; body: string } | null {
  if (!s.on || !s.digestOn || firedToday || counts.today + counts.overdue === 0 || inQuiet(now, s)) return null;
  const from = minuteOfDay(s.at);
  const at = now.getHours() * 60 + now.getMinutes();
  if (at < from || at - from > DIGEST_LIVE_MIN) return null;
  const parts = [counts.today > 0 ? `${counts.today} việc đến hạn hôm nay` : "", counts.overdue > 0 ? `${counts.overdue} việc quá hạn` : ""].filter(Boolean);
  return { title: "Tóm tắt hôm nay", body: parts.join(" · ") };
}
