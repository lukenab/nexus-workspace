import { describe, expect, it } from "vitest";
import { buildNotices, unreadActions, unreadAll, visibleNotices, type NoticeInput } from "@/lib/notifications";
import type { PlanTask } from "@/types/nexus";

const at = (h: number, m = 0, day = 25) => new Date(2026, 10, day, h, m);
const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: `Việc ${id}`, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });
const base = (over: Partial<NoticeInput> = {}): NoticeInput => ({
  now: at(10),
  today: "2026-11-25",
  tasks: [],
  streak: { count: 0, lastCountedDay: null, pending: false, restoresLeft: 3 },
  habits: { done: 0, total: 0 },
  dueCards: 0,
  focusMinutes: 0,
  focusGoal: 120,
  summaries: { yesterday: null, yesterdayKey: "2026-11-24", week: null },
  system: { unsynced: false, gmailWaiting: 0, storageBytes: 0 },
  ...over,
});
const ids = (i: NoticeInput) => buildNotices(i).map((n) => n.id);

describe("an ordinary quiet day", () => {
  it("has nothing to say", () => {
    expect(buildNotices(base())).toEqual([]);
  });
});

describe("Việc", () => {
  it("counts overdue tasks and names the oldest, and tasks due today, ignoring done and undated ones", () => {
    const tasks = [task("a", { date: "2026-11-20" }), task("b", { date: "2026-11-23" }), task("c", { date: "2026-11-25" }), task("d", { date: "2026-11-25", status: "done" }), task("e"), task("f", { date: "2026-11-30" })];
    const n = buildNotices(base({ tasks }));
    expect(n.find((x) => x.id === "overdue:2026-11-25")).toMatchObject({ title: "2 việc quá hạn", body: "Cũ nhất: “Việc a”.", tier: "action", href: "/plan" });
    expect(n.find((x) => x.id === "due-today:2026-11-25")).toMatchObject({ title: "1 việc đến hạn hôm nay" });
  });
  it("shows the reminders that are showing, one line each, with the task to open and whether it may be put off again", () => {
    const reminders = [
      { id: "rem:a:2026-11-25T10:30:15", taskId: "a", title: "Việc a", at: new Date(2026, 10, 25, 10, 30).getTime(), hasTime: true, minutes: 15, due: new Date(2026, 10, 25, 10, 15).getTime(), snoozes: 0 },
      { id: "rem:b:2026-11-25T10:20:15", taskId: "b", title: "Việc b", at: new Date(2026, 10, 25, 10, 20).getTime(), hasTime: true, minutes: 15, due: new Date(2026, 10, 25, 10, 5).getTime(), snoozes: 3 },
    ];
    const rem = buildNotices(base({ reminders })).filter((x) => x.id.startsWith("rem:"));
    expect(rem.map((x) => x.title)).toEqual(["“Việc a” lúc 10:30 · còn 30 phút", "“Việc b” lúc 10:20 · còn 20 phút"]);
    expect(rem[0]).toMatchObject({ tier: "action", group: "tasks", href: "/plan?task=a", reminder: { taskId: "a", canSnooze: true } });
    expect(rem[1].reminder).toEqual({ taskId: "b", canSnooze: false }); // put off three times already
    expect(buildNotices(base())).toEqual([]);
  });
});

describe("Chuỗi lửa", () => {
  it("warns in the evening when the streak is alive and nothing was done today, not in the morning nor once a task was counted", () => {
    const streak = { count: 9, lastCountedDay: "2026-11-24", pending: false, restoresLeft: 3 };
    expect(ids(base({ now: at(21), streak }))).toContain("streak-risk:2026-11-25");
    expect(ids(base({ now: at(15), streak }))).not.toContain("streak-risk:2026-11-25");
    expect(ids(base({ now: at(21), streak: { ...streak, lastCountedDay: "2026-11-25" } }))).not.toContain("streak-risk:2026-11-25");
    expect(ids(base({ now: at(21), streak: { ...streak, count: 0 } }))).toEqual([]);
  });
  it("offers to restore a broken streak while there are restores left, and says when there are none", () => {
    const streak = { count: 0, lastCountedDay: null, pending: true, restoresLeft: 1 };
    expect(buildNotices(base({ streak }))[0]).toMatchObject({ id: "streak-break:2026-11-25", act: "restoreStreak", tier: "action" });
    expect(buildNotices(base({ streak: { ...streak, restoresLeft: 0 } }))[0]).toMatchObject({ act: undefined, href: "/today", body: expect.stringContaining("không còn") });
  });
  it("celebrates 7, 30 and 100 days on the day they are reached", () => {
    const at7 = { count: 7, lastCountedDay: "2026-11-25", pending: false, restoresLeft: 3 };
    expect(buildNotices(base({ streak: at7 }))[0]).toMatchObject({ id: "streak-milestone:7", tier: "info" });
    expect(ids(base({ streak: { ...at7, count: 8 } }))).toEqual([]);
    expect(ids(base({ streak: { ...at7, lastCountedDay: "2026-11-24" } }))).toEqual([]);
  });
});

