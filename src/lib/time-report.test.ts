import { describe, expect, it } from "vitest";
import { buildTimeReport, NO_SUBJECT_NAME, NO_TASK_KEY, NO_TASK_TITLE } from "@/lib/time-report";
import type { FocusSession, PlanTask } from "@/types/nexus";

const T1 = "11111111-1111-4111-8111-111111111111";
const T2 = "22222222-2222-4222-8222-222222222222";
const S1 = "33333333-3333-4333-8333-333333333333";
const sess = (id: string, over: Partial<FocusSession> = {}): FocusSession => ({ id, taskId: null, title: "", subjectId: null, kind: "pomodoro", startedAt: "2026-12-17T08:00:00.000Z", seconds: 600, day: "2026-12-17", ...over });
const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: id === T1 ? "Báo cáo" : "Ôn thi", subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });
const period = { from: "2026-12-14", to: "2026-12-20" };
const subjects = [{ id: S1, name: "Toán", color: "#336699" }];
const utcHour = (iso: string) => new Date(iso).getUTCHours();

describe("the time report of a period", () => {
  it("is empty when there is nothing", () => {
    const r = buildTimeReport([], period, [], subjects, { hourOf: utcHour });
    expect(r).toMatchObject({ totalSeconds: 0, sessions: 0, withTaskSeconds: 0, byTask: [], bySubject: [], bestHour: null });
    expect(r.estimates).toEqual({ tasks: 0, spentSeconds: 0, estimatedSeconds: 0, ratio: null });
  });
  it("counts only the sessions of the period, and adds up by task, the biggest first, with the ones with no task apart", () => {
    const list = [
      sess("a", { taskId: T1, seconds: 1500 }),
      sess("b", { taskId: T1, seconds: 900, day: "2026-12-18" }),
      sess("c", { taskId: T2, seconds: 3000 }),
      sess("d", { seconds: 300 }),
      sess("old", { taskId: T1, seconds: 9999, day: "2026-12-01" }),
    ];
    const r = buildTimeReport(list, period, [task(T1), task(T2)], subjects, { hourOf: utcHour });
    expect(r.totalSeconds).toBe(1500 + 900 + 3000 + 300);
    expect(r.sessions).toBe(4);
    expect(r.withTaskSeconds).toBe(5400);
    expect(r.byTask.map((x) => [x.key, x.seconds, x.sessions])).toEqual([[T2, 3000, 1], [T1, 2400, 2], [NO_TASK_KEY, 300, 1]]);
    expect(r.byTask[2].title).toBe(NO_TASK_TITLE);
    // what is compared with an estimate is everything counted for the task, not just this period
    expect(r.byTask.find((x) => x.key === T1)!.totalSeconds).toBe(1500 + 900 + 9999);
  });
  it("names a task that is gone as it was named when the time was counted, and keeps its subject", () => {
    const r = buildTimeReport([sess("a", { taskId: T1, title: "Việc cũ", subjectId: S1, seconds: 600 })], period, [], subjects, { hourOf: utcHour });
    expect(r.byTask[0]).toMatchObject({ title: "Việc cũ", estimateMin: null });
    expect(r.bySubject[0]).toMatchObject({ subjectId: S1, name: "Toán", seconds: 600 });
  });
  it("follows the subject a task has now, and calls no subject Cá nhân", () => {
    const list = [sess("a", { taskId: T1, subjectId: null, seconds: 600 }), sess("b", { taskId: T2, seconds: 300 })];
    const r = buildTimeReport(list, period, [task(T1, { subjectId: S1 }), task(T2)], subjects, { hourOf: utcHour });
    expect(r.bySubject.map((x) => [x.name, x.seconds])).toEqual([["Toán", 600], [NO_SUBJECT_NAME, 300]]);
  });
  it("puts the time in the hour it began and finds the two hours in a row with the most", () => {
    const list = [
      sess("a", { startedAt: "2026-12-15T09:00:00.000Z", seconds: 1500 }),
      sess("b", { startedAt: "2026-12-16T10:30:00.000Z", seconds: 1500 }),
      sess("c", { startedAt: "2026-12-16T15:00:00.000Z", seconds: 1000 }),
    ];
    const r = buildTimeReport(list, period, [], subjects, { hourOf: utcHour });
    expect(r.byHour[9]).toBe(1500);
    expect(r.byHour[10]).toBe(1500);
    expect(r.byHour[15]).toBe(1000);
    expect(r.bestHour).toBe(9);
  });
  it("compares the time with the estimate only for tasks finished in the period that have an estimate", () => {
    const list = [sess("a", { taskId: T1, seconds: 5400 }), sess("b", { taskId: T2, seconds: 600 })];
    const tasks = [
      task(T1, { status: "done", doneAt: "2026-12-18T10:00:00.000Z", estimate: 60 }), // 90 min for 60
      task(T2, { status: "done", doneAt: "2026-11-01T10:00:00.000Z", estimate: 10 }), // finished before the period
    ];
    const r = buildTimeReport(list, period, tasks, subjects, { hourOf: utcHour });
    expect(r.estimates).toEqual({ tasks: 1, spentSeconds: 5400, estimatedSeconds: 3600, ratio: 1.5 });
  });
  it("a task with an estimate that is not done yet is not compared", () => {
    const r = buildTimeReport([sess("a", { taskId: T1 })], period, [task(T1, { estimate: 30 })], subjects, { hourOf: utcHour });
    expect(r.estimates.tasks).toBe(0);
    expect(r.estimates.ratio).toBeNull();
    expect(r.byTask[0].estimateMin).toBe(30);
  });
});
