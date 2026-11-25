import { describe, expect, it } from "vitest";
import {
  addReview,
  agoText,
  baseName,
  buildQueue,
  gradeItem,
  intervalText,
  learnDay,
  masteryBySubject,
  matchesQuery,
  nextEase,
  nextInterval,
  sampleItems,
  studyTimeText,
  subjectColor,
  subjectList,
  weekSeries,
  weekTotals,
  weekdayLabel,
} from "@/lib/learn";
import type { Deck, LearnItem } from "@/types/learn";

const TODAY = learnDay(new Date(2026, 10, 25)); // Wednesday 25 Nov 2026

const item = (over: Partial<LearnItem> = {}): LearnItem => ({ id: "i", q: "q", a: "a", ease: 2.5, ivl: 4, dueDay: TODAY, ...over });
const deck = (id: string, subject: string, items: LearnItem[]): Deck => ({ id, subject, title: id, kind: "cards", items, lastAt: 0 });

describe("days", () => {
  it("counts calendar days of the visitor's own date, whatever the time", () => {
    expect(learnDay(new Date(2026, 10, 25, 0, 5))).toBe(learnDay(new Date(2026, 10, 25, 23, 55)));
    expect(learnDay(new Date(2026, 10, 26)) - learnDay(new Date(2026, 10, 25))).toBe(1);
    expect(learnDay(new Date(2026, 11, 1)) - learnDay(new Date(2026, 10, 30))).toBe(1);
  });
  it("labels weekdays the Vietnamese way", () => {
    expect(weekdayLabel(TODAY)).toBe("T4");
    expect(weekdayLabel(TODAY + 4)).toBe("CN");
    expect(weekdayLabel(TODAY + 5)).toBe("T2");
  });
  it("says how long ago a document was added", () => {
    const at = (d: number) => new Date(2026, 10, 25 - d, 12).getTime();
    expect(agoText(at(0), TODAY)).toBe("Hôm nay");
    expect(agoText(at(1), TODAY)).toBe("Hôm qua");
    expect(agoText(at(3), TODAY)).toBe("3 ngày trước");
    expect(agoText(at(8), TODAY)).toBe("Tuần trước");
    expect(agoText(at(22), TODAY)).toBe("3 tuần trước");
  });
});

describe("spaced repetition", () => {
  it("Quên: back today, ease −0.2 (never below 1.3)", () => {
    expect(nextInterval(item(), 0)).toBe(0);
    expect(nextEase(2.5, 0)).toBeCloseTo(2.3);
    expect(nextEase(1.4, 0)).toBe(1.3);
  });
  it("Khó: interval ×1.2 (at least a day), ease −0.15", () => {
    expect(nextInterval(item({ ivl: 10 }), 1)).toBe(12);
    expect(nextInterval(item({ ivl: 0 }), 1)).toBe(1);
    expect(nextEase(2.5, 1)).toBeCloseTo(2.35);
  });
  it("Nhớ: a new item waits 2 days, then interval × ease; ease stays", () => {
    expect(nextInterval(item({ ivl: 0 }), 2)).toBe(2);
    expect(nextInterval(item({ ivl: 4 }), 2)).toBe(10);
    expect(nextEase(2.5, 2)).toBe(2.5);
  });
  it("Dễ: a new item waits 4 days, then interval × ease × 1.3; ease +0.15", () => {
    expect(nextInterval(item({ ivl: 0 }), 3)).toBe(4);
    expect(nextInterval(item({ ivl: 4 }), 3)).toBe(13);
    expect(nextEase(2.5, 3)).toBeCloseTo(2.65);
  });
  it("sets the due day from the new interval, using the ease it had before", () => {
    const next = gradeItem(item({ ivl: 4, dueDay: TODAY }), 2, TODAY);
    expect(next).toMatchObject({ ivl: 10, dueDay: TODAY + 10, ease: 2.5 });
    expect(gradeItem(item(), 0, TODAY)).toMatchObject({ ivl: 0, dueDay: TODAY });
  });
  it("shows intervals as today, days or months", () => {
    expect([0, 1, 29, 30, 65].map(intervalText)).toEqual(["Hôm nay", "1 ngày", "29 ngày", "1 tháng", "2 tháng"]);
  });
});

