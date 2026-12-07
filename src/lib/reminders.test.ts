import { describe, expect, it } from "vitest";
import { activeReminders, digestNow, inQuiet, interruptText, reminderOf, reminderTitle, toInterrupt, toldAt, whenText, type ReminderSettings, type ReminderState } from "@/lib/reminders";
import type { PlanTask } from "@/types/nexus";

const S: ReminderSettings = { on: true, before: 15, at: "07:00", quietOn: true, quietFrom: "22:00", quietTo: "07:00", digestOn: true };
const none: ReminderState = { fired: {}, snoozedUntil: {}, snoozes: {} };
const at = (hhmm: string, date = "2026-12-10") => new Date(`${date}T${hhmm}`);
const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: `Việc ${id}`, subjectId: null, status: "todo", prio: "mid", date: "2026-12-10", time: "14:00", note: "", star: false, subs: [], links: [], ...over });

describe("the quiet hours", () => {
  it("run over midnight, end on their last minute, and are off when switched off or empty", () => {
    expect(inQuiet(at("22:00"), S)).toBe(true);
    expect(inQuiet(at("23:59"), S)).toBe(true);
    expect(inQuiet(at("03:00"), S)).toBe(true);
    expect(inQuiet(at("06:59"), S)).toBe(true);
    expect(inQuiet(at("07:00"), S)).toBe(false);
    expect(inQuiet(at("14:00"), S)).toBe(false);
    expect(inQuiet(at("23:00"), { ...S, quietOn: false })).toBe(false);
    expect(inQuiet(at("23:00"), { ...S, quietFrom: "08:00", quietTo: "08:00" })).toBe(false);
    expect(inQuiet(at("12:30"), { ...S, quietFrom: "12:00", quietTo: "13:00" })).toBe(true); // a quiet hour inside the day
  });
});

describe("when a task wants to be reminded", () => {
  it("is the default minutes before the time of a task, or as the task says", () => {
    const r = reminderOf(task("a"), S)!;
    expect(r).toMatchObject({ minutes: 15, hasTime: true });
    expect(r.fire).toBe(at("13:45").getTime());
    expect(reminderOf(task("a", { remind: 0 }), S)!.fire).toBe(at("14:00").getTime());
    expect(reminderOf(task("a", { remind: 60 }), S)!.fire).toBe(at("13:00").getTime());
    expect(reminderOf(task("a", { remind: 1440 }), S)!.fire).toBe(at("14:00", "2026-12-09").getTime());
  });

  it("is never for a task that says so, or has no date", () => {
    expect(reminderOf(task("a", { remind: -1 }), S)).toBeNull();
    expect(reminderOf(task("a", { date: "", time: "" }), S)).toBeNull();
  });

  it("is not on its own for a task with only a date (the morning summary covers it), but is at the hour of reminders when the task asks", () => {
    expect(reminderOf(task("a", { time: "" }), S)).toBeNull();
    const r = reminderOf(task("a", { time: "", remind: 0 }), S)!;
    expect(r).toMatchObject({ hasTime: false });
    expect(r.fire).toBe(at("07:00").getTime());
    expect(reminderOf(task("a", { time: "", remind: 1440 }), S)!.fire).toBe(at("07:00", "2026-12-09").getTime());
  });
});

