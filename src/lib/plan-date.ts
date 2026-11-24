import type { PlanTask } from "@/types/nexus";

const pad = (n: number) => String(n).padStart(2, "0");

/** Local date as 'YYYY-MM-DD'. */
export const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Whole days from today to `ymd` (negative = past). */
export function dayDiff(ymd: string, now: Date): number {
  const target = new Date(`${ymd}T00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/** Not done and its date+time is in the past. */
export const isLate = (t: PlanTask, now: Date) =>
  t.status !== "done" && !!t.date && new Date(`${t.date}T${t.time || "23:59"}`) < now;

/** "Hôm nay · 16:00", "Ngày mai · 19:30", "Hôm qua · …", otherwise "dd/mm · HH:MM". */
export function formatWhen(t: PlanTask, now: Date): string {
  if (!t.date) return "Chưa đặt";
  const dd = dayDiff(t.date, now);
  const [, m, d] = t.date.split("-");
  const day = dd === 0 ? "Hôm nay" : dd === 1 ? "Ngày mai" : dd === -1 ? "Hôm qua" : `${d}/${m}`;
  return t.time ? `${day} · ${t.time}` : day;
}

/** Late first, then open by date/time ascending, then done. */
export function comparePlanTasks(a: PlanTask, b: PlanTask, now: Date): number {
  const key = (t: PlanTask) => (t.status === "done" ? "2" : isLate(t, now) ? "0" : "1") + (t.date || "9999") + (t.time || "");
  const ka = key(a);
  const kb = key(b);
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}
