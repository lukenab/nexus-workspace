import { addDaysYmd, addMonthsYmd, isLate, toYmd } from "@/lib/plan-date";
import { prioOf, statusOf } from "@/lib/plan-options";
import type { PlanTask } from "@/types/nexus";
import type { PrioOption, StatusOption } from "@/types/plan-options";

/**
 * The conditions of the "Lọc" button of Kế hoạch, as in Notion: each one is about a field of the task. A task has to meet all of them (different fields),
 * and a field with several values is met by any one of them (Môn is PMG201c or IELTS). One condition for each field: setting the field again replaces it.
 * Pure: the clock and the lists a task points into come in (`FilterContext`); `components/plan-table/filter-*.tsx` is the screen and `hooks/use-plan-view.ts` applies it.
 */

export type FilterField = "title" | "note" | "subject" | "status" | "prio" | "date" | "star" | "links" | "subs";

/** Hạn chót in words that follow the clock: days, weeks (Monday first) and months around today, those that are past, and no date. */
export type DatePreset = "today" | "tomorrow" | "thisWeek" | "nextWeek" | "lastWeek" | "thisMonth" | "nextMonth" | "lastMonth" | "late" | "none";
export type DateValue = { preset: DatePreset } | { from: string; to: string };

export type PlanCondition =
  /** Words the text has to contain (capitals and accents do not matter). */
  | { field: "title" | "note"; text: string }
  /** Ids; for Môn "" is Cá nhân. */
  | { field: "subject" | "status" | "prio"; ids: string[] }
  | { field: "date"; value: DateValue }
  /** Has it (true) or has not (false): starred, linked to a note, has subtasks. */
  | { field: "star" | "links" | "subs"; on: boolean };

export type FilterContext = {
  now: Date;
  /** The statuses and priorities the person made (a task shows the built-in one when its own is gone). */
  statuses: StatusOption[];
  prios: PrioOption[];
  /** The ids of the subjects that exist (a task whose subject is gone counts as Cá nhân). */
  subjectIds: ReadonlySet<string>;
};

/** Lower case, no accents, "đ" as "d". */
const fold = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");

/** Monday and Sunday of the week of `ymd`. */
export function weekOf(ymd: string): { from: string; to: string } {
  const dow = (new Date(`${ymd}T00:00`).getDay() + 6) % 7; // Monday = 0
  const from = addDaysYmd(ymd, -dow);
  return { from, to: addDaysYmd(from, 6) };
}

/** The first and last day of the month of `ymd`. */
export function monthOf(ymd: string): { from: string; to: string } {
  const first = `${ymd.slice(0, 7)}-01`;
  return { from: first, to: addDaysYmd(addMonthsYmd(first, 1), -1) };
}

/** The days a preset stands for (`null` for "late" and "none", which are not a span of days). */
export function presetSpan(preset: DatePreset, now: Date): { from: string; to: string } | null {
  const today = toYmd(now);
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "tomorrow": {
      const d = addDaysYmd(today, 1);
      return { from: d, to: d };
    }
    case "thisWeek":
      return weekOf(today);
    case "nextWeek":
      return weekOf(addDaysYmd(today, 7));
    case "lastWeek":
      return weekOf(addDaysYmd(today, -7));
    case "thisMonth":
      return monthOf(today);
    case "nextMonth":
      return monthOf(addMonthsYmd(`${today.slice(0, 7)}-01`, 1));
    case "lastMonth":
      return monthOf(addMonthsYmd(`${today.slice(0, 7)}-01`, -1));
    default:
      return null;
  }
}

function matchesDate(t: PlanTask, value: DateValue, now: Date): boolean {
  if ("from" in value) return t.date !== "" && t.date >= value.from && t.date <= value.to;
  if (value.preset === "none") return t.date === "";
  if (value.preset === "late") return isLate(t, now);
  const span = presetSpan(value.preset, now);
  return span !== null && t.date !== "" && t.date >= span.from && t.date <= span.to;
}

