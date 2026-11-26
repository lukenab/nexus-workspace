import { describe, expect, it } from "vitest";
import { groupTodayTasks, todayLeft } from "@/lib/today";
import type { PlanStatus, PlanTask } from "@/types/nexus";

const NOW = new Date(2026, 10, 25, 9, 24); // Wed 25 Nov 2026, 09:24 (local)

const task = (id: string, date: string, time: string, status: PlanStatus = "todo"): PlanTask => ({
  id,
  title: id,
  subjectId: null,
  status,
  prio: "mid",
  date,
  time,
  note: "",
  star: false,
  subs: [],
  links: [],
});

const ids = (list: PlanTask[]) => list.map((t) => t.id);

describe("groupTodayTasks", () => {
  it("splits overdue, today and the next 7 days", () => {
    const tasks = [
      task("old", "2026-11-22", "18:00"),
      task("yesterday", "2026-11-24", "20:00"),
      task("now", "2026-11-25", "16:00"),
      task("tomorrow", "2026-11-26", "10:00"),
      task("d7", "2026-12-02", "10:00"), // today + 7
      task("d8", "2026-12-03", "10:00"), // out of range
    ];
    const g = groupTodayTasks(tasks, NOW);
    expect(ids(g.over)).toEqual(["old", "yesterday"]);
    expect(ids(g.today)).toEqual(["now"]);
    expect(ids(g.soon)).toEqual(["tomorrow", "d7"]);
  });

  it("overdue shows only open tasks; done ones stay in today and soon, in deadline order", () => {
    const tasks = [
      task("done-old", "2026-11-20", "09:00", "done"),
      task("open-old", "2026-11-23", "09:00"),
      task("done-today", "2026-11-25", "07:30", "done"),
      task("open-today", "2026-11-25", "14:00"),
      task("done-soon", "2026-11-27", "09:00", "done"),
    ];
    const g = groupTodayTasks(tasks, NOW);
    expect(ids(g.over)).toEqual(["open-old"]);
    expect(ids(g.today)).toEqual(["done-today", "open-today"]);
    expect(ids(g.soon)).toEqual(["done-soon"]);
  });

  it("sorts by time; a task with no time goes last in its day; no date is not shown", () => {
    const tasks = [
      task("all-day", "2026-11-25", ""),
      task("late", "2026-11-25", "21:00"),
      task("early", "2026-11-25", "07:30"),
      task("nodate", "", ""),
    ];
    const g = groupTodayTasks(tasks, NOW);
    expect(ids(g.today)).toEqual(["early", "late", "all-day"]);
    expect([...g.over, ...g.today, ...g.soon].some((t) => t.id === "nodate")).toBe(false);
  });

  it("an open task earlier today (time already passed) stays in Hôm nay, not in Quá hạn", () => {
    const g = groupTodayTasks([task("morning", "2026-11-25", "07:30")], NOW);
    expect(ids(g.today)).toEqual(["morning"]);
    expect(g.over).toEqual([]);
  });

  it("follows the calendar day of the visitor (late evening is still today)", () => {
    const g = groupTodayTasks([task("t", "2026-11-25", "23:30")], new Date(2026, 10, 25, 23, 59));
    expect(ids(g.today)).toEqual(["t"]);
  });
});

describe("todayLeft", () => {
  it("counts open tasks due today plus overdue ones", () => {
    const tasks = [
      task("over", "2026-11-23", "10:00"),
      task("today-open", "2026-11-25", "16:00"),
      task("today-doing", "2026-11-25", "17:00", "doing"),
      task("today-done", "2026-11-25", "07:30", "done"),
      task("over-done", "2026-11-20", "10:00", "done"),
      task("soon", "2026-11-26", "10:00"),
      task("nodate", "", ""),
    ];
    expect(todayLeft(tasks, NOW)).toBe(3);
  });

  it("is 0 with nothing to do", () => {
    expect(todayLeft([], NOW)).toBe(0);
  });
});
