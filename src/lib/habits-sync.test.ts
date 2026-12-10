import { describe, expect, it } from "vitest";
import type { ServerHabit } from "@/lib/habits-api";
import { changedDays, diffHabits, habitFieldsOf, habitFromServer, isEmptyHabitOps, mergeHabits } from "@/lib/habits-sync";
import type { Habit } from "@/types/habits";

const habit = (id: string, over: Partial<Habit> = {}): Habit => ({ id, name: id, color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", log: {}, ...over });
const known = (...habits: Habit[]) => new Map(habits.map((h) => [h.id, h]));

describe("a habit as the server and the browser see it", () => {
  it("has no archive or delete time in the browser when the server sends none", () => {
    const s: ServerHabit = { id: "a", name: "A", color: "#1f6f78", days: [2, 0], target: 0, unit: "", step: 1, log: { "2026-11-25": 1 } };
    expect(habitFromServer(s)).toEqual({ id: "a", name: "A", color: "#1f6f78", days: [0, 2], target: 0, unit: "", step: 1, log: { "2026-11-25": 1 }, archivedAt: null, deletedAt: null });
    expect(habitFromServer({ ...s, archivedAt: "2026-11-25T01:00:00.000Z" }).archivedAt).toBe("2026-11-25T01:00:00.000Z");
  });
  it("sends the days in order and never the history in the fields", () => {
    expect(habitFieldsOf(habit("a", { days: [4, 0, 2], log: { "2026-11-25": 1 } }))).toEqual({ name: "a", color: "#1f6f78", days: [0, 2, 4], target: 0, unit: "", step: 1 });
  });
  it("sends the step of a counted habit (2000 ml in steps of 500 ml is 4 steps), and 1 when a habit saved before steps has none", () => {
    expect(habitFieldsOf(habit("a", { target: 4, unit: "ml", step: 500 }))).toMatchObject({ target: 4, unit: "ml", step: 500 });
    expect(habitFieldsOf(habit("a", { target: 8, unit: "ly" })).step).toBe(1);
  });
  it("patches the step when only the step changed", () => {
    const before = habit("a", { target: 4, unit: "ml", step: 500 });
    const ops = diffHabits(known(before), [{ ...before, step: 250, target: 8 }]);
    expect(ops.patch).toEqual([{ id: "a", fields: { target: 8, step: 250 } }]);
  });
});

describe("the days of the history that differ", () => {
  it("lists days that changed, were added, or were cleared (as 0), oldest first", () => {
    expect(changedDays({ "2026-11-24": 1, "2026-11-25": 1, "2026-11-26": 3 }, { "2026-11-25": 1, "2026-11-26": 5, "2026-11-23": 2 })).toEqual([
      { day: "2026-11-23", value: 2 },
      { day: "2026-11-24", value: 0 },
      { day: "2026-11-26", value: 5 },
    ]);
    expect(changedDays({ "2026-11-25": 1 }, { "2026-11-25": 1 })).toEqual([]);
  });
});

describe("what to send to the server", () => {
  it("sends nothing when the browser and the server agree", () => {
    const a = habit("a", { log: { "2026-11-25": 1 } });
    expect(isEmptyHabitOps(diffHabits(known(a), [{ ...a, log: { ...a.log }, days: [...a.days] }]))).toBe(true);
    expect(isEmptyHabitOps(diffHabits(known(), []))).toBe(true);
  });
  it("creates the habits the server does not know, with their history", () => {
    const ops = diffHabits(known(habit("a")), [habit("a"), habit("b", { log: { "2026-11-25": 1 } })]);
    expect(ops.create.map((h) => h.id)).toEqual(["b"]);
    expect(ops.logs).toEqual([]); // the history goes with the create
  });
  it("patches only the fields that changed", () => {
    const ops = diffHabits(known(habit("a", { name: "Cũ" })), [habit("a", { name: "Mới", target: 8, unit: "ly" })]);
    expect(ops.patch).toEqual([{ id: "a", fields: { name: "Mới", target: 8, unit: "ly" } }]);
  });
  it("sends the history one day at a time, also an old day and a cleared day", () => {
    const ops = diffHabits(known(habit("a", { log: { "2026-11-24": 1, "2026-11-25": 1 } })), [habit("a", { log: { "2026-11-25": 1, "2026-11-26": 1, "2025-01-01": 1 } })]);
    expect(ops.logs).toEqual([
      { id: "a", day: "2025-01-01", value: 1 },
      { id: "a", day: "2026-11-24", value: 0 },
      { id: "a", day: "2026-11-26", value: 1 },
    ]);
    expect(ops.patch).toEqual([]);
  });
  it("removes the habits that are gone", () => {
    expect(diffHabits(known(habit("a"), habit("b")), [habit("a")]).remove).toEqual(["b"]);
  });
  it("puts a habit away through the Lưu trữ calls, not through a patch", () => {
    const ops = diffHabits(known(habit("a")), [habit("a", { archivedAt: "2026-11-25T01:00:00Z" })]);
    expect(ops.lifecycle).toEqual([{ id: "a", steps: ["archive"] }]);
    expect(ops.patch).toEqual([]);
  });
});

describe("meeting the server again after a while", () => {
  const merge = (base: Habit[], local: Habit[], server: Habit[]) => mergeHabits(known(...base), local, server);

  it("takes the server's version of a habit the person did not touch", () => {
    const out = merge([habit("a")], [habit("a")], [habit("a", { name: "Sửa ở máy khác", log: { "2026-11-26": 1 } })]);
    expect(out[0]).toMatchObject({ name: "Sửa ở máy khác", log: { "2026-11-26": 1 } });
  });
  it("keeps the days the person ticked here next to the days ticked elsewhere, and the field they changed", () => {
    const base = habit("a", { name: "Cũ", log: { "2026-11-24": 1 } });
    const local = habit("a", { name: "Tôi đổi tên", log: { "2026-11-24": 1, "2026-11-25": 1 } });
    const server = habit("a", { name: "Cũ", color: "#7a56c4", log: { "2026-11-24": 1, "2026-11-26": 1 } });
    expect(merge([base], [local], [server])[0]).toMatchObject({ name: "Tôi đổi tên", color: "#7a56c4", log: { "2026-11-24": 1, "2026-11-25": 1, "2026-11-26": 1 } });
  });
  it("keeps a day the person cleared here cleared, and lets the person win a day both changed", () => {
    const base = habit("a", { log: { "2026-11-24": 1, "2026-11-25": 1 } });
    const local = habit("a", { log: { "2026-11-25": 4 } });
    const server = habit("a", { log: { "2026-11-24": 1, "2026-11-25": 2 } });
    expect(merge([base], [local], [server])[0].log).toEqual({ "2026-11-25": 4 });
  });
  it("keeps a habit made offline, adds one made elsewhere, drops one removed elsewhere, and keeps removed what the person removed", () => {
    const out = merge([habit("a"), habit("b"), habit("c")], [habit("a"), habit("c"), habit("offline")], [habit("a"), habit("b"), habit("elsewhere")]);
    expect(out.map((h) => h.id).sort()).toEqual(["a", "elsewhere", "offline"]);
  });
  it("keeps what the person did in Lưu trữ", () => {
    expect(merge([habit("a")], [habit("a", { archivedAt: "2026-11-25T01:00:00Z" })], [habit("a")])[0].archivedAt).toBe("2026-11-25T01:00:00Z");
    expect(merge([habit("a")], [habit("a")], [habit("a", { archivedAt: "2026-11-25T02:00:00Z" })])[0].archivedAt).toBe("2026-11-25T02:00:00Z");
  });
  it("trusts the server when nothing is known about the browser's earlier state", () => {
    const out = merge([], [habit("a", { name: "Cũ trong trình duyệt" }), habit("only-here")], [habit("a", { name: "Của server" }), habit("b")]);
    expect(out.find((h) => h.id === "a")?.name).toBe("Của server");
    expect(out.map((h) => h.id).sort()).toEqual(["a", "b", "only-here"]);
  });
  it("sends nothing afterwards when the person changed nothing", () => {
    const serverHabits = [habit("a", { name: "Mới ở server", log: { "2026-11-26": 1 } }), habit("b")];
    const out = merge([habit("a"), habit("b")], [habit("a"), habit("b")], serverHabits);
    expect(isEmptyHabitOps(diffHabits(known(...serverHabits), out))).toBe(true);
  });
});
