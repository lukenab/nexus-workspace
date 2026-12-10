import { describe, expect, it } from "vitest";
import { seedHabits } from "@/data/sample-habits";
import {
  amountOf,
  applies,
  bestStreak,
  currentStreak,
  habitDayKey,
  isDone,
  monthDoneCount,
  monthGrid,
  mondayOf,
  progressLabel,
  rate30,
  scheduleLabel,
  stepForUnit,
  stepOf,
  steppedValue,
  toggledValue,
  totalTarget,
  weekRangeLabel,
  dayLabel,
  weekStats,
  withLogValue,
} from "@/lib/habits";
import { addDays } from "@/lib/streak";
import type { Habit } from "@/types/habits";

/** Wednesday 25 Nov 2026. */
const TODAY = "2026-11-25";
const EVERY = [0, 1, 2, 3, 4, 5, 6];

const habit = (patch: Partial<Habit> = {}): Habit => ({
  id: "h",
  name: "Test",
  color: "#1f6f78",
  days: EVERY,
  target: 0,
  unit: "",
  log: {},
  ...patch,
});
/** A log with 1 on each of the given offsets from TODAY (0 = today, 1 = yesterday...). */
const doneOn = (...ago: number[]) => Object.fromEntries(ago.map((n) => [addDays(TODAY, -n), 1]));

describe("habitDayKey", () => {
  it("keeps 00:00-03:59 (Asia/Saigon) on the day before", () => {
    expect(habitDayKey(new Date("2026-11-24T20:59:00Z"))).toBe("2026-11-24"); // 03:59 on the 25th
    expect(habitDayKey(new Date("2026-11-24T21:00:00Z"))).toBe("2026-11-25"); // 04:00 on the 25th
    expect(habitDayKey(new Date("2026-11-25T16:59:00Z"))).toBe("2026-11-25"); // 23:59 on the 25th
    expect(habitDayKey(new Date("2026-11-25T17:00:00Z"))).toBe("2026-11-25"); // 00:00 on the 26th
  });
});

describe("isDone / applies", () => {
  it("a tick habit is done at 1, a counted one at its target", () => {
    expect(isDone(habit({ log: { [TODAY]: 1 } }), TODAY)).toBe(true);
    expect(isDone(habit(), TODAY)).toBe(false);
    const water = habit({ target: 8, unit: "ly", log: { [TODAY]: 7 } });
    expect(isDone(water, TODAY)).toBe(false);
    expect(isDone({ ...water, log: { [TODAY]: 8 } }, TODAY)).toBe(true);
    expect(isDone({ ...water, log: { [TODAY]: 16 } }, TODAY)).toBe(true);
  });
  it("applies on the listed weekdays only (0 = Monday)", () => {
    expect(applies(habit({ days: [2] }), TODAY)).toBe(true); // Wednesday
    expect(applies(habit({ days: [0, 4] }), TODAY)).toBe(false);
    expect(applies(habit({ days: [6] }), "2026-11-29")).toBe(true); // Sunday
  });
});

describe("recording values", () => {
  it("toggles between done and nothing", () => {
    expect(toggledValue(habit(), TODAY)).toBe(1);
    expect(toggledValue(habit({ target: 8 }), TODAY)).toBe(8);
    expect(toggledValue(habit({ log: { [TODAY]: 1 } }), TODAY)).toBe(0);
  });
  it("steps within 0 and twice the target", () => {
    const water = habit({ target: 8, log: { [TODAY]: 15 } });
    expect(steppedValue(water, TODAY, 1)).toBe(16);
    expect(steppedValue({ ...water, log: { [TODAY]: 16 } }, TODAY, 1)).toBe(16);
    expect(steppedValue({ ...water, log: { [TODAY]: 0 } }, TODAY, -1)).toBe(0);
    expect(steppedValue({ ...water, log: {} }, TODAY, 1)).toBe(1);
  });
  it("removes the entry at zero and does not touch the original log", () => {
    const log = { a: 1, b: 2 };
    expect(withLogValue(log, "a", 0)).toEqual({ b: 2 });
    expect(withLogValue(log, "c", 3)).toEqual({ a: 1, b: 2, c: 3 });
    expect(log).toEqual({ a: 1, b: 2 });
  });
});

