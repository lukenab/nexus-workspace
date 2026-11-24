import type { PlanTask } from "@/types/nexus";

const pad = (n: number) => String(n).padStart(2, "0");

/** Local date as 'YYYY-MM-DD'. */
export const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parseYmd = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** 'YYYY-MM-DD' shifted by `n` days (local time, DST-safe). */
export function addDaysYmd(ymd: string, n: number): string {
  const d = parseYmd(ymd);
  d.setDate(d.getDate() + n);
  return toYmd(d);
}

/** 'YYYY-MM-DD' shifted by `n` months, keeping the day when it exists (31 Jan + 1 month = 28/29 Feb). */
export function addMonthsYmd(ymd: string, n: number): string {
  const d = parseYmd(ymd);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return toYmd(d);
}

/** Weeks (Monday first) covering the month of `ymd`; days outside the month are included. */
export function monthWeeks(ymd: string): string[][] {
  const first = parseYmd(ymd);
  first.setDate(1);
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  const start = addDaysYmd(toYmd(first), -lead);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const weeks = Math.ceil((lead + daysInMonth) / 7);
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDaysYmd(start, w * 7 + d)));
}

/** Whole days from today to `ymd` (negative = past). */
export function dayDiff(ymd: string, now: Date): number {
  const target = new Date(`${ymd}T00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/** Not done and its date+time is in the past. */
export const isLate = (t: PlanTask, now: Date) =>
  t.status !== "done" && !!t.date && new Date(`${t.date}T${t.time || "23:59"}`) < now;

/** "Hôm nay · 16:00", "Ngày mai · 19:30", "Hôm qua · …", otherwise "dd/mm · HH:MM". Empty when there is no date. */
export function formatWhen(t: PlanTask, now: Date): string {
  if (!t.date) return "";
  const dd = dayDiff(t.date, now);
  const [, m, d] = t.date.split("-");
  const day = dd === 0 ? "Hôm nay" : dd === 1 ? "Ngày mai" : dd === -1 ? "Hôm qua" : `${d}/${m}`;
  return t.time ? `${day} · ${t.time}` : day;
}

/** Late first, then open by date/time ascending (no time = end of that day; no date = after all dated tasks), then done. */
export function comparePlanTasks(a: PlanTask, b: PlanTask, now: Date): number {
  const key = (t: PlanTask) =>
    (t.status === "done" ? "2" : isLate(t, now) ? "0" : "1") + (t.date || "9999-99-99") + (t.date ? t.time || "23:59" : "");
  const ka = key(a);
  const kb = key(b);
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}
