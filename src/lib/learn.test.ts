import { describe, expect, it } from "vitest";
import {
  addReview,
  buildChoices,
  dueIn,
  isNew,
  resultCounts,
  reviewDueIn,
  studyModes,
  canChoose,
  isHard,
  agoText,
  lastStudiedText,
  baseName,
  buildQueue,
  gradeItem,
  intervalText,
  learnDay,
  masteryBySubject,
  inSubject,
  matchesQuery,
  nextEase,
  nextInterval,
  studyTimeText,
  weekSeries,
  weekTotals,
  weekdayLabel,
} from "@/lib/learn";
import type { Deck, LearnItem } from "@/types/learn";
import type { Subject } from "@/types/subjects";

const TODAY = learnDay(new Date(2026, 10, 25)); // Wednesday 25 Nov 2026

const item = (over: Partial<LearnItem> = {}): LearnItem => ({ id: "i", q: "q", a: "a", ease: 2.5, ivl: 4, dueDay: TODAY, ...over });
const deck = (id: string, subjectId: string | null, items: LearnItem[]): Deck => ({ id, subjectId, title: id, kind: "cards", items, lastAt: 0 });
const subj = (id: string, name: string): Subject => ({ id, name, color: "#7a56c4", archivedAt: null, createdAt: "2026-11-01T00:00:00Z" });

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
  it("says when a deck was last studied, or that it never was", () => {
    const at = (d: number) => new Date(2026, 10, 25 - d, 12).getTime();
    expect(lastStudiedText(at(0), TODAY)).toBe("Ôn lần cuối: 12:00"); // today shows just the time
    expect(lastStudiedText(new Date(2026, 10, 25, 9, 5).getTime(), TODAY)).toBe("Ôn lần cuối: 09:05");
    expect(lastStudiedText(new Date(2026, 10, 25, 23, 59).getTime(), TODAY)).toBe("Ôn lần cuối: 23:59");
    expect(lastStudiedText(at(1), TODAY)).toBe("Ôn lần cuối: hôm qua");
    expect(lastStudiedText(at(3), TODAY)).toBe("Ôn lần cuối: 3 ngày trước");
    expect(lastStudiedText(at(8), TODAY)).toBe("Ôn lần cuối: tuần trước");
    expect(lastStudiedText(0, TODAY)).toBe("Chưa học");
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
    deck("a", "s1", [item({ id: "a1", dueDay: TODAY - 1 }), item({ id: "a2", dueDay: TODAY }), item({ id: "a3", dueDay: TODAY + 1 })]),
    deck("b", "s2", [item({ id: "b1", dueDay: TODAY })]),
    deck("n", null, [item({ id: "n1", dueDay: TODAY })]),
  ];
  it("queues the due items of the chosen subject, or of every subject", () => {
    expect(buildQueue(decks, TODAY, { subject: "all" }).map((e) => e.itemId)).toEqual(["a1", "a2", "b1", "n1"]);
    expect(buildQueue(decks, TODAY, { subject: "s2" }).map((e) => e.itemId)).toEqual(["b1"]);
  });
  it("queues a whole deck when it is studied ahead of time", () => {
    expect(buildQueue(decks, TODAY, { subject: "all", deckId: "a", all: true }).map((e) => e.itemId)).toEqual(["a1", "a2", "a3"]);
    expect(buildQueue(decks, TODAY, { subject: "all", deckId: "a" }).map((e) => e.itemId)).toEqual(["a1", "a2"]);
  });
  it("counts learnt items (interval of 7 days or more) for each subject given, and skips decks with no subject or an unknown one", () => {
    const s1 = subj("s1", "SWD392");
    const s2 = subj("s2", "MMA301");
    const list = [deck("a", "s1", [item({ ivl: 7 }), item({ ivl: 6 })]), deck("b", "s1", [item({ ivl: 30 })]), deck("c", "s2", [item({ ivl: 1 })]), deck("d", null, [item({ ivl: 9 })]), deck("e", "gone", [item({ ivl: 9 })])];
    expect(masteryBySubject(list, [s1, s2], "all")).toEqual([
      { subject: s1, done: 2, total: 3 },
      { subject: s2, done: 0, total: 1 },
    ]);
    expect(masteryBySubject(list, [s1, s2], "s1")).toEqual([{ subject: s1, done: 2, total: 3 }]);
    // an archived subject is simply not in the list that is passed
    expect(masteryBySubject(list, [s2], "all")).toEqual([{ subject: s2, done: 0, total: 1 }]);
    expect(masteryBySubject([deck("c", "s2", [item()])], [s1, s2], "s1")).toEqual([]);
  });
});

