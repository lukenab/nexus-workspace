import { describe, expect, it } from "vitest";
import {
  INITIAL_STREAK,
  addDays,
  dayKey,
  isLitToday,
  recordTaskDone,
  restoreStreak,
  rolloverStreak,
  unrecordTask,
  weekCells,
  type StreakState,
} from "@/lib/streak";

/** A moment in Saigon time. */
const at = (iso: string) => new Date(`${iso}+07:00`);

/** A streak of `count` days that was last counted on `last`. */
const streak = (count: number, last: string, extra: Partial<StreakState> = {}): StreakState => ({
  ...INITIAL_STREAK,
  count,
  best: Math.max(count, extra.best ?? 0),
  lastCountedDay: last,
  restoreMonth: last.slice(0, 7),
  ...extra,
});

describe("dayKey (04:00 boundary, Asia/Saigon)", () => {
  it("03:59 still belongs to the day before, 04:00 starts the new day", () => {
    expect(dayKey(at("2026-11-24T03:59:59"))).toBe("2026-11-23");
    expect(dayKey(at("2026-11-24T04:00:00"))).toBe("2026-11-24");
    expect(dayKey(at("2026-11-24T00:00:00"))).toBe("2026-11-23");
    expect(dayKey(at("2026-11-24T23:59:59"))).toBe("2026-11-24");
  });

  it("does not depend on the machine's time zone (UTC instants)", () => {
    expect(dayKey(new Date("2026-11-23T20:59:59Z"))).toBe("2026-11-23"); // 03:59 Saigon
    expect(dayKey(new Date("2026-11-23T21:00:00Z"))).toBe("2026-11-24"); // 04:00 Saigon
  });

  it("rolls over month and year boundaries", () => {
    expect(dayKey(at("2026-12-01T03:00:00"))).toBe("2026-11-30");
    expect(dayKey(at("2027-01-01T03:59:00"))).toBe("2026-12-31");
    expect(dayKey(at("2027-01-01T04:00:00"))).toBe("2027-01-01");
  });
});

describe("counting a day", () => {
  it("the first completed task counts, a second one the same day does not", () => {
    const now = at("2026-11-24T10:00:00");
    const first = recordTaskDone(INITIAL_STREAK, "a", now);
    expect(first.state.count).toBe(1);
    expect(first.state.best).toBe(1);
    expect(first.state.history["2026-11-24"]).toBe("done");
    expect(first.events).toEqual([{ type: "counted", count: 1, milestone: false }]);

    const second = recordTaskDone(first.state, "b", at("2026-11-24T11:00:00"));
    expect(second.state.count).toBe(1);
    expect(second.events).toEqual([]);
    expect(second.state.todayTaskIds).toEqual(["a", "b"]);

    const same = recordTaskDone(second.state, "a", at("2026-11-24T12:00:00"));
    expect(same.state.count).toBe(1);
  });

  it("unticking after the day was counted does not take it back", () => {
    const counted = recordTaskDone(INITIAL_STREAK, "a", at("2026-11-24T10:00:00")).state;
    const after = unrecordTask(counted, "a");
    expect(after.count).toBe(1);
    expect(after.lastCountedDay).toBe("2026-11-24");
    expect(after.todayTaskIds).toEqual([]);
    // Ticking something else afterwards must not count the same day twice.
    expect(recordTaskDone(after, "b", at("2026-11-24T11:00:00")).state.count).toBe(1);
    // Ticking the same task again is also fine.
    expect(recordTaskDone(after, "a", at("2026-11-24T11:00:00")).state.count).toBe(1);
  });

  it("the next day counts again; work done between 00:00 and 03:59 belongs to the previous day", () => {
    const d1 = recordTaskDone(INITIAL_STREAK, "a", at("2026-11-24T22:00:00")).state;
    const late = recordTaskDone(d1, "b", at("2026-11-25T02:30:00"));
    expect(late.state.count).toBe(1); // still the 24th
    const d2 = recordTaskDone(late.state, "c", at("2026-11-25T04:01:00"));
    expect(d2.state.count).toBe(2);
    expect(d2.state.best).toBe(2);
  });

  it("flags milestones at 7, 30 and 100 days", () => {
    for (const n of [7, 30, 100]) {
      const s = streak(n - 1, "2026-11-23");
      const r = recordTaskDone(s, "a", at("2026-11-24T10:00:00"));
      expect(r.state.count).toBe(n);
      expect(r.events).toEqual([{ type: "counted", count: n, milestone: true }]);
    }
    const r = recordTaskDone(streak(7, "2026-11-23"), "a", at("2026-11-24T10:00:00"));
    expect(r.events).toEqual([{ type: "counted", count: 8, milestone: false }]);
  });

  it("keeps the best streak after a reset", () => {
    const s = streak(5, "2026-11-10", { best: 21, restoreUsed: 3 });
    const r = rolloverStreak(s, at("2026-11-24T10:00:00"));
    expect(r.state.count).toBe(0);
    expect(r.state.best).toBe(21);
  });
});