describe("currentStreak", () => {
  it("a pending today does not break it", () => {
    expect(currentStreak(habit({ log: doneOn(1, 2) }), TODAY)).toBe(2);
  });
  it("counts today once done", () => {
    expect(currentStreak(habit({ log: doneOn(0, 1, 2) }), TODAY)).toBe(3);
  });
  it("stops at a missed applicable day", () => {
    expect(currentStreak(habit({ log: doneOn(1, 3, 4) }), TODAY)).toBe(1);
    expect(currentStreak(habit(), TODAY)).toBe(0);
  });
  it("skips days it does not apply on", () => {
    // Mon, Wed, Fri: done Wed 25, Mon 23 and Fri 20, the days between do not count either way.
    const h = habit({ days: [0, 2, 4], log: doneOn(0, 2, 5) });
    expect(currentStreak(h, TODAY)).toBe(3);
    expect(currentStreak({ ...h, log: doneOn(0, 2) }, TODAY)).toBe(2); // Fri 20 missed
  });
  it("starts from yesterday on a day it does not apply", () => {
    const h = habit({ days: [0, 4], log: doneOn(2, 5) }); // today is a Wednesday: not scheduled
    expect(currentStreak(h, TODAY)).toBe(2);
  });
});

describe("bestStreak", () => {
  it("is the longest run, ignoring days it does not apply on", () => {
    expect(bestStreak(habit({ log: doneOn(1, 2, 3, 4, 5, 8, 9, 10) }), TODAY)).toBe(5);
    const mwf = habit({ days: [0, 2, 4], log: doneOn(0, 2, 5, 7, 9) }); // Wed 25, Mon 23, Fri 20, Wed 18, Mon 16
    expect(bestStreak(mwf, TODAY)).toBe(5);
  });
  it("is 0 without any record", () => {
    expect(bestStreak(habit(), TODAY)).toBe(0);
  });
});

describe("rate30", () => {
  it("leaves today out until it is done", () => {
    const log = doneOn(1, 2, 3, 4, 5, 6, 7, 8, 9, 10);
    expect(rate30(habit({ log }), TODAY)).toBe(Math.round((10 / 29) * 100));
    expect(rate30(habit({ log: { ...log, [TODAY]: 1 } }), TODAY)).toBe(Math.round((11 / 30) * 100));
  });
  it("only counts scheduled days", () => {
    const h = habit({ days: [2], log: doneOn(7, 14) }); // Wednesdays 18 Nov and 11 Nov
    // Wednesdays in the window: 25 (today, not done → left out), 18, 11, 4, 28 Oct → 4 days, 2 done
    expect(rate30(h, TODAY)).toBe(50);
  });
  it("is 0 when nothing is scheduled yet", () => {
    expect(rate30(habit({ days: [2] }), "2026-11-04")).toBe(0);
  });
});

describe("weeks and months", () => {
  it("finds Monday and counts the week", () => {
    expect(mondayOf(TODAY)).toBe("2026-11-23");
    expect(mondayOf(TODAY, -1)).toBe("2026-11-16");
    expect(mondayOf("2026-11-29")).toBe("2026-11-23");
    const h = habit({ days: [0, 2, 4], log: doneOn(0, 2, 5) });
    expect(weekStats(h, "2026-11-23", TODAY)).toEqual({ done: 2, total: 3 }); // Fri 27 is still ahead
    expect(weekStats(h, "2026-11-16", TODAY)).toEqual({ done: 1, total: 3 }); // only Fri 20 was done
    expect(weekStats(habit({ days: [6] }), "2026-11-23", TODAY)).toEqual({ done: 0, total: 1 });
  });
  it("labels a week", () => {
    expect(weekRangeLabel("2026-11-16")).toBe("16/11 – 22/11");
    expect(weekRangeLabel("2026-12-28")).toBe("28/12 – 3/1");
  });
  it("builds a month, Monday first", () => {
    const nov = monthGrid(TODAY);
    expect(nov).toMatchObject({ year: 2026, month: 11, lead: 6 }); // 1 Nov 2026 is a Sunday
    expect(nov.keys).toHaveLength(30);
    expect(nov.keys[0]).toBe("2026-11-01");
    expect(monthGrid(TODAY, -1)).toMatchObject({ month: 10, lead: 3 });
    expect(monthGrid(TODAY, -1).keys).toHaveLength(31);
    expect(monthGrid(TODAY, 2)).toMatchObject({ year: 2027, month: 1 });
    expect(monthGrid("2026-01-15", -1)).toMatchObject({ year: 2025, month: 12 });
  });
  it("counts the days done in a month", () => {
    const h = habit({ log: { ...doneOn(0, 1, 2), "2026-12-01": 1 } });
    expect(monthDoneCount(h, monthGrid(TODAY), TODAY)).toBe(3);
  });
});

