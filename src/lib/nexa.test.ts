import { describe, expect, it } from "vitest";
import { NEXA_WEIGHTS } from "@/config/nexa";
import { buildNexaSummary, durationText, nexaMode, type NexaInput } from "@/lib/nexa";
import type { PlanTask } from "@/types/nexus";

const at = (hour: number, day = 27) => new Date(2026, 10, day, hour, 0, 0);
const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: id, subjectId: null, status: "todo", prio: "mid", date: "2026-11-27", time: "", note: "", star: false, subs: [], links: [], ...over });
const input = (over: Partial<NexaInput> = {}): NexaInput => ({
  now: at(20),
  tasks: [],
  doneTodayIds: [],
  habits: { done: 0, total: 0 },
  review: { n: 0, right: 0, dueLeft: 0 },
  focusMinutes: 0,
  focusUsed: false,
  focusGoal: 120,
  streak: 0,
  ...over,
});
const part = (s: ReturnType<typeof buildNexaSummary>, id: string) => s.parts.find((p) => p.id === id)!;

describe("the time of day", () => {
  it("is sáng until 11:00, chiều until 18:00 and tối after", () => {
    expect([at(5), at(10), at(11), at(17), at(18), at(23)].map(nexaMode)).toEqual(["morning", "morning", "afternoon", "afternoon", "evening", "evening"]);
  });
});

describe("durations", () => {
  it("reads in minutes under an hour and in hours and minutes above", () => {
    expect([0, 1, 45, 59, 60, 61, 85, 120, 150].map(durationText)).toEqual(["0 phút", "1 phút", "45 phút", "59 phút", "1 giờ", "1 giờ 1 phút", "1 giờ 25 phút", "2 giờ", "2 giờ 30 phút"]);
    expect(durationText(44.6)).toBe("45 phút");
  });
});

describe("an empty day", () => {
  it("has nothing to score, says so, and still ends with something to do", () => {
    const s = buildNexaSummary(input());
    expect(s).toMatchObject({ empty: true, score: null, band: null, doneCount: 0, next: [] });
    expect(s.parts.every((p) => p.value === null)).toBe(true);
    expect(s.lines.at(-1)).toMatch(/Mai bắt đầu lại/);
  });
});

describe("the tasks part", () => {
  it("counts what was finished today against what was finished plus what is still due today or overdue", () => {
    const s = buildNexaSummary(
      input({
        tasks: [task("a", { status: "done" }), task("b", { status: "done" }), task("c"), task("d", { date: "2026-11-25" }), task("later", { date: "2026-12-05" })],
        doneTodayIds: ["a", "b"],
      }),
    );
    expect(part(s, "tasks")).toMatchObject({ value: 0.5, detail: "2/4 việc" }); // c and d (overdue) are still due; "later" is not
    expect(s.doneCount).toBe(2);
  });
  it("does not count a task that is done but was finished on another day", () => {
    const s = buildNexaSummary(input({ tasks: [task("old", { status: "done" }), task("new")], doneTodayIds: [] }));
    expect(s.doneCount).toBe(0);
    expect(part(s, "tasks").detail).toBe("0/1 việc");
  });
  it("ignores the habits the streak keeps in the same list", () => {
    const s = buildNexaSummary(input({ tasks: [task("a", { status: "done" })], doneTodayIds: ["a", "habit:h1", "habit:h2"] }));
    expect(s.doneCount).toBe(1);
  });
  it("has no value when no task is due and none was finished", () => {
    expect(part(buildNexaSummary(input({ tasks: [task("x", { date: "2026-12-30" })] })), "tasks").value).toBeNull();
  });
  it("lists up to three titles finished today, and up to three to do next (overdue first, then by time)", () => {
    const s = buildNexaSummary(
      input({
        tasks: [
          task("d1", { status: "done", title: "Một" }),
          task("d2", { status: "done", title: "Hai" }),
          task("d3", { status: "done", title: "Ba" }),
          task("d4", { status: "done", title: "Bốn" }),
          task("t2", { date: "2026-11-27", time: "20:00", title: "Tối" }),
          task("t1", { date: "2026-11-27", time: "09:00", title: "Sáng" }),
          task("o1", { date: "2026-11-24", title: "Quá hạn" }),
          task("t3", { date: "2026-11-27", time: "23:00", title: "Khuya" }),
        ],
        doneTodayIds: ["d1", "d2", "d3", "d4"],
      }),
    );
    expect(s.doneTitles).toEqual(["Một", "Hai", "Ba"]);
    expect(s.next.map((t) => t.title)).toEqual(["Quá hạn", "Sáng", "Tối"]);
  });
});

