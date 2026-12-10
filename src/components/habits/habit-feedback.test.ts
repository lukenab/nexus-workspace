import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { announceCountChange, tickDay } from "@/components/habits/habit-feedback";
import { isDone, valueOn } from "@/lib/habits";
import { INITIAL_STREAK } from "@/lib/streak";
import { useHabits } from "@/stores/habits-store";
import { useStreak } from "@/stores/streak-store";
import { useUi } from "@/stores/ui-store";

/** Wednesday 25 Nov 2026 around noon in Asia/Saigon; 24/11 is the Tuesday before. */
const TODAY = "2026-11-25";
const TUE = "2026-11-24";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-25T05:00:00Z"));
  useStreak.setState({ ...INITIAL_STREAK, breakDialogOpen: false });
  useHabits.setState({ habits: [], selectedId: "", editing: false });
  useUi.setState({ toast: null });
});
afterEach(() => vi.useRealTimers());

const habit = (id: string) => useHabits.getState().habits.find((h) => h.id === id)!;
const create = (name = "Đọc sách") => useHabits.getState().addHabit(name);
const toast = () => useUi.getState().toast;

describe("ticking a day of a tick habit", () => {
  it("flips it, announces it with the day, and Hoàn tác restores it", () => {
    const id = create();
    tickDay(id, TUE);
    expect(isDone(habit(id), TUE)).toBe(true);
    expect(toast()?.message).toBe("Đã đánh dấu T3 24/11 · Đọc sách");
    expect(toast()?.action?.label).toBe("Hoàn tác");
    toast()?.action?.run();
    expect(isDone(habit(id), TUE)).toBe(false);
    expect(habit(id).log).toEqual({});
  });
  it("announces un-ticking and undoes it back to done", () => {
    const id = create();
    useHabits.getState().setLog(id, TUE, 1);
    tickDay(id, TUE);
    expect(toast()?.message).toBe("Đã bỏ đánh dấu T3 24/11 · Đọc sách");
    toast()?.action?.run();
    expect(valueOn(habit(id), TUE)).toBe(1);
  });
  it("an old day leaves the shared streak alone", () => {
    const id = create();
    tickDay(id, TUE);
    expect(useStreak.getState().count).toBe(0);
    expect(useStreak.getState().todayTaskIds).toEqual([]);
    toast()?.action?.run();
    expect(useStreak.getState().todayTaskIds).toEqual([]);
  });
  it("today still feeds the streak and keeps the streak's own message, but has no Hoàn tác of its own", () => {
    const id = create();
    tickDay(id, TODAY);
    expect(isDone(habit(id), TODAY)).toBe(true);
    expect(useStreak.getState().todayTaskIds).toEqual([`habit:${id}`]);
    expect(toast()?.message).toMatch(/^Chuỗi 1 ngày/);
    expect(toast()?.action).toBeUndefined();
  });
  it("ticking today says nothing more: no 'Đã đánh dấu' notice, for a tick or an un-tick", () => {
    const a = create("A");
    const b = create("B");
    tickDay(a, TODAY); // lifts the streak: that notice is the streak's
    useUi.setState({ toast: null });
    tickDay(b, TODAY);
    expect(toast()).toBeNull();
    expect(isDone(habit(b), TODAY)).toBe(true);
    tickDay(b, TODAY); // un-tick
    expect(toast()).toBeNull();
    expect(isDone(habit(b), TODAY)).toBe(false);
  });
  it("a past day still gets its notice with Hoàn tác, also right after ticking today", () => {
    const id = create();
    tickDay(id, TODAY);
    tickDay(id, TUE);
    expect(toast()?.message).toBe("Đã đánh dấu T3 24/11 · Đọc sách");
    expect(toast()?.action?.label).toBe("Hoàn tác");
  });
});

describe("after the count dialog", () => {
  it("says nothing when the value did not change", () => {
    const id = create("Nước");
    useHabits.getState().updateHabit(id, { target: 8, unit: "ly" });
    announceCountChange(id, TUE, 0);
    expect(toast()).toBeNull();
  });
  it("says nothing for today, however the value changed", () => {
    const id = create("Nước");
    useHabits.getState().updateHabit(id, { target: 8, unit: "ly" });
    useHabits.getState().setLog(id, TODAY, 5);
    announceCountChange(id, TODAY, 0);
    expect(toast()).toBeNull();
  });
  it("announces the new value and Hoàn tác writes the value from before", () => {
    const id = create("Nước");
    useHabits.getState().updateHabit(id, { target: 8, unit: "ly" });
    useHabits.getState().setLog(id, TUE, 3);
    useHabits.getState().setLog(id, TUE, 8); // changed in the dialog
    announceCountChange(id, TUE, 3);
    expect(toast()?.message).toBe("Đã cập nhật T3 24/11 · Nước: 8/8 ly");
    toast()?.action?.run();
    expect(valueOn(habit(id), TUE)).toBe(3);
  });
  it("undoing back to nothing clears the entry", () => {
    const id = create("Nước");
    useHabits.getState().updateHabit(id, { target: 8, unit: "ly" });
    useHabits.getState().setLog(id, TUE, 5);
    announceCountChange(id, TUE, 0);
    toast()?.action?.run();
    expect(habit(id).log).toEqual({});
  });
  it("only the latest change can be undone (one toast slot)", () => {
    const a = create("A");
    const b = create("B");
    tickDay(a, TUE);
    const firstAction = toast()?.action;
    tickDay(b, TUE);
    expect(toast()?.message).toBe("Đã đánh dấu T3 24/11 · B");
    expect(toast()?.action).not.toBe(firstAction);
  });
});
