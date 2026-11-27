import { describe, expect, it } from "vitest";
import { buildReview, dayStat, deltaText, doneDayOf, durationText, periodLabel, periodName, periodOf, reviewSentence, shiftAnchor, totalsOf, type ReviewInput } from "@/lib/review";
import type { Habit } from "@/types/habits";
import type { PlanTask } from "@/types/nexus";

/** Wednesday 25 Nov 2026. */
const TODAY = "2026-11-25";
/** A learn day number (days since 1970) of a habit day key. */
const learnOf = (key: string) => String(Math.floor(Date.parse(`${key}T00:00:00Z`) / 86_400_000));

const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: `Việc ${id}`, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });
const doneAt = (id: string, iso: string, over: Partial<PlanTask> = {}) => task(id, { status: "done", doneAt: iso, ...over });
const habit = (id: string, over: Partial<Habit> = {}): Habit => ({ id, name: `Thói quen ${id}`, color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", log: {}, ...over });
const input = (over: Partial<ReviewInput> = {}): ReviewInput => ({ tasks: [], habits: [], log: {}, focus: {}, today: TODAY, focusGoal: 120, ...over });

describe("periods", () => {
  it("a day is itself, a week runs Monday to Sunday, a month is the calendar month", () => {
    expect(periodOf("day", "2026-11-24", TODAY)).toMatchObject({ from: "2026-11-24", to: "2026-11-24", current: false });
    const week = periodOf("week", "2026-11-25", TODAY);
    expect(week).toMatchObject({ from: "2026-11-23", to: "2026-11-29", current: true });
    expect(week.days).toHaveLength(7);
    const month = periodOf("month", "2026-02-10", TODAY);
    expect(month).toMatchObject({ from: "2026-02-01", to: "2026-02-28", current: false });
    expect(periodOf("month", "2028-02-10", TODAY).days).toHaveLength(29);
  });
  it("moves by whole periods, across months and years", () => {
    expect(shiftAnchor("day", "2026-12-01", -1)).toBe("2026-11-30");
    expect(shiftAnchor("week", "2026-11-25", -1)).toBe("2026-11-18");
    expect(shiftAnchor("month", "2026-01-15", -1)).toBe("2025-12-01");
    expect(shiftAnchor("month", "2026-11-25", 2)).toBe("2027-01-01");
    expect(shiftAnchor("month", "2026-11-25", 0)).toBe("2026-11-01");
  });
  it("labels and names them for a sentence", () => {
    expect(periodLabel(periodOf("week", TODAY, TODAY))).toBe("23 – 29 tháng 11");
    expect(periodLabel(periodOf("week", "2026-11-30", TODAY))).toBe("30/11 – 6/12");
    expect(periodLabel(periodOf("day", TODAY, TODAY))).toBe("Thứ tư, 25 tháng 11");
    expect(periodLabel(periodOf("month", TODAY, TODAY))).toBe("Tháng 11");
    expect(periodName(periodOf("day", TODAY, TODAY), TODAY)).toBe("hôm nay");
    expect(periodName(periodOf("day", "2026-11-24", TODAY), TODAY)).toBe("hôm qua");
    expect(periodName(periodOf("week", TODAY, TODAY), TODAY)).toBe("tuần này");
    expect(periodName(periodOf("week", "2026-11-18", TODAY), TODAY)).toBe("tuần trước");
    expect(periodName(periodOf("month", "2026-10-05", TODAY), TODAY)).toBe("tháng trước");
  });
});

describe("a day", () => {
  it("counts a task on the day it became Xong, the day starting at 04:00 in Saigon", () => {
    expect(doneDayOf(doneAt("a", "2026-11-25T05:00:00Z"))).toBe("2026-11-25");
    expect(doneDayOf(doneAt("b", "2026-11-25T20:30:00Z"))).toBe("2026-11-25"); // 03:30 on the 26th is still the 25th
    expect(doneDayOf(doneAt("c", "2026-11-25T21:30:00Z"))).toBe("2026-11-26");
    expect(doneDayOf(task("d", { status: "done" }))).toBeNull(); // finished before the time was recorded
    expect(doneDayOf(task("e", { doneAt: "2026-11-25T05:00:00Z" }))).toBeNull(); // not done any more
  });
  it("sums tasks, habits, cards and focus of the day", () => {
    const i = input({
      tasks: [doneAt("a", "2026-11-24T05:00:00Z"), doneAt("b", "2026-11-24T08:00:00Z"), doneAt("c", "2026-11-25T05:00:00Z")],
      habits: [habit("h1", { log: { "2026-11-24": 1 } }), habit("h2", { days: [0], log: { "2026-11-23": 1 } })],
      log: { [learnOf("2026-11-24")]: { s1: { n: 5, right: 4 }, "": { n: 3, right: 1 } } },
      focus: { "2026-11-24": 50 },
    });
    expect(dayStat(i, "2026-11-24")).toEqual({ key: "2026-11-24", future: false, tasksDone: 2, habitsDone: 1, habitsDue: 1, cards: 8, right: 5, focus: 50 });
  });
  it("counts a habit only on its days and only from its first recorded day; one with no record counts from today", () => {
    const i = input({ habits: [habit("h1", { log: { "2026-11-23": 1 } }), habit("h2")] });
    expect(dayStat(i, "2026-11-22").habitsDue).toBe(0);
    expect(dayStat(i, "2026-11-23").habitsDue).toBe(1);
    expect(dayStat(i, "2026-11-25").habitsDue).toBe(2);
  });
  it("has nothing for a day that has not come", () => {
    expect(dayStat(input({ habits: [habit("h")] }), "2026-11-26")).toMatchObject({ future: true, habitsDue: 0, tasksDone: 0 });
  });
});

describe("totals and what they are compared with", () => {
  const i = input({
    tasks: [doneAt("a", "2026-11-23T05:00:00Z"), doneAt("b", "2026-11-24T05:00:00Z"), doneAt("c", "2026-11-25T05:00:00Z"), doneAt("old", "2026-11-17T05:00:00Z")],
    habits: [habit("h", { log: { "2026-11-18": 1, "2026-11-23": 1, "2026-11-24": 1 } })],
    log: { [learnOf("2026-11-24")]: { "": { n: 10, right: 8 } } },
    focus: { "2026-11-23": 60, "2026-11-24": 130, "2026-11-19": 30 },
  });
  it("adds up the days that have passed and works out the rates", () => {
    const r = buildReview(i, periodOf("week", TODAY, TODAY), []);
    expect(r.totals).toMatchObject({ tasksDone: 3, habitsDone: 2, habitsDue: 3, cards: 10, right: 8, focus: 190, activeDays: 3 });
    expect(r.totals.habitRate).toBeCloseTo(2 / 3);
    expect(r.totals.accuracy).toBe(0.8);
  });
  it("compares the current week with the same number of days of the week before, not the whole week", () => {
    const r = buildReview(i, periodOf("week", TODAY, TODAY), []);
    // 3 days have passed: Mon 16 to Wed 18 of the week before (the task of the 17th counts, the focus of the 19th does not)
    expect(r.previous.tasksDone).toBe(1);
    expect(r.previous.focus).toBe(0);
    const earlier = buildReview(i, periodOf("week", "2026-11-18", TODAY), []);
    expect(earlier.totals).toMatchObject({ tasksDone: 1, focus: 30, habitsDone: 1 });
    expect(totalsOf([]).tasksDone).toBe(0);
  });
  it("lists the tasks done in the period, newest first, and the open ones due in it; one task is never listed twice", () => {
    const r = buildReview(
      input({ tasks: [doneAt("a", "2026-11-23T05:00:00Z", { date: "2026-11-23" }), doneAt("b", "2026-11-25T05:00:00Z"), task("c", { date: "2026-11-27" }), task("d", { date: "2026-12-30" }), task("e", { date: "2026-11-20" })] }),
      periodOf("week", TODAY, TODAY),
      [],
    );
    expect(r.tasks.rows.map((x) => `${x.id}:${x.state}`)).toEqual(["c:open", "b:done", "a:done"]);
    expect(r.tasks.segments.map((s) => s.value)).toEqual([2, 1]);
  });
  it("says since when finished tasks have a day", () => {
    expect(buildReview(i, periodOf("week", TODAY, TODAY), []).tasksRecordedSince).toBe("2026-11-17");
    expect(buildReview(input({ tasks: [task("x", { status: "done" })] }), periodOf("week", TODAY, TODAY), []).tasksRecordedSince).toBeNull();
  });
  it("ranks the habits by how often they were done, hiding the ones with no due day", () => {
    const r = buildReview(
      input({ habits: [habit("a", { log: { "2026-11-23": 1, "2026-11-24": 1, "2026-11-25": 1 } }), habit("b", { log: { "2026-11-23": 1 } }), habit("z", { days: [6] })] }),
      periodOf("week", TODAY, TODAY),
      [],
    );
    expect(r.habits.rows.map((x) => [x.id, x.done, x.total])).toEqual([["a", 3, 3], ["b", 1, 3]]);
  });
  it("lists cards by subject, with the name or 'Không có môn'", () => {
    const r = buildReview(input({ log: { [learnOf("2026-11-24")]: { s1: { n: 5, right: 4 }, "": { n: 7, right: 2 }, gone: { n: 1, right: 1 } } } }), periodOf("week", TODAY, TODAY), [{ id: "s1", name: "SWD392", color: "#1f6f78" }]);
    expect(r.learn.rows.map((x) => [x.name, x.n, x.right])).toEqual([["Không có môn", 7, 2], ["SWD392", 5, 4], ["Không có môn", 1, 1]]);
    expect(r.learn.segments.map((s) => s.value)).toEqual([7, 6]);
  });
  it("counts days that reached the goal, days with some focus and days with none", () => {
    const r = buildReview(i, periodOf("week", TODAY, TODAY), []);
    expect(r.focus.segments.map((s) => s.value)).toEqual([1, 1, 1]);
    expect(r.focus.rows.map((x) => x.key)).toEqual(["2026-11-24", "2026-11-23"]);
  });
});

describe("words", () => {
  it("formats durations and changes", () => {
    expect(durationText(45)).toBe("45 phút");
    expect(durationText(60)).toBe("1 giờ");
    expect(durationText(85)).toBe("1 giờ 25 phút");
    expect(deltaText(5, 2)).toBe("+3");
    expect(deltaText(1, 4, " phút")).toBe("−3 phút");
    expect(deltaText(2, 2)).toBe("");
  });
  it("says only what there is to say", () => {
    const week = periodOf("week", TODAY, TODAY);
    expect(reviewSentence(buildReview(input(), week, []), "tuần này")).toContain("Chưa có gì được ghi nhận tuần này");
    expect(reviewSentence(buildReview(input(), periodOf("week", "2026-11-18", TODAY), []), "tuần trước")).toBe("Không có gì được ghi nhận tuần trước.");
    const r = buildReview(input({ tasks: [doneAt("a", "2026-11-25T05:00:00Z")], focus: { [TODAY]: 90 } }), week, []);
    expect(reviewSentence(r, "tuần này")).toBe("Tuần này bạn xong 1 việc và tập trung 1 giờ 30 phút.");
  });
});