describe("labels", () => {
  it("names a day by weekday and date", () => {
    expect(dayLabel("2026-11-24")).toBe("T3 24/11");
    expect(dayLabel("2026-11-29")).toBe("CN 29/11");
    expect(dayLabel("2026-01-05")).toBe("T2 5/1");
  });
  it("describes the schedule and the progress", () => {
    expect(scheduleLabel(habit())).toBe("Mỗi ngày");
    expect(scheduleLabel(habit({ days: [6, 0, 2, 4] }))).toBe("T2 T4 T6 CN");
    expect(scheduleLabel(habit({ target: 8, unit: "ly" }))).toBe("Mỗi ngày · 8 ly");
    expect(progressLabel(habit({ target: 8, unit: "ly", log: { [TODAY]: 3 } }), TODAY)).toBe("3/8 ly");
  });
});

describe("a habit counted in steps", () => {
  // 2 litres of water in steps of 500 ml: the target is 4 steps and the log counts taps
  const water = (log: Record<string, number> = {}) => habit({ target: 4, unit: "ml", step: 500, log });
  it("has a step of 1 when none was saved", () => {
    expect(stepOf(habit({ target: 8 }))).toBe(1);
    expect(stepOf(habit({ target: 8, step: 0 }))).toBe(1);
    expect(stepOf(water())).toBe(500);
  });
  it("goes by 500 for ml (in any case, with spaces around) and one by one for any other unit", () => {
    expect(stepForUnit("ml")).toBe(500);
    expect(stepForUnit(" ML ")).toBe(500);
    for (const unit of ["", "ly", "lần", "l"]) expect(stepForUnit(unit)).toBe(1);
  });
  it("turns taps into the unit", () => {
    expect(amountOf(water(), 3)).toBe(1500);
    expect(totalTarget(water())).toBe(2000);
    expect(totalTarget(habit({ target: 8 }))).toBe(8);
  });
  it("is done at its last step, and a tap goes one step", () => {
    expect(isDone(water({ [TODAY]: 3 }), TODAY)).toBe(false);
    expect(isDone(water({ [TODAY]: 4 }), TODAY)).toBe(true);
    expect(steppedValue(water({ [TODAY]: 3 }), TODAY, 1)).toBe(4);
    expect(toggledValue(water(), TODAY)).toBe(4);
  });
  it("labels the schedule and the progress in the unit", () => {
    expect(scheduleLabel(water())).toBe("Mỗi ngày · 2000 ml");
    expect(progressLabel(water({ [TODAY]: 3 }), TODAY)).toBe("1500/2000 ml");
  });
});

describe("seedHabits", () => {
  it("makes four habits finished on their scheduled days, leaving today open", () => {
    const seeds = seedHabits(TODAY);
    expect(seeds).toHaveLength(4);
    for (const h of seeds) {
      expect(isDone(h, TODAY)).toBe(false);
      expect(Object.keys(h.log).every((k) => applies(h, k) && isDone(h, k))).toBe(true);
    }
    expect(Object.keys(seeds[0].log)).toHaveLength(10);
    expect(Object.keys(seeds[1].log).length).toBeLessThan(10);
    expect(new Set(seeds.map((h) => h.id)).size).toBe(4);
  });
});