describe("the subject filter", () => {
  it("matches by id, treats no subject as its own, and lets \"all\" through", () => {
    expect(inSubject("s1", "all")).toBe(true);
    expect(inSubject(null, "all")).toBe(true);
    expect(inSubject("s1", "s1")).toBe(true);
    expect(inSubject("s1", "s2")).toBe(false);
    expect(inSubject(null, "s1")).toBe(false);
  });
});

describe("review history", () => {
  it("adds answers per day and subject, and forgets days older than 60", () => {
    let log = addReview({}, TODAY - 70, "s1", true);
    log = addReview(log, TODAY, "s1", true);
    log = addReview(log, TODAY, "s1", false);
    log = addReview(log, TODAY, "s2", true);
    log = addReview(log, TODAY, null, true);
    expect(log[String(TODAY - 70)]).toBeUndefined();
    expect(log[String(TODAY)]).toEqual({ s1: { n: 2, right: 1 }, s2: { n: 1, right: 1 }, "": { n: 1, right: 1 } });
  });
  it("makes 7 bars ending today, filtered by subject", () => {
    let log = addReview({}, TODAY, "s1", true);
    log = addReview(log, TODAY - 6, "s2", true);
    log = addReview(log, TODAY - 7, "s2", true); // outside the week
    const all = weekSeries(log, TODAY, "all");
    expect(all).toHaveLength(7);
    expect(all.map((b) => b.n)).toEqual([1, 0, 0, 0, 0, 0, 1]);
    expect(all[6]).toMatchObject({ today: true, label: "T4" });
    expect(weekSeries(log, TODAY, "s1").map((b) => b.n)).toEqual([0, 0, 0, 0, 0, 0, 1]);
  });
  it("totals the week, with how many were right", () => {
    let log = addReview({}, TODAY, "s1", true);
    log = addReview(log, TODAY - 1, "s1", false);
    log = addReview(log, TODAY - 9, "s1", true);
    expect(weekTotals(log, TODAY, "all")).toEqual({ n: 2, right: 1 });
    expect(weekTotals(log, TODAY, "s2")).toEqual({ n: 0, right: 0 });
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
});

describe("the color of a document's badge", () => {
  it("has a kind for each type the screens show, whatever the letter case, and 'other' for anything else", async () => {
    const { docKind } = await import("@/lib/learn");
    expect(["PDF", "DOCX", "PPTX", "ẢNH"].map(docKind)).toEqual(["pdf", "docx", "pptx", "img"]);
    expect(docKind("pdf")).toBe("pdf");
    expect(docKind("ảnh")).toBe("img");
    expect(docKind("ZIP")).toBe("other");
  });
});

describe("multiple choice made from cards", () => {
  const card = (id: string, a: string) => ({ id, q: `Hỏi ${id}?`, a, ease: 2.5, ivl: 0, dueDay: 0 });
  const deckOf = (answers: string[], kind: "cards" | "quiz" = "cards"): Deck => ({ id: "d", subjectId: null, title: "T", kind, lastAt: 0, items: answers.map((a, i) => card(`i${i}`, a)) });
  // a rng that always answers the same makes the shuffle repeatable
  const fixed = () => 0.3;

  it("needs a deck of cards with at least four different answers", () => {
    expect(canChoose(deckOf(["a", "b", "c", "d"]))).toBe(true);
    expect(canChoose(deckOf(["a", "b", "c"]))).toBe(false);
    expect(canChoose(deckOf(["a", "A ", "b", "c"]))).toBe(false); // the same answer twice does not count twice
    expect(canChoose(deckOf(["a", "b", "c", "d"], "quiz"))).toBe(false);
  });
  it("gives each card four options with its own answer among them and the right position", () => {
    const deck = deckOf(["một", "hai", "ba", "bốn", "năm", "sáu"]);
    const choices = buildChoices(deck, fixed);
    expect(Object.keys(choices)).toHaveLength(6);
    for (const item of deck.items) {
      const c = choices[item.id];
      expect(c.opts).toHaveLength(4);
      expect(new Set(c.opts).size).toBe(4);
      expect(c.opts[c.ans]).toBe(item.a);
      expect(c.opts.every((o) => deck.items.some((i) => i.a === o))).toBe(true);
    }
  });
  it("never offers an answer that says the same as the right one, and skips a card that has too few others", () => {
    const deck = deckOf(["Paris", "paris ", "Rome", "Lyon", "Nice"]);
    const choices = buildChoices(deck, fixed);
    expect(choices.i0.opts.filter((o) => o.trim().toLowerCase() === "paris")).toHaveLength(1);
    expect(Object.keys(buildChoices(deckOf(["a", "b", "c"]), fixed))).toEqual([]);
  });
  it("shuffles with the random numbers it is given", () => {
    const deck = deckOf(["a", "b", "c", "d", "e", "f"]);
    const a = buildChoices(deck, () => 0.0).i0.opts;
    const b = buildChoices(deck, () => 0.99).i0.opts;
    expect(a).not.toEqual(b);
  });
  it("asked the other way round the definition is the question and the terms are the options", () => {
    const deck = deckOf(["một", "hai", "ba", "bốn", "năm"]);
    const choices = buildChoices(deck, fixed, true);
    for (const item of deck.items) {
      const c = choices[item.id];
      expect(c.q).toBe(item.a);
      expect(c.opts).toHaveLength(4);
      expect(c.opts[c.ans]).toBe(item.q);
      expect(c.opts.every((o) => deck.items.some((i) => i.q === o))).toBe(true);
    }
    expect(buildChoices(deck, fixed).i0.q).toBeUndefined(); // the usual way keeps the card's own question
  });
  it("the other way round needs four different questions, not answers", () => {
    const same = deckOf(["a", "b", "c", "d"]).items.map((i) => ({ ...i, q: "cùng một câu" }));
    expect(canChoose({ ...deckOf(["a", "b", "c", "d"]), items: same })).toBe(true);
    expect(canChoose({ ...deckOf(["a", "b", "c", "d"]), items: same }, true)).toBe(false);
    expect(Object.keys(buildChoices({ ...deckOf(["a", "b", "c", "d"]), items: same }, fixed, true))).toEqual([]);
  });
});

describe("hard cards", () => {
  it("are the ones whose ease went down below the start (answered wrongly or found hard)", () => {
    expect(isHard(item({ ease: 2.5 }))).toBe(false);
    expect(isHard(item({ ease: 2.2 }))).toBe(true);
  });
});

describe("new items and what is due to review", () => {
  const it0 = (id: string, over: Partial<{ ease: number; ivl: number; dueDay: number }> = {}) => ({ id, q: "q", a: `a${id}`, ease: 2.5, ivl: 0, dueDay: 100, ...over });
  const deck = (...items: ReturnType<typeof it0>[]): Deck => ({ id: "d", subjectId: null, title: "T", kind: "cards", lastAt: 0, items });

  it("treats an item that was never answered as new, and one that was answered, even with Quên, as seen", () => {
    expect(isNew(it0("1"))).toBe(true);
    expect(isNew(it0("2", { ease: 2.3 }))).toBe(false); // Quên lowers the ease
    expect(isNew(it0("3", { ivl: 2 }))).toBe(false); // Nhớ gives an interval
  });
  it("counts only what was seen before and is due as 'to review': a deck of new cards has none", () => {
    expect(reviewDueIn(deck(it0("1"), it0("2")), 100)).toBe(0);
    expect(dueIn(deck(it0("1"), it0("2")), 100)).toBe(2);
    expect(reviewDueIn(deck(it0("1"), it0("2", { ease: 2.3 }), it0("3", { ivl: 3, dueDay: 100 }), it0("4", { ivl: 3, dueDay: 105 })), 100)).toBe(2);
  });
});

describe("the ways a deck can be studied", () => {
  const card = (id: string, a: string) => ({ id, q: `q${id}`, a, ease: 2.5, ivl: 0, dueDay: 1 });
  const mk = (kind: "cards" | "quiz", answers: string[]): Deck => ({ id: "d", subjectId: null, title: "T", kind, lastAt: 0, items: answers.map((a, i) => card(`i${i}`, a)) });
  it("lists flashcard and multiple choice for a deck of cards with four different answers, flashcard alone for fewer, and multiple choice alone for a quiz", () => {
    expect(studyModes(mk("cards", ["a", "b", "c", "d"]))).toEqual(["flashcard", "quiz"]);
    expect(studyModes(mk("cards", ["a", "b", "c"]))).toEqual(["flashcard"]);
    expect(studyModes(mk("cards", ["a", "a", "a", "a", "b"]))).toEqual(["flashcard"]);
    expect(studyModes(mk("quiz", ["a", "b", "c", "d"]))).toEqual(["quiz"]);
  });
});

describe("resultCounts", () => {
  const deckOf = (items: LearnItem[]): Deck => ({ id: "d", subjectId: null, title: "T", kind: "cards", lastAt: 0, items });
  it("tells right, wrong and never answered apart, and they add up to the size", () => {
    const d = deckOf([
      item({ id: "1", ivl: 0, ease: 2.5 }), // new
      item({ id: "2", ivl: 0, ease: 2.3 }), // last answer was Lại: wrong
      item({ id: "3", ivl: 1 }), // right (even a Khó)
      item({ id: "4", ivl: 6 }), // right
      item({ id: "5", ivl: 40 }), // right
      item({ id: "6", ivl: 0, ease: 2.35 }), // wrong
    ]);
    expect(resultCounts(d)).toEqual({ right: 3, wrong: 2, fresh: 1 });
  });
  it("a deck with nothing in it is all zeros", () => {
    expect(resultCounts(deckOf([]))).toEqual({ right: 0, wrong: 0, fresh: 0 });
  });
});
