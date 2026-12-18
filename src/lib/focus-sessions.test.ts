import { describe, expect, it } from "vitest";
import { focusCandidates, formatClock, formatDuration, mergeSessions, sessionsOfTask, totalSeconds } from "@/lib/focus-sessions";
import type { FocusSession, PlanTask } from "@/types/nexus";

const s = (id: string, over: Partial<FocusSession> = {}): FocusSession => ({ id, taskId: null, title: "", subjectId: null, kind: "pomodoro", startedAt: "2026-12-17T08:00:00.000Z", seconds: 600, day: "2026-12-17", ...over });
const t = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: id, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });

describe("durations", () => {
  it("says seconds under a minute, minutes, then hours with the minutes left", () => {
    expect(formatDuration(45)).toBe("45 giây");
    expect(formatDuration(25 * 60)).toBe("25 phút");
    expect(formatDuration(60 * 60)).toBe("1 giờ");
    expect(formatDuration(85 * 60)).toBe("1 giờ 25 phút");
    expect(formatDuration(-5)).toBe("0 giây");
  });
  it("writes the stopwatch as mm:ss and h:mm:ss from an hour on", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(307)).toBe("05:07");
    expect(formatClock(3907)).toBe("1:05:07");
  });
});

describe("the sessions of a task", () => {
  it("lists a task's own, newest first, and adds them up", () => {
    const list = [s("a", { taskId: "T", startedAt: "2026-12-16T08:00:00.000Z", seconds: 300 }), s("b", { taskId: "T", startedAt: "2026-12-17T08:00:00.000Z", seconds: 900 }), s("c", { taskId: "U" }), s("d")];
    const mine = sessionsOfTask(list, "T");
    expect(mine.map((x) => x.id)).toEqual(["b", "a"]);
    expect(totalSeconds(mine)).toBe(1200);
  });
});

describe("merging the lists", () => {
  it("is the union by id, oldest first, the first list winning, and leaves out what is gone or older than the window", () => {
    const a = [s("1", { seconds: 100, startedAt: "2026-12-17T10:00:00.000Z" })];
    const b = [s("1", { seconds: 999 }), s("2", { startedAt: "2026-12-17T07:00:00.000Z" }), s("old", { day: "2026-01-01", startedAt: "2026-01-01T07:00:00.000Z" }), s("x")];
    const out = mergeSessions(a, b, "2026-12-18", 120, new Set(["x"]));
    expect(out.map((x) => x.id)).toEqual(["2", "1"]);
    expect(out.find((x) => x.id === "1")!.seconds).toBe(100);
  });
});

describe("the tasks the timer can work on", () => {
  it("leaves out what is done, put away or deleted, and puts today's first, then the late ones, then the dated ones, then the rest, starred first inside each", () => {
    const today = "2026-12-18";
    const list = [
      t("none"),
      t("later", { date: "2026-12-25" }),
      t("late", { date: "2026-12-10" }),
      t("today", { date: today }),
      t("todayStar", { date: today, star: true }),
      t("done", { date: today, status: "done" }),
      t("away", { date: today, archivedAt: "2026-12-01T00:00:00Z" }),
      t("gone", { date: today, deletedAt: "2026-12-01T00:00:00Z" }),
    ];
    expect(focusCandidates(list, today).map((x) => x.id)).toEqual(["todayStar", "today", "late", "later", "none"]);
  });
  it("shows at most `limit`", () => {
    expect(focusCandidates(Array.from({ length: 100 }, (_, i) => t(`t${i}`)), "2026-12-18", 10)).toHaveLength(10);
  });
});
