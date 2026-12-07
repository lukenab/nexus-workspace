/**
 * How far ahead of the time of a task a reminder comes, as the person says it ("2 giờ", "1 ngày") and as it is kept (minutes). `Nhắc trước` in Cài đặt and `Nhắc` of a task
 * both take any whole number of minutes, hours or days up to a week (the server refuses more: `lib/api/task-schemas.ts`, `plan_tasks_remind_check`). Pure.
 */
export type SpanUnit = "minute" | "hour" | "day";

export const SPAN_UNITS: readonly SpanUnit[] = ["minute", "hour", "day"];
export const UNIT_MINUTES: Record<SpanUnit, number> = { minute: 1, hour: 60, day: 1440 };
export const UNIT_WORD: Record<SpanUnit, string> = { minute: "phút", hour: "giờ", day: "ngày" };
/** The number a unit starts from when it is chosen before any number was typed: 15 phút, 2 giờ, 1 ngày (a lead time that makes sense in that unit). */
export const UNIT_DEFAULT: Record<SpanUnit, number> = { minute: 15, hour: 2, day: 1 };
/** A week: the most a reminder can come ahead. */
export const REMIND_MAX_MIN = 10_080;

export const toMinutes = (n: number, unit: SpanUnit): number => n * UNIT_MINUTES[unit];

/** The number and the unit a count of minutes is said in: the biggest unit that divides it without a rest (90 is "90 phút", 120 is "2 giờ", 1440 is "1 ngày"). */
export function splitMinutes(minutes: number): { n: number; unit: SpanUnit } {
  if (minutes > 0 && minutes % UNIT_MINUTES.day === 0) return { n: minutes / UNIT_MINUTES.day, unit: "day" };
  if (minutes > 0 && minutes % UNIT_MINUTES.hour === 0) return { n: minutes / UNIT_MINUTES.hour, unit: "hour" };
  return { n: minutes, unit: "minute" };
}

/** "Đúng giờ" for 0, otherwise the span in words: "45 phút", "2 giờ", "1 ngày". */
export function spanText(minutes: number): string {
  if (minutes <= 0) return "Đúng giờ";
  const { n, unit } = splitMinutes(minutes);
  return `${n} ${UNIT_WORD[unit]}`;
}

/** What a task's reminder says in its menu: "Đúng giờ", "2 giờ trước". */
export const beforeText = (minutes: number): string => (minutes <= 0 ? "Đúng giờ" : `${spanText(minutes)} trước`);

export type SpanCheck = { ok: true; minutes: number } | { ok: false; error: "empty" | "whole" | "min" | "max" };

/** What was typed in the box (a whole number, at least 1) and the unit chosen, as minutes, or why it does not do. */
export function checkSpan(raw: string, unit: SpanUnit): SpanCheck {
  const text = raw.trim();
  if (text === "") return { ok: false, error: "empty" };
  if (!/^\d{1,6}$/.test(text)) return { ok: false, error: "whole" };
  const n = Number(text);
  if (n < 1) return { ok: false, error: "min" };
  const minutes = toMinutes(n, unit);
  return minutes > REMIND_MAX_MIN ? { ok: false, error: "max" } : { ok: true, minutes };
}

/** The most whole units of `unit` that fit in the limit: 10080 phút, 168 giờ, 7 ngày. */
export const maxOf = (unit: SpanUnit): number => Math.floor(REMIND_MAX_MIN / UNIT_MINUTES[unit]);

/** One step up (+1) or down (−1) from what is typed, kept between 1 and the most the unit allows; text that is not a whole number counts as 0, so up gives 1. Returns the new text. */
export function stepSpan(raw: string, unit: SpanUnit, dir: 1 | -1): string {
  const text = raw.trim();
  const n = /^\d{1,6}$/.test(text) ? Number(text) : 0;
  return String(Math.min(maxOf(unit), Math.max(1, n + dir)));
}