describe("the rest", () => {
  it("reminds about habits in the evening only", () => {
    expect(ids(base({ now: at(20), habits: { done: 1, total: 3 } }))).toEqual(["habits-left:2026-11-25"]);
    expect(buildNotices(base({ now: at(20), habits: { done: 1, total: 3 } }))[0].title).toBe("Còn 2 thói quen chưa làm hôm nay");
    expect(ids(base({ now: at(10), habits: { done: 1, total: 3 } }))).toEqual([]);
    expect(ids(base({ now: at(20), habits: { done: 3, total: 3 } }))).toEqual([]);
  });
  it("counts cards due and says when the focus goal was reached", () => {
    expect(buildNotices(base({ dueCards: 12 }))[0]).toMatchObject({ id: "cards-due:2026-11-25", title: "12 thẻ đến hạn ôn", href: "/learn" });
    expect(buildNotices(base({ focusMinutes: 125 }))[0]).toMatchObject({ id: "focus-goal:2026-11-25", tier: "info", body: "Bạn đã tập trung 2 giờ 5 phút." });
    expect(ids(base({ focusMinutes: 119 }))).toEqual([]);
  });
  it("offers the sum-up of yesterday with a link to that day, and the week's on Sunday evening and Monday morning only", () => {
    const summaries = { yesterday: "Hôm qua bạn xong 3 việc.", yesterdayKey: "2026-11-24", week: { key: "2026-11-23", from: "2026-11-23", sentence: "Tuần này bạn xong 9 việc.", ofLastWeek: false } };
    const wed = buildNotices(base({ summaries }));
    expect(wed.map((n) => n.id)).toEqual(["yesterday:2026-11-25"]);
    expect(wed[0].href).toBe("/review?range=day&at=2026-11-24");
    const sun = buildNotices(base({ now: at(19, 0, 29), today: "2026-11-29", summaries }));
    expect(sun.map((n) => n.id)).toEqual(["yesterday:2026-11-29", "week:2026-11-23"]);
    expect(sun[1]).toMatchObject({ title: "Tổng kết tuần này", href: "/review?range=week&at=2026-11-23" });
    expect(ids(base({ now: at(15, 0, 29), today: "2026-11-29", summaries }))).toEqual(["yesterday:2026-11-29"]);
    const mon = buildNotices(base({ now: at(9, 0, 30), today: "2026-11-30", summaries: { ...summaries, week: { ...summaries.week!, ofLastWeek: true } } }));
    expect(mon.find((n) => n.id.startsWith("week:"))?.title).toBe("Tổng kết tuần trước");
    expect(ids(base({ now: at(15, 0, 30), today: "2026-11-30", summaries }))).toEqual(["yesterday:2026-11-30"]);
  });
  it("reports unsaved changes, waiting emails and a nearly full document quota (80% and up)", () => {
    const MB = 1024 * 1024;
    const n = buildNotices(base({ system: { unsynced: true, gmailWaiting: 4, storageBytes: 170 * MB } }));
    expect(n.map((x) => x.id)).toEqual(["unsynced:2026-11-25", "gmail:2026-11-25:4", "storage:85"]);
    expect(n.find((x) => x.id === "storage:85")?.title).toBe("Tài liệu đã dùng 85% dung lượng");
    expect(ids(base({ system: { unsynced: false, gmailWaiting: 0, storageBytes: 159 * MB } }))).toEqual([]);
    expect(buildNotices(base({ system: { unsynced: false, gmailWaiting: 0, storageBytes: 400 * MB } }))[0].title).toContain("100%");
  });
});

describe("what is shown and what is unread", () => {
  const input = base({ now: at(20), tasks: [task("a", { date: "2026-11-20" })], dueCards: 3, focusMinutes: 130, streak: { count: 7, lastCountedDay: "2026-11-25", pending: false, restoresLeft: 3 } });
  it("lists groups in the order of the settings, whatever order they were found in", () => {
    expect(buildNotices(input).map((n) => n.group)).toEqual(["tasks", "streak", "learn", "focus"]);
  });
  it("leaves out the groups that were switched off", () => {
    expect(visibleNotices(buildNotices(input), ["tasks", "focus"]).map((n) => n.group)).toEqual(["streak", "learn"]);
  });
  it("counts what is not read yet: the dot is for the ones that need doing something", () => {
    const all = buildNotices(input);
    expect(unreadAll(all, {})).toBe(4);
    expect(unreadActions(all, {})).toBe(2);
    expect(unreadActions(all, { "overdue:2026-11-25": 1 })).toBe(1);
    expect(unreadAll(all, Object.fromEntries(all.map((n) => [n.id, 1])))).toBe(0);
  });
});