export function matchesCondition(t: PlanTask, c: PlanCondition, ctx: FilterContext): boolean {
  switch (c.field) {
    case "title":
      return fold(t.title).includes(fold(c.text.trim()));
    case "note":
      return fold(t.note).includes(fold(c.text.trim()));
    case "subject":
      return c.ids.includes(t.subjectId && ctx.subjectIds.has(t.subjectId) ? t.subjectId : "");
    case "status":
      return c.ids.includes(statusOf(t, ctx.statuses).id);
    case "prio":
      return c.ids.includes(prioOf(t, ctx.prios).id);
    case "date":
      return matchesDate(t, c.value, ctx.now);
    case "star":
      return t.star === c.on;
    case "links":
      return (t.links.length > 0) === c.on;
    case "subs":
      return (t.subs.length > 0) === c.on;
  }
}

/** The tasks that meet every condition. */
export const applyConditions = (tasks: PlanTask[], conditions: PlanCondition[], ctx: FilterContext): PlanTask[] =>
  conditions.length === 0 ? tasks : tasks.filter((t) => conditions.every((c) => matchesCondition(t, c, ctx)));

/** A condition that says nothing (no words, no value chosen) is not one: it is dropped. */
export function isEmptyCondition(c: PlanCondition): boolean {
  if (c.field === "title" || c.field === "note") return c.text.trim() === "";
  if (c.field === "subject" || c.field === "status" || c.field === "prio") return c.ids.length === 0;
  return false;
}

/** A condition of this field that asks for nothing yet (what a chip shows while its words or ticks are being taken away, so it stays until its editor is closed). */
export function emptyCondition(field: FilterField): PlanCondition {
  switch (field) {
    case "title":
    case "note":
      return { field, text: "" };
    case "subject":
    case "status":
    case "prio":
      return { field, ids: [] };
    case "date":
      return { field, value: { preset: "today" } };
    default:
      return { field, on: true };
  }
}

/** The list with this condition set (it takes the place of the one for its field, at the same position) or, when it says nothing, with that field taken out. */
export function withCondition(list: PlanCondition[], c: PlanCondition): PlanCondition[] {
  const at = list.findIndex((x) => x.field === c.field);
  if (isEmptyCondition(c)) return at < 0 ? list : list.filter((x) => x.field !== c.field);
  if (at < 0) return [...list, c];
  return list.map((x, i) => (i === at ? c : x));
}

export const withoutField = (list: PlanCondition[], field: FilterField): PlanCondition[] => list.filter((c) => c.field !== field);

/** The condition of a field, if there is one. */
export const conditionOf = <F extends FilterField>(list: PlanCondition[], field: F): Extract<PlanCondition, { field: F }> | undefined =>
  list.find((c): c is Extract<PlanCondition, { field: F }> => c.field === field);

/** "dd/mm" of a day. */
const dm = (ymd: string) => `${ymd.slice(8)}/${ymd.slice(5, 7)}`;

/** A day or a span of days in words for a chip: "05/12" or "05/12 – 10/12" (the year too when it is not the same one). */
export function spanText(from: string, to: string, now: Date): string {
  const year = String(now.getFullYear());
  const one = (d: string) => (d.slice(0, 4) === year ? dm(d) : `${dm(d)}/${d.slice(0, 4)}`);
  return from === to ? one(from) : `${one(from)} – ${one(to)}`;
}

/** The text of the chip of a condition: what it is about and what it asks for. `name` gives the name of an id (a subject, a status, a priority); `preset` the words of a preset. */
export function conditionChip(
  c: PlanCondition,
  words: { field: (f: FilterField) => string; name: (f: "subject" | "status" | "prio", id: string) => string; preset: (p: DatePreset) => string; yes: string; no: string },
  now: Date,
): { label: string; value: string } {
  const label = words.field(c.field);
  switch (c.field) {
    case "title":
    case "note":
      return { label, value: `“${c.text.trim()}”` };
    case "subject":
    case "status":
    case "prio": {
      const names = c.ids.map((id) => words.name(c.field as "subject" | "status" | "prio", id));
      return { label, value: names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} +${names.length - 2}` };
    }
    case "date":
      return { label, value: "from" in c.value ? spanText(c.value.from, c.value.to, now) : words.preset(c.value.preset) };
    default:
      return { label, value: c.on ? words.yes : words.no };
  }
}
