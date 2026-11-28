import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isDone } from "@/lib/habits";
import { INITIAL_STREAK } from "@/lib/streak";
import { useHabits } from "@/stores/habits-store";
import { useStreak } from "@/stores/streak-store";

/** Wednesday 25 Nov 2026, midday in Asia/Saigon. */
const NOW = new Date("2026-11-25T05:00:00Z");
const TODAY = "2026-11-25";
const YESTERDAY = "2026-11-24";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  useStreak.setState({ ...INITIAL_STREAK, breakDialogOpen: false });
  useHabits.setState({ habits: [], selectedId: "", editing: false, unsavedId: "" });
});
afterEach(() => vi.useRealTimers());

const create = (name = "Test") => useHabits.getState().addHabit(name);
const habit = (id: string) => useHabits.getState().habits.find((h) => h.id === id)!;

describe("adding and removing", () => {
  it("adds an every-day tick habit, picks the next color and selects it", () => {
    const a = create("A");
    const b = create("B");
    const h = habit(a);
    expect(h).toMatchObject({ name: "A", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", log: {} });
    expect(habit(b).color).not.toBe(h.color);
    expect(useHabits.getState().selectedId).toBe(b);
  });
  it("selects the first habit that is left after a removal and closes the editor", () => {
    const a = create("A");
    const b = create("B");
    useHabits.getState().setEditing(true);
    useHabits.getState().removeHabit(b);
    expect(useHabits.getState().habits.map((h) => h.id)).toEqual([a]);
    expect(useHabits.getState().selectedId).toBe(a);
    expect(useHabits.getState().editing).toBe(false);
  });
});

describe("recording", () => {
  it("ticks and unticks a day", () => {
    const id = create();
    useHabits.getState().toggleDay(id, TODAY);
    expect(isDone(habit(id), TODAY)).toBe(true);
    useHabits.getState().toggleDay(id, TODAY);
    expect(habit(id).log).toEqual({});
  });
  it("steps a counted habit and finishes at the target", () => {
    const id = create();
    useHabits.getState().updateHabit(id, { target: 3, unit: "ly" });
    useHabits.getState().stepValue(id, TODAY, 1);
    expect(isDone(habit(id), TODAY)).toBe(false);
    useHabits.getState().stepValue(id, TODAY, 2);
    expect(isDone(habit(id), TODAY)).toBe(true);
    useHabits.getState().stepValue(id, TODAY, 10);
    expect(habit(id).log[TODAY]).toBe(6); // twice the target at most
  });
  it("never lets the days list become empty", () => {
    const id = create();
    useHabits.getState().updateHabit(id, { days: [] });
    expect(habit(id).days).toHaveLength(7);
    useHabits.getState().updateHabit(id, { days: [1, 3] });
    expect(habit(id).days).toEqual([1, 3]);
  });
  it("clamps the target and the unit, and clears the unit for a tick habit", () => {
    const id = create();
    useHabits.getState().updateHabit(id, { target: 500, unit: "a very long unit name" });
    expect(habit(id).target).toBe(99);
    expect(habit(id).unit).toHaveLength(12);
    useHabits.getState().updateHabit(id, { target: 0 });
    expect(habit(id)).toMatchObject({ target: 0, unit: "" });
  });
});

describe("the shared streak", () => {
  it("finishing a habit today counts the day, and un-finishing takes the entry back", () => {
    const id = create();
    useHabits.getState().toggleDay(id, TODAY);
    expect(useStreak.getState().count).toBe(1);
    expect(useStreak.getState().todayTaskIds).toEqual([`habit:${id}`]);
    useHabits.getState().toggleDay(id, TODAY);
    expect(useStreak.getState().todayTaskIds).toEqual([]);
    expect(useStreak.getState().count).toBe(1); // a counted day is never taken back
  });
  it("ticking another day does not touch the streak", () => {
    const id = create();
    useHabits.getState().toggleDay(id, YESTERDAY);
    expect(useStreak.getState().count).toBe(0);
    expect(useStreak.getState().todayTaskIds).toEqual([]);
  });
  it("a counted habit only counts once the target is reached", () => {
    const id = create();
    useHabits.getState().updateHabit(id, { target: 2, unit: "ly" });
    useHabits.getState().stepValue(id, TODAY, 1);
    expect(useStreak.getState().todayTaskIds).toEqual([]);
    useHabits.getState().stepValue(id, TODAY, 1);
    expect(useStreak.getState().todayTaskIds).toEqual([`habit:${id}`]);
  });
  it("changing the target so today is no longer finished removes it; deleting a finished habit does too", () => {
    const id = create();
    useHabits.getState().toggleDay(id, TODAY); // done (1 tick)
    useHabits.getState().updateHabit(id, { target: 4, unit: "lần" }); // 1 of 4: not done
    expect(useStreak.getState().todayTaskIds).toEqual([]);
    useHabits.getState().setLog(id, TODAY, 4);
    expect(useStreak.getState().todayTaskIds).toEqual([`habit:${id}`]);
    useHabits.getState().removeHabit(id);
    expect(useStreak.getState().todayTaskIds).toEqual([]);
  });
  it("before 04:00 the habit day is still yesterday", () => {
    vi.setSystemTime(new Date("2026-11-24T20:30:00Z")); // 03:30 on the 25th in Asia/Saigon
    const id = create();
    useHabits.getState().toggleDay(id, YESTERDAY);
    expect(useStreak.getState().todayTaskIds).toEqual([`habit:${id}`]);
  });
});

describe("a new habit stays unsaved until Lưu", () => {
  it("opens the editor on a new habit that Hủy removes again, quietly and with no trace", () => {
    const a = create("A");
    const n = useHabits.getState().startNewHabit();
    expect(useHabits.getState()).toMatchObject({ editing: true, unsavedId: n, selectedId: n });
    useHabits.getState().discardNewHabit();
    expect(useHabits.getState().habits.map((h) => h.id)).toEqual([a]);
    expect(useHabits.getState()).toMatchObject({ editing: false, unsavedId: "", selectedId: a });
  });
  it("keeps it after Lưu, and Hủy then does nothing", () => {
    const n = useHabits.getState().startNewHabit();
    useHabits.getState().saveNewHabit();
    useHabits.getState().discardNewHabit();
    expect(useHabits.getState().habits.map((h) => h.id)).toEqual([n]);
    expect(useHabits.getState().unsavedId).toBe("");
  });
  it("drops an older unsaved habit when another is started, or when another habit is chosen", () => {
    const first = useHabits.getState().startNewHabit();
    const second = useHabits.getState().startNewHabit();
    expect(useHabits.getState().habits.map((h) => h.id)).toEqual([second]);
    expect(useHabits.getState().habits.some((h) => h.id === first)).toBe(false);
    const kept = create("Giữ");
    useHabits.getState().select(second); // choosing the unsaved one itself drops nothing
    expect(useHabits.getState().habits).toHaveLength(2);
    useHabits.getState().select(kept);
    expect(useHabits.getState().habits.map((h) => h.id)).toEqual([kept]);
    expect(useHabits.getState().unsavedId).toBe("");
  });
});
