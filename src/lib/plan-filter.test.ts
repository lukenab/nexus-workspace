import { describe, expect, it } from "vitest";
import {
  applyConditions,
  conditionChip,
  conditionOf,
  emptyCondition,
  matchesCondition,
  monthOf,
  presetSpan,
  spanText,
  weekOf,
  withCondition,
  withoutField,
  type FilterContext,
  type PlanCondition,
} from "@/lib/plan-filter";
import type { PlanTask } from "@/types/nexus";

// Monday 7 December 2026, 10:00
const NOW = new Date(2026, 11, 7, 10, 0);
const ctx: FilterContext = {
  now: NOW,
  statuses: [{ id: "review", name: "Chờ duyệt", color: "blue", group: "doing" }],
  prios: [{ id: "urgent", name: "Gấp", color: "red" }],
  subjectIds: new Set(["pmg", "ielts"]),
};

const task = (over: Partial<PlanTask> = {}): PlanTask => ({
  id: "t",
  title: "Học Lí Thuyết",
  subjectId: null,
  status: "todo",
  prio: "mid",
  date: "2026-12-07",
  time: "20:00",
  note: "",
  star: false,
  subs: [],
  links: [],
  ...over,
});
const dated = (date: string, over: Partial<PlanTask> = {}) => task({ date, ...over });