describe("the other parts", () => {
  it("habits: done over scheduled today, nothing when none is scheduled", () => {
    expect(part(buildNexaSummary(input({ habits: { done: 3, total: 4 } })), "habits")).toMatchObject({ value: 0.75, detail: "3/4 thói quen" });
    expect(part(buildNexaSummary(input()), "habits").value).toBeNull();
  });
  it("cards: half accuracy and half how many of the cards that were due got answered", () => {
    const s = buildNexaSummary(input({ review: { n: 8, right: 6, dueLeft: 8 } }));
    expect(part(s, "learn").value).toBeCloseTo(0.5 * 0.75 + 0.5 * 0.5, 5);
    expect(part(s, "learn").detail).toBe("8 thẻ · nhớ đúng 75%");
  });
  it("cards: due and none answered is a zero; none due and none answered is nothing to measure", () => {
    expect(part(buildNexaSummary(input({ review: { n: 0, right: 0, dueLeft: 5 } })), "learn")).toMatchObject({ value: 0, detail: "5 thẻ đến hạn" });
    expect(part(buildNexaSummary(input()), "learn").value).toBeNull();
  });
  it("focus: minutes over the goal, capped at 1, and a real zero once the timer was used", () => {
    expect(part(buildNexaSummary(input({ focusMinutes: 60, focusUsed: true })), "focus")).toMatchObject({ value: 0.5, detail: "1 giờ / 2 giờ" });
    expect(part(buildNexaSummary(input({ focusMinutes: 300 })), "focus").value).toBe(1);
    expect(part(buildNexaSummary(input({ focusUsed: true })), "focus").value).toBe(0);
    expect(part(buildNexaSummary(input()), "focus").value).toBeNull();
  });
});

describe("the score", () => {
  it("is the weighted average of the parts that have something to measure, out of 100", () => {
    const s = buildNexaSummary(
      input({ tasks: [task("a", { status: "done" }), task("b")], doneTodayIds: ["a"], habits: { done: 4, total: 4 }, review: { n: 10, right: 10, dueLeft: 0 }, focusMinutes: 120, focusUsed: true }),
    );
    // tasks 0.5 (40), habits 1 (20), cards 1 (20), focus 1 (20)
    expect(s.score).toBe(Math.round(((0.5 * NEXA_WEIGHTS.tasks + NEXA_WEIGHTS.habits + NEXA_WEIGHTS.learn + NEXA_WEIGHTS.focus) / 100) * 100));
    expect(s.score).toBe(80);
    expect(s.band).toBe("great");
  });
  it("shares the weight of a part that is left out among the others", () => {
    const s = buildNexaSummary(input({ habits: { done: 1, total: 2 } })); // only habits: 0.5 → 50, whatever the weights
    expect(s.score).toBe(50);
    expect(s.band).toBe("ok");
  });
  it("is 100 for a day with everything done and 0 for a day with nothing done where something was due", () => {
    expect(buildNexaSummary(input({ habits: { done: 2, total: 2 } })).score).toBe(100);
    expect(buildNexaSummary(input({ tasks: [task("a")], habits: { done: 0, total: 2 } })).score).toBe(0);
  });
  it("has a band for every score: 80, 60, 35 and below", () => {
    const at80 = buildNexaSummary(input({ habits: { done: 4, total: 5 } }));
    const at60 = buildNexaSummary(input({ habits: { done: 3, total: 5 } }));
    const at40 = buildNexaSummary(input({ habits: { done: 2, total: 5 } }));
    const at20 = buildNexaSummary(input({ habits: { done: 1, total: 5 } }));
    expect([at80, at60, at40, at20].map((s) => [s.score, s.band])).toEqual([[80, "great"], [60, "good"], [40, "ok"], [20, "start"]]);
  });
  it("is not shown in the morning while nothing has been done yet, but is as soon as something was", () => {
    const planned = input({ now: at(8), tasks: [task("a"), task("b")], habits: { done: 0, total: 3 } });
    expect(buildNexaSummary(planned)).toMatchObject({ score: null, band: null, mode: "morning" });
    expect(buildNexaSummary({ ...planned, habits: { done: 1, total: 3 } }).score).toBe(Math.round(((1 / 3) * 20) / 60 * 100));
    expect(buildNexaSummary({ ...planned, now: at(20) }).score).toBe(0); // in the evening a zero is real
  });
});