describe("missing a day: pending, restore", () => {
  const last = "2026-11-22";
  const now = at("2026-11-24T10:00:00"); // 23rd missed

  it("one missed day with restores left: pending, the count is not reset yet", () => {
    const r = rolloverStreak(streak(12, last), now);
    expect(r.state.count).toBe(12);
    expect(r.state.pending).toEqual({ k: 1, prev: 12, since: "2026-11-24" });
    expect(r.state.history["2026-11-23"]).toBe("miss");
    expect(r.events).toEqual([{ type: "pending", k: 1, prev: 12 }]);
  });

  it("running it again does nothing new", () => {
    const once = rolloverStreak(streak(12, last), now);
    const twice = rolloverStreak(once.state, at("2026-11-24T10:01:00"));
    expect(twice.events).toEqual([]);
    expect(twice.state).toEqual(once.state);
  });

  it("restore keeps the count, spends one restore and marks the day restored", () => {
    const pending = rolloverStreak(streak(12, last), now).state;
    const r = restoreStreak(pending, at("2026-11-24T10:05:00"));
    expect(r.state.count).toBe(12);
    expect(r.state.pending).toBeNull();
    expect(r.state.restoreUsed).toBe(1);
    expect(r.state.history["2026-11-23"]).toBe("restored");
    expect(r.events).toEqual([{ type: "restored", prev: 12 }]);
    expect(isLitToday(r.state, now)).toBe(false);
    // After restoring, the next completed task counts normally.
    expect(recordTaskDone(r.state, "a", at("2026-11-24T11:00:00")).state.count).toBe(13);
    // Having done a task on the 24th, the 25th opens with no new gap.
    const worked = recordTaskDone(r.state, "a", at("2026-11-24T11:00:00")).state;
    expect(rolloverStreak(worked, at("2026-11-25T10:00:00")).events).toEqual([]);
    // Restoring does not count the day itself: with no task on the 24th, that day is missed in turn.
    expect(rolloverStreak(r.state, at("2026-11-25T10:00:00")).events).toEqual([{ type: "pending", k: 1, prev: 12 }]);
  });

  it("while pending, finishing a task is remembered but does not lift the streak; restore then counts today at once", () => {
    const pending = rolloverStreak(streak(12, last), now).state;
    const done = recordTaskDone(pending, "a", at("2026-11-24T10:30:00"));
    expect(done.state.count).toBe(12);
    expect(done.state.todayTaskIds).toEqual(["a"]);
    expect(done.events).toEqual([]);

    const r = restoreStreak(done.state, at("2026-11-24T10:31:00"));
    expect(r.state.count).toBe(13);
    expect(r.state.history["2026-11-24"]).toBe("done");
    expect(r.state.history["2026-11-23"]).toBe("restored");
    expect(r.events.map((e) => e.type)).toEqual(["restored", "counted"]);
  });

  it("closing the dialog changes nothing: it is still pending later the same day", () => {
    const pending = rolloverStreak(streak(12, last), now).state;
    const later = rolloverStreak(pending, at("2026-11-25T03:30:00")); // before 04:00
    expect(later.state.pending).not.toBeNull();
    expect(later.state.count).toBe(12);
  });

  it("a pending break expires at the next 04:00: the count goes to 0 without an event", () => {
    const pending = rolloverStreak(streak(12, last), now).state;
    const next = rolloverStreak(pending, at("2026-11-25T04:00:00"));
    expect(next.state.pending).toBeNull();
    expect(next.state.count).toBe(0);
    expect(next.state.best).toBe(12);
    expect(next.events).toEqual([]);
    expect(next.state.history["2026-11-23"]).toBe("miss");
    expect(next.state.history["2026-11-24"]).toBe("miss");
    // A restore that arrives too late finds nothing to restore.
    expect(restoreStreak(pending, at("2026-11-25T04:00:00")).state.count).toBe(0);
  });

  it("two missed days with only one restore left: no pending, reset at once, best kept", () => {
    const s = streak(12, "2026-11-21", { best: 30, restoreUsed: 2 });
    const r = rolloverStreak(s, now); // 22nd and 23rd missed
    expect(r.state.pending).toBeNull();
    expect(r.state.count).toBe(0);
    expect(r.state.best).toBe(30);
    expect(r.events).toEqual([{ type: "broken" }]);
    expect(r.state.history["2026-11-22"]).toBe("miss");
    expect(r.state.history["2026-11-23"]).toBe("miss");
  });

  it("two missed days with two restores left use both", () => {
    const s = streak(12, "2026-11-21", { restoreUsed: 1 });
    const pending = rolloverStreak(s, now).state;
    expect(pending.pending).toEqual({ k: 2, prev: 12, since: "2026-11-24" });
    const r = restoreStreak(pending, now);
    expect(r.state.restoreUsed).toBe(3);
    expect(r.state.count).toBe(12);
    expect(r.state.history["2026-11-22"]).toBe("restored");
    expect(r.state.history["2026-11-23"]).toBe("restored");
  });

  it("with a count of 0 a missed day only writes 'miss' (no pending, no event)", () => {
    const r = rolloverStreak(streak(0, last), now);
    expect(r.state.pending).toBeNull();
    expect(r.events).toEqual([]);
    expect(r.state.history["2026-11-23"]).toBe("miss");
  });

  it("nothing happens before the first ever completed task", () => {
    const r = rolloverStreak(INITIAL_STREAK, now);
    expect(r.events).toEqual([]);
    expect(r.state.count).toBe(0);
    expect(r.state.history).toEqual({});
  });
});