describe("weeks and months", () => {
  it("a week runs Monday to Sunday", () => {
    expect(weekOf("2026-12-07")).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(weekOf("2026-12-13")).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(weekOf("2026-12-09")).toEqual({ from: "2026-12-07", to: "2026-12-13" });
  });
  it("a week can cross a month and a year", () => {
    expect(weekOf("2026-12-31")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });
  it("a month is its first and last day, February included", () => {
    expect(monthOf("2026-12-15")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(monthOf("2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });
  it("presets follow the clock", () => {
    expect(presetSpan("today", NOW)).toEqual({ from: "2026-12-07", to: "2026-12-07" });
    expect(presetSpan("tomorrow", NOW)).toEqual({ from: "2026-12-08", to: "2026-12-08" });
    expect(presetSpan("thisWeek", NOW)).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(presetSpan("nextWeek", NOW)).toEqual({ from: "2026-12-14", to: "2026-12-20" });
    expect(presetSpan("lastWeek", NOW)).toEqual({ from: "2026-11-30", to: "2026-12-06" });
    expect(presetSpan("thisMonth", NOW)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(presetSpan("nextMonth", NOW)).toEqual({ from: "2027-01-01", to: "2027-01-31" });
    expect(presetSpan("lastMonth", NOW)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(presetSpan("late", NOW)).toBeNull();
    expect(presetSpan("none", NOW)).toBeNull();
  });
});

describe("Hạn chót", () => {
  const on = (value: Extract<PlanCondition, { field: "date" }>["value"], t: PlanTask) => matchesCondition(t, { field: "date", value }, ctx);
  it("this week takes Monday to Sunday and leaves the days around it", () => {
    expect(on({ preset: "thisWeek" }, dated("2026-12-06"))).toBe(false);
    expect(on({ preset: "thisWeek" }, dated("2026-12-07"))).toBe(true);
    expect(on({ preset: "thisWeek" }, dated("2026-12-13"))).toBe(true);
    expect(on({ preset: "thisWeek" }, dated("2026-12-14"))).toBe(false);
  });
  it("this month, last month, next month", () => {
    expect(on({ preset: "thisMonth" }, dated("2026-12-31"))).toBe(true);
    expect(on({ preset: "thisMonth" }, dated("2027-01-01"))).toBe(false);
    expect(on({ preset: "lastMonth" }, dated("2026-11-30"))).toBe(true);
    expect(on({ preset: "nextMonth" }, dated("2027-01-15"))).toBe(true);
  });
  it("a task with no date is in no span, and is the only one for 'none'", () => {
    expect(on({ preset: "thisWeek" }, dated(""))).toBe(false);
    expect(on({ from: "2020-01-01", to: "2030-01-01" }, dated(""))).toBe(false);
    expect(on({ preset: "none" }, dated(""))).toBe(true);
    expect(on({ preset: "none" }, dated("2026-12-07"))).toBe(false);
  });
  it("late is a task that is not done and is past its time", () => {
    expect(on({ preset: "late" }, dated("2026-12-07", { time: "09:00" }))).toBe(true);
    expect(on({ preset: "late" }, dated("2026-12-07", { time: "20:00" }))).toBe(false);
    expect(on({ preset: "late" }, dated("2026-12-01", { status: "done" }))).toBe(false);
  });
  it("a range takes both ends", () => {
    expect(on({ from: "2026-12-05", to: "2026-12-10" }, dated("2026-12-05"))).toBe(true);
    expect(on({ from: "2026-12-05", to: "2026-12-10" }, dated("2026-12-10"))).toBe(true);
    expect(on({ from: "2026-12-05", to: "2026-12-10" }, dated("2026-12-11"))).toBe(false);
  });
});

describe("the other fields", () => {
  const m = (c: PlanCondition, t: PlanTask) => matchesCondition(t, c, ctx);
  it("words ignore capitals and accents", () => {
    expect(m({ field: "title", text: "li thuyet" }, task())).toBe(true);
    expect(m({ field: "title", text: "  LÍ  " }, task())).toBe(true);
    expect(m({ field: "title", text: "toán" }, task())).toBe(false);
    expect(m({ field: "note", text: "đề" }, task({ note: "Làm de FE" }))).toBe(true);
    expect(m({ field: "note", text: "fe" }, task({ title: "fe" }))).toBe(false);
  });
  it("Môn: any of the ids, '' is Cá nhân, and a task whose subject is gone is Cá nhân", () => {
    expect(m({ field: "subject", ids: ["pmg", "ielts"] }, task({ subjectId: "ielts" }))).toBe(true);
    expect(m({ field: "subject", ids: ["pmg"] }, task({ subjectId: "ielts" }))).toBe(false);
    expect(m({ field: "subject", ids: [""] }, task({ subjectId: null }))).toBe(true);
    expect(m({ field: "subject", ids: [""] }, task({ subjectId: "deleted" }))).toBe(true);
    expect(m({ field: "subject", ids: ["deleted"] }, task({ subjectId: "deleted" }))).toBe(false);
  });
  it("Trạng thái: the built-in status of the group, or the one the person made", () => {
    expect(m({ field: "status", ids: ["todo"] }, task())).toBe(true);
    expect(m({ field: "status", ids: ["review"] }, task({ status: "doing", statusKey: "review" }))).toBe(true);
    expect(m({ field: "status", ids: ["doing"] }, task({ status: "doing", statusKey: "review" }))).toBe(false);
    // its own status no longer matches its group (or is gone): it shows the built-in one
    expect(m({ field: "status", ids: ["doing"] }, task({ status: "doing", statusKey: "gone" }))).toBe(true);
  });
  it("Ưu tiên likewise", () => {
    expect(m({ field: "prio", ids: ["mid", "high"] }, task())).toBe(true);
    expect(m({ field: "prio", ids: ["urgent"] }, task({ prioKey: "urgent" }))).toBe(true);
    expect(m({ field: "prio", ids: ["low"] }, task({ prioKey: "urgent" }))).toBe(false);
  });
  it("star, linked notes and subtasks: has it, or has not", () => {
    expect(m({ field: "star", on: true }, task({ star: true }))).toBe(true);
    expect(m({ field: "star", on: false }, task({ star: true }))).toBe(false);
    expect(m({ field: "links", on: true }, task({ links: ["n1"] }))).toBe(true);
    expect(m({ field: "links", on: false }, task())).toBe(true);
    expect(m({ field: "subs", on: true }, task({ subs: [{ t: "a", done: false }] }))).toBe(true);
    expect(m({ field: "subs", on: true }, task())).toBe(false);
  });
});

describe("applyConditions", () => {
  const list = [
    task({ id: "a", subjectId: "pmg", date: "2026-12-08" }),
    task({ id: "b", subjectId: "ielts", date: "2026-12-09" }),
    task({ id: "c", subjectId: "pmg", date: "2026-12-30" }),
    task({ id: "d", subjectId: "pmg", date: "" }),
  ];
  const ids = (cs: PlanCondition[]) => applyConditions(list, cs, ctx).map((t) => t.id);
  it("no conditions leave everything", () => {
    expect(ids([])).toEqual(["a", "b", "c", "d"]);
  });
  it("different fields must all be met, several values of one are any", () => {
    expect(ids([{ field: "subject", ids: ["pmg"] }, { field: "date", value: { preset: "thisWeek" } }])).toEqual(["a"]);
    expect(ids([{ field: "subject", ids: ["pmg", "ielts"] }, { field: "date", value: { preset: "thisMonth" } }])).toEqual(["a", "b", "c"]);
  });
});

describe("the list of conditions", () => {
  const sub: PlanCondition = { field: "subject", ids: ["pmg"] };
  const date: PlanCondition = { field: "date", value: { preset: "thisWeek" } };
  it("setting a field again replaces it where it was", () => {
    const next = withCondition([sub, date], { field: "subject", ids: ["ielts"] });
    expect(next).toEqual([{ field: "subject", ids: ["ielts"] }, date]);
  });
  it("a new field goes to the end", () => {
    expect(withCondition([sub], date)).toEqual([sub, date]);
  });
  it("a condition that asks for nothing takes its field out, or changes nothing when there was none", () => {
    expect(withCondition([sub, date], { field: "subject", ids: [] })).toEqual([date]);
    expect(withCondition([sub, date], { field: "title", text: "  " })).toEqual([sub, date]);
    const same = [date];
    expect(withCondition(same, { field: "note", text: "" })).toBe(same);
  });
  it("withoutField and conditionOf", () => {
    expect(withoutField([sub, date], "date")).toEqual([sub]);
    expect(conditionOf([sub, date], "date")).toEqual(date);
    expect(conditionOf([sub], "date")).toBeUndefined();
  });
  it("emptyCondition asks for nothing in the fields that can be empty", () => {
    expect(withCondition([], emptyCondition("title"))).toEqual([]);
    expect(withCondition([], emptyCondition("status"))).toEqual([]);
  });
});

describe("chips", () => {
  const words = {
    field: (f: string) => ({ title: "Tên việc", subject: "Môn", date: "Hạn chót", star: "Quan trọng", status: "Trạng thái", prio: "Ưu tiên", note: "Mô tả", links: "Ghi chú liên kết", subs: "Việc con" })[f] ?? f,
    name: (_f: "subject" | "status" | "prio", id: string) => (id === "" ? "Cá nhân" : id.toUpperCase()),
    preset: (p: string) => (p === "thisWeek" ? "Tuần này" : p),
    yes: "Có",
    no: "Không",
  };
  const chip = (c: PlanCondition) => conditionChip(c, words as never, NOW);
  it("tells the field and what it asks for", () => {
    expect(chip({ field: "title", text: " abc " })).toEqual({ label: "Tên việc", value: "“abc”" });
    expect(chip({ field: "subject", ids: ["pmg", ""] })).toEqual({ label: "Môn", value: "PMG, Cá nhân" });
    expect(chip({ field: "subject", ids: ["a", "b", "c", "d"] })).toEqual({ label: "Môn", value: "A, B +2" });
    expect(chip({ field: "date", value: { preset: "thisWeek" } })).toEqual({ label: "Hạn chót", value: "Tuần này" });
    expect(chip({ field: "star", on: false })).toEqual({ label: "Quan trọng", value: "Không" });
  });
  it("a span of days: the year only when it is not this one", () => {
    expect(spanText("2026-12-05", "2026-12-05", NOW)).toBe("05/12");
    expect(spanText("2026-12-05", "2026-12-10", NOW)).toBe("05/12 – 10/12");
    expect(spanText("2026-12-28", "2027-01-03", NOW)).toBe("28/12 – 03/01/2027");
  });
});