describe("the reminders showing in the bell", () => {
  const list = (now: Date, tasks: PlanTask[], s = S, state = none) => activeReminders(tasks, now, s, state);

  it("start at their moment, and go two hours after the time of the task", () => {
    expect(list(at("13:44"), [task("a")])).toEqual([]);
    expect(list(at("13:45"), [task("a")])).toHaveLength(1);
    expect(list(at("15:59"), [task("a")])).toHaveLength(1);
    expect(list(at("16:00"), [task("a")])).toEqual([]);
  });

  it("leave out a task that is done, and everything when reminders are off", () => {
    expect(list(at("13:50"), [task("a", { status: "done" })])).toEqual([]);
    expect(list(at("13:50"), [task("a")], { ...S, on: false })).toEqual([]);
  });

  it("are the soonest task first, with an id that follows the time and the minutes (a changed time is a new reminder)", () => {
    const rs = list(at("13:50"), [task("late", { time: "14:05" }), task("early", { time: "14:00" })]);
    expect(rs.map((r) => r.taskId)).toEqual(["early", "late"]);
    expect(rs[0].id).toBe("rem:early:2026-12-10T14:00:15");
    expect(list(at("13:50"), [task("early", { time: "14:00", remind: 30 })])[0].id).not.toBe(rs[0].id);
  });

  it("hide a reminder that was put off until the end of that time, and then it is due again then", () => {
    const id = "rem:a:2026-12-10T14:00:15";
    const state: ReminderState = { fired: {}, snoozedUntil: { [id]: at("13:58").getTime() }, snoozes: { [id]: 1 } };
    expect(list(at("13:50"), [task("a")], S, state)).toEqual([]);
    const later = list(at("13:58"), [task("a")], S, state);
    expect(later).toHaveLength(1);
    expect(later[0]).toMatchObject({ due: at("13:58").getTime(), snoozes: 1 });
  });
});

describe("what interrupts", () => {
  it("is a fresh reminder, once: not again after it was told", () => {
    const first = toInterrupt([task("a")], at("13:46"), S, none);
    expect(first.live.map((r) => r.taskId)).toEqual(["a"]);
    expect(first.missed).toEqual([]);
    const told: ReminderState = { ...none, fired: toldAt(first.live, at("13:46").getTime()) };
    expect(toInterrupt([task("a")], at("13:47"), S, told)).toEqual({ live: [], missed: [] });
    expect(toInterrupt([task("a")], at("14:00"), S, told)).toEqual({ live: [], missed: [] });
  });

  it("is not a reminder that came due a while ago (the app was closed): that one is missed, told in one line", () => {
    const res = toInterrupt([task("a"), task("b", { time: "14:10" })], at("15:00"), S, none);
    expect(res.live).toEqual([]);
    expect(res.missed.map((r) => r.taskId)).toEqual(["a", "b"]);
  });

  it("is nothing in the quiet hours, and what came due then is missed after them", () => {
    const night = task("a", { time: "23:00", date: "2026-12-10" });
    expect(toInterrupt([night], at("22:50"), S, none)).toEqual({ live: [], missed: [] });
    expect(toInterrupt([night], at("07:00", "2026-12-11"), S, none)).toEqual({ live: [], missed: [] }); // gone from the list by then (two hours after its time)
    const early = task("b", { time: "07:30", date: "2026-12-11" });
    expect(toInterrupt([early], at("07:20", "2026-12-11"), S, none).live.map((r) => r.taskId)).toEqual(["b"]);
    expect(toInterrupt([task("c", { time: "06:30", date: "2026-12-11" })], at("06:20", "2026-12-11"), S, none)).toEqual({ live: [], missed: [] });
    expect(toInterrupt([task("c", { time: "06:30", date: "2026-12-11" })], at("07:00", "2026-12-11"), S, none).missed.map((r) => r.taskId)).toEqual(["c"]);
  });

  it("takes along the ones that fall due in the next five minutes, so a few at the same hour are one notice; not a later one, not on its own", () => {
    const tasks = [task("a", { time: "14:00" }), task("b", { time: "14:03" }), task("c", { time: "14:10" })];
    const res = toInterrupt(tasks, at("13:45"), S, none);
    expect(res.live.map((r) => r.taskId)).toEqual(["a", "b"]);
    const told: ReminderState = { ...none, fired: toldAt(res.live, at("13:45").getTime()) };
    expect(toInterrupt(tasks, at("13:48"), S, told).live).toEqual([]); // b was told with a
    expect(toInterrupt(tasks, at("13:55"), S, told).live.map((r) => r.taskId)).toEqual(["c"]);
    expect(toInterrupt([task("b", { time: "14:03" })], at("13:40"), S, none).live).toEqual([]); // nothing is due: nothing rides
  });

  it("comes again after 'Nhắc lại sau' (a new moment), once", () => {
    const id = "rem:a:2026-12-10T14:00:15";
    const state: ReminderState = { fired: { [id]: at("13:46").getTime() }, snoozedUntil: { [id]: at("13:56").getTime() }, snoozes: { [id]: 1 } };
    expect(toInterrupt([task("a")], at("13:50"), S, state).live).toEqual([]);
    expect(toInterrupt([task("a")], at("13:56"), S, state).live.map((r) => r.taskId)).toEqual(["a"]);
  });
});