describe("what is due", () => {
  const decks = [
    deck("a", "SWD392", [item({ id: "a1", dueDay: TODAY - 1 }), item({ id: "a2", dueDay: TODAY }), item({ id: "a3", dueDay: TODAY + 1 })]),
    deck("b", "MMA301", [item({ id: "b1", dueDay: TODAY })]),
  ];
  it("queues the due items of the chosen subject, or of every subject", () => {
    expect(buildQueue(decks, TODAY, { subject: "all" }).map((e) => e.itemId)).toEqual(["a1", "a2", "b1"]);
    expect(buildQueue(decks, TODAY, { subject: "MMA301" }).map((e) => e.itemId)).toEqual(["b1"]);
  });
  it("queues a whole deck when it is studied ahead of time", () => {
    expect(buildQueue(decks, TODAY, { subject: "all", deckId: "a", all: true }).map((e) => e.itemId)).toEqual(["a1", "a2", "a3"]);
    expect(buildQueue(decks, TODAY, { subject: "all", deckId: "a" }).map((e) => e.itemId)).toEqual(["a1", "a2"]);
  });
  it("counts learnt items (interval of 7 days or more) per subject", () => {
    const rows = masteryBySubject([deck("a", "SWD392", [item({ ivl: 7 }), item({ ivl: 6 })]), deck("b", "SWD392", [item({ ivl: 30 })]), deck("c", "MMA301", [item({ ivl: 1 })])], "all");
    expect(rows).toEqual([
      { subject: "SWD392", done: 2, total: 3 },
      { subject: "MMA301", done: 0, total: 1 },
    ]);
    expect(masteryBySubject([deck("c", "MMA301", [item()])], "SWD392")).toEqual([]);
  });
});

describe("subjects", () => {
  it("lists the plan's courses, then other subjects of decks and documents, without repeats", () => {
    const docs = [{ id: "d", name: "x.pdf", subject: "Vật lý", ext: "PDF", addedAt: 0 }];
    expect(subjectList(["SWD392", "MMA301"], [deck("a", "Tiếng Anh", []), deck("b", "SWD392", [])], docs)).toEqual(["SWD392", "MMA301", "Tiếng Anh", "Vật lý"]);
  });
  it("gives known subjects their color and the others one of the spare colors", () => {
    const list = ["SWD392", "Vật lý", "Hóa"];
    expect(subjectColor("SWD392", list)).toBe("#7a56c4");
    expect(subjectColor("Vật lý", list)).not.toBe(subjectColor("Hóa", list));
  });
});

describe("review history", () => {
  it("adds answers per day and subject, and forgets days older than 60", () => {
    let log = addReview({}, TODAY - 70, "SWD392", true);
    log = addReview(log, TODAY, "SWD392", true);
    log = addReview(log, TODAY, "SWD392", false);
    log = addReview(log, TODAY, "MMA301", true);
    expect(log[String(TODAY - 70)]).toBeUndefined();
    expect(log[String(TODAY)]).toEqual({ SWD392: { n: 2, right: 1 }, MMA301: { n: 1, right: 1 } });
  });
  it("makes 7 bars ending today, filtered by subject", () => {
    let log = addReview({}, TODAY, "SWD392", true);
    log = addReview(log, TODAY - 6, "MMA301", true);
    log = addReview(log, TODAY - 7, "MMA301", true); // outside the week
    const all = weekSeries(log, TODAY, "all");
    expect(all).toHaveLength(7);
    expect(all.map((b) => b.n)).toEqual([1, 0, 0, 0, 0, 0, 1]);
    expect(all[6]).toMatchObject({ today: true, label: "T4" });
    expect(weekSeries(log, TODAY, "SWD392").map((b) => b.n)).toEqual([0, 0, 0, 0, 0, 0, 1]);
  });
  it("totals the week, with how many were right", () => {
    let log = addReview({}, TODAY, "SWD392", true);
    log = addReview(log, TODAY - 1, "SWD392", false);
    log = addReview(log, TODAY - 9, "SWD392", true);
    expect(weekTotals(log, TODAY, "all")).toEqual({ n: 2, right: 1 });
    expect(weekTotals(log, TODAY, "MMA301")).toEqual({ n: 0, right: 0 });
  });
  it("estimates study time", () => {
    expect(studyTimeText(53)).toBe("22 phút");
    expect(studyTimeText(148)).toBe("1 giờ 2 phút");
    expect(studyTimeText(144)).toBe("1 giờ");
  });
});

describe("documents and sample generation", () => {
  it("searches without caring for case or accents", () => {
    expect(matchesQuery("Đề cương SWD392.pdf", "de cuong")).toBe(true);
    expect(matchesQuery("Đề cương SWD392.pdf", "  SWD ")).toBe(true);
    expect(matchesQuery("Slide Design Pattern.pptx", "cương")).toBe(false);
  });
  it("drops the extension from a file name", () => {
    expect(baseName("Slide Design Pattern.pptx")).toBe("Slide Design Pattern");
    expect(baseName("no extension")).toBe("no extension");
  });
  it("makes sample cards and quiz items that are due today", () => {
    const cards = sampleItems("g1", "Bài 1", "cards", 5, TODAY);
    expect(cards).toHaveLength(5);
    expect(cards.every((c) => c.dueDay === TODAY && c.ivl === 0 && !c.opts)).toBe(true);
    const quiz = sampleItems("g2", "Bài 1", "quiz", 5, TODAY);
    for (const q of quiz) {
      expect(q.opts).toHaveLength(4);
      expect(q.opts![q.ans!]).toBe(q.a);
    }
    expect(new Set([...cards, ...quiz].map((i) => i.id)).size).toBe(10);
  });
});
