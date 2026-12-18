import { addDays } from "@/lib/streak";
import type { FocusSession, PlanTask } from "@/types/nexus";

/** Shortest stretch that is kept as a session: a pause and a resume a moment later are not two sessions. */
export const MIN_SESSION_SEC = 30;
/** How many days the browser keeps (and asks the server for). */
export const SESSION_DAYS = 120;

/** "25 phút", "1 giờ 25 phút", "2 giờ", "45 giây" (under a minute). */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} giây`;
  const m = Math.round(s / 60);
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${m} phút`;
  return rest === 0 ? `${h} giờ` : `${h} giờ ${rest} phút`;
}

/** The sessions of one task, newest first. */
export const sessionsOfTask = (sessions: FocusSession[], taskId: string): FocusSession[] =>
  sessions.filter((s) => s.taskId === taskId).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));

export const totalSeconds = (sessions: FocusSession[]): number => sessions.reduce((n, s) => n + s.seconds, 0);

/** The union of two lists by id (the first one wins for a session that is in both), oldest first, and only the last `days` days up to `today`. `gone` ids are left out. */
export function mergeSessions(a: FocusSession[], b: FocusSession[], today: string, days = SESSION_DAYS, gone: ReadonlySet<string> = new Set()): FocusSession[] {
  const first = addDays(today, -days);
  const byId = new Map<string, FocusSession>();
  for (const s of [...a, ...b]) if (!gone.has(s.id) && s.day > first && !byId.has(s.id)) byId.set(s.id, s);
  return [...byId.values()].sort((x, y) => (x.startedAt < y.startedAt ? -1 : x.startedAt > y.startedAt ? 1 : 0));
}

/** The tasks the timer can work on: the live ones that are not done, today's first, then the late ones, then the dated ones by date, then the rest; starred first inside each. */
export function focusCandidates(tasks: PlanTask[], today: string, limit = 60): PlanTask[] {
  const rank = (t: PlanTask) => (t.date === today ? 0 : t.date && t.date < today ? 1 : t.date ? 2 : 3);
  return tasks
    .filter((t) => !t.archivedAt && !t.deletedAt && t.status !== "done")
    .sort((a, b) => rank(a) - rank(b) || Number(b.star) - Number(a.star) || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) || a.title.localeCompare(b.title, "vi"))
    .slice(0, limit);
}

/** The stopwatch: "05:07", and "1:05:07" from an hour on. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (x: number) => String(x).padStart(2, "0");
  const h = Math.floor(s / 3600);
  return h > 0 ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}