describe("the words", () => {
  it("reads the same for the same numbers, and varies from day to day", () => {
    const a = buildNexaSummary(input({ habits: { done: 5, total: 5 } }));
    expect(buildNexaSummary(input({ habits: { done: 5, total: 5 } })).headline).toBe(a.headline);
    const headlines = new Set(Array.from({ length: 6 }, (_, i) => buildNexaSummary(input({ now: at(20, 20 + i), habits: { done: 5, total: 5 } })).headline));
    expect(headlines.size).toBeGreaterThan(1);
  });
  it("speaks of the plan in the morning, the middle of the day in the afternoon, and the wrap-up in the evening", () => {
    const base = { tasks: [task("a", { title: "Nộp CP3" })] };
    expect(buildNexaSummary(input({ ...base, now: at(8) })).lines.at(-1)).toBe("Nên làm trước: “Nộp CP3”.");
    expect(buildNexaSummary(input({ ...base, now: at(14) })).lines.at(-1)).toBe("Còn 1 việc, thử bắt đầu với “Nộp CP3”.");
    expect(buildNexaSummary(input({ ...base, now: at(21) })).lines.at(-1)).toBe("Còn 1 việc chưa xong: xem việc nào nên dời sang mai.");
  });
  it("sums up the tasks with how many are overdue", () => {
    const s = buildNexaSummary(input({ tasks: [task("a", { status: "done" }), task("b"), task("c", { date: "2026-11-20" })], doneTodayIds: ["a"] }));
    expect(s.lines[0]).toBe("Đã xong 1 việc, còn 2 việc đến hạn (1 quá hạn).");
  });
  it("says it when everything due is done", () => {
    const s = buildNexaSummary(input({ tasks: [task("a", { status: "done" })], doneTodayIds: ["a"] }));
    expect(s.lines[0]).toBe("Đã xong 1 việc, không còn việc nào đến hạn.");
    expect(s.lines.at(-1)).toBe("Không còn việc nào đến hạn. Nghỉ ngơi thôi!");
  });
  it("mentions the habits, the cards, the focus and the streak only when there is something to say", () => {
    const quiet = buildNexaSummary(input({ tasks: [task("a")] }));
    expect(quiet.lines.join(" ")).not.toMatch(/Thói quen|Ôn|tập trung|Chuỗi/);
    const full = buildNexaSummary(input({ habits: { done: 4, total: 4 }, review: { n: 12, right: 9, dueLeft: 3 }, focusMinutes: 130, focusUsed: true, streak: 12 }));
    expect(full.lines).toEqual(
      expect.arrayContaining(["Thói quen: 4/4, đã đủ cả.", "Ôn 12 thẻ, nhớ đúng 75%, còn 3 thẻ đến hạn.", "Đã tập trung 2 giờ 10 phút, đạt mục tiêu.", "Chuỗi lửa: 12 ngày."]),
    );
  });
  it("never shows a name for a task with no title as an empty string", () => {
    const s = buildNexaSummary(input({ now: at(8), tasks: [task("a", { title: "" })] }));
    expect(s.lines.at(-1)).toBe("Nên làm trước: “Việc chưa đặt tên”.");
  });
});