describe("what a reminder says", () => {
  const r = (over: Partial<{ at: number; hasTime: boolean }> = {}) => ({ at: at("14:00").getTime(), hasTime: true, ...over });
  it("tells how far the task is", () => {
    expect(whenText(r(), at("13:48"))).toBe("còn 12 phút");
    expect(whenText(r(), at("12:55"))).toBe("còn 1 giờ 5 phút");
    expect(whenText(r(), at("12:00"))).toBe("còn 2 giờ");
    expect(whenText(r(), at("13:59"))).toBe("còn 1 phút");
    expect(whenText(r(), at("14:00"))).toBe("đã đến giờ");
    expect(whenText(r(), at("14:04"))).toBe("đã đến giờ");
    expect(whenText(r(), at("14:20"))).toBe("trễ 20 phút");
    expect(whenText(r(), at("15:10"))).toBe("trễ 1 giờ 10 phút");
    expect(whenText(r(), at("14:00", "2026-12-09"))).toBe("ngày mai");
  });

  it("is a line for the bell, and one notice for a few at once", () => {
    const [a] = activeReminders([task("a")], at("13:48"), S, none);
    expect(reminderTitle(a, at("13:48"))).toBe("“Việc a” lúc 14:00 · còn 12 phút");
    const dateOnly = activeReminders([task("d", { time: "", remind: 0 })], at("07:30"), S, none)[0];
    expect(reminderTitle(dateOnly, at("07:30"))).toBe("“Việc d” · trễ 30 phút");
    expect(interruptText([a], at("13:48"))).toEqual({ title: "“Việc a” lúc 14:00 · còn 12 phút", body: "" });
    const four = activeReminders(["a", "b", "c", "d"].map((i) => task(i)), at("13:48"), S, none);
    expect(interruptText(four, at("13:48"))).toEqual({ title: "4 việc sắp đến giờ", body: "“Việc a”, “Việc b” và 2 việc khác" });
  });
});

describe("the morning summary", () => {
  const counts = { today: 3, overdue: 1 };
  it("is told once a day, from its hour for an hour, when there is something to do", () => {
    expect(digestNow(at("07:00"), S, counts, false)).toEqual({ title: "Tóm tắt hôm nay", body: "3 việc đến hạn hôm nay · 1 việc quá hạn" });
    expect(digestNow(at("07:59"), S, counts, false)).not.toBeNull();
    expect(digestNow(at("08:30"), S, counts, false)).toBeNull(); // opened late: it is in the bell, not a toast
    expect(digestNow(at("06:00"), S, counts, false)).toBeNull();
    expect(digestNow(at("07:10"), S, counts, true)).toBeNull();
    expect(digestNow(at("07:10"), S, { today: 0, overdue: 0 }, false)).toBeNull();
    expect(digestNow(at("07:10"), { ...S, digestOn: false }, counts, false)).toBeNull();
    expect(digestNow(at("07:10"), { ...S, on: false }, counts, false)).toBeNull();
    expect(digestNow(at("06:30"), { ...S, at: "06:00", quietTo: "08:00" }, counts, false)).toBeNull(); // in the quiet hours
  });
});