describe("months", () => {
  it("restores reset on the 1st (04:00 boundary)", () => {
    const s = streak(5, "2026-10-31", { restoreUsed: 3, restoreMonth: "2026-10" });
    // 03:59 on 1 Nov is still 31 Oct, so the October budget (all used) still applies.
    expect(rolloverStreak(s, at("2026-11-01T03:59:00")).state.restoreUsed).toBe(3);
    expect(rolloverStreak(s, at("2026-11-01T04:00:00")).state.restoreUsed).toBe(0);
  });

  it("a gap that crosses into a new month is judged with the new month's restores", () => {
    const s = streak(9, "2026-10-30", { restoreUsed: 3, restoreMonth: "2026-10" });
    const r = rolloverStreak(s, at("2026-11-02T10:00:00")); // 31 Oct and 1 Nov missed
    expect(r.state.restoreUsed).toBe(0);
    expect(r.state.pending).toEqual({ k: 2, prev: 9, since: "2026-11-02" });
  });

  it("restores do not carry over", () => {
    const s = streak(5, "2026-11-30", { restoreUsed: 0, restoreMonth: "2026-11" });
    expect(rolloverStreak(s, at("2026-12-01T10:00:00")).state.restoreUsed).toBe(0);
  });
});

describe("opening the app after a long time", () => {
  it("after 3 days away (3 missed, none used): pending with k = 3", () => {
    const r = rolloverStreak(streak(8, "2026-11-20"), at("2026-11-24T10:00:00"));
    expect(r.state.pending).toEqual({ k: 3, prev: 8, since: "2026-11-24" });
    expect(r.state.count).toBe(8);
  });

  it("after 3 days away with one restore already used: reset at once", () => {
    const r = rolloverStreak(streak(8, "2026-11-20", { restoreUsed: 1 }), at("2026-11-24T10:00:00"));
    expect(r.state.pending).toBeNull();
    expect(r.state.count).toBe(0);
    expect(r.events).toEqual([{ type: "broken" }]);
  });

  it("after 40 days away: reset, and history keeps only the last 35 days", () => {
    const now = at("2026-12-30T10:00:00");
    const r = rolloverStreak(streak(30, "2026-11-20", { best: 30 }), now);
    expect(r.state.count).toBe(0);
    expect(r.state.best).toBe(30);
    expect(r.events).toEqual([{ type: "broken" }]);
    const keys = Object.keys(r.state.history).sort();
    expect(keys).toHaveLength(34); // the 34 days before today (today itself is not missed yet)
    expect(keys[0]).toBe(addDays("2026-12-30", -34));
    expect(keys.at(-1)).toBe("2026-12-29");
    expect(Object.values(r.state.history).every((m) => m === "miss")).toBe(true);
  });

  it("a stale task list from an earlier day is cleared", () => {
    const s = streak(3, "2026-11-23", { day: "2026-11-23", todayTaskIds: ["old"] });
    expect(rolloverStreak(s, at("2026-11-24T10:00:00")).state.todayTaskIds).toEqual([]);
  });
});

describe("weekCells", () => {
  it("returns Monday to Sunday of the current week with the right kinds", () => {
    // Wed 25 Nov 2026
    const now = at("2026-11-25T10:00:00");
    const s = streak(3, "2026-11-24", {
      history: { "2026-11-23": "restored", "2026-11-24": "done", "2026-11-22": "done" },
    });
    const cells = weekCells(s, now);
    expect(cells.map((c) => c.letter)).toEqual(["T2", "T3", "T4", "T5", "T6", "T7", "CN"]);
    expect(cells.map((c) => c.key)).toEqual([
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
    ]);
    expect(cells.map((c) => c.kind)).toEqual(["restored", "done", "today", "future", "future", "future", "future"]);
    expect(cells[2].isToday).toBe(true);
  });

  it("today turns 'done' once counted, and Sunday closes the week", () => {
    const sun = at("2026-11-29T10:00:00");
    const counted = recordTaskDone(streak(2, "2026-11-28"), "a", sun).state;
    const cells = weekCells(counted, sun);
    expect(cells[6]).toMatchObject({ letter: "CN", kind: "done", isToday: true });
    expect(cells[0].key).toBe("2026-11-23");
  });

  it("before 04:00 the week and 'today' still follow the previous day", () => {
    const cells = weekCells(INITIAL_STREAK, at("2026-11-30T03:30:00")); // Mon 00:00–03:59 = Sunday's streak day
    expect(cells.find((c) => c.isToday)?.letter).toBe("CN");
  });
});
