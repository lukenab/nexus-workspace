import { describe, expect, it } from "vitest";
import { ALL_SUBJECTS } from "@/config/learn";
import {
  addReview,
  buildChoices,
  dueIn,
  isNew,
  resultCounts,
  resultOf,
  restartPass,
  reviewDueIn,
  studyModes,
  canChoose,
  isHard,
  agoText,
  lastStudiedText,
  baseName,
  buildQueue,
  pausedOn,
  planDay,
  dueSplit,
  doneToday,
  dueToday,
  overdueCount,
  spreadOverdue,
  neglected,
  gradedToday,
  gradeItem,
  resetItems,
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
import type { Deck, Grade, LearnItem, ReviewLog } from "@/types/learn";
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

describe("the pass of a deck (resultOf, resultCounts, restartPass)", () => {
  const deckOf = (items: LearnItem[]): Deck => ({ id: "d", subjectId: null, title: "T", kind: "cards", lastAt: 0, items });
  it("reads an item that has no recorded result from its schedule: never answered, forgotten, or anything else", () => {
    expect(resultOf(item({ ivl: 0, ease: 2.5 }))).toBe(0);
    expect(resultOf(item({ ivl: 0, ease: 2.3 }))).toBe(2);
    expect(resultOf(item({ ivl: 1 }))).toBe(1); // even a Khó
    expect(resultOf(item({ ivl: 40 }))).toBe(1);
  });
  it("a recorded result wins over the schedule", () => {
    expect(resultOf(item({ ivl: 40, res: 0 }))).toBe(0);
    expect(resultOf(item({ ivl: 0, ease: 2.5, res: 1 }))).toBe(1);
    expect(resultOf(item({ ivl: 5, res: 2 }))).toBe(2);
  });
  it("grading records the result: Quên is wrong, any other answer is right, and the schedule moves as before", () => {
    expect(gradeItem(item({ ivl: 0, ease: 2.5 }), 0, TODAY)).toMatchObject({ res: 2, ivl: 0 });
    expect(gradeItem(item({ ivl: 0, ease: 2.5, res: 2 }), 2, TODAY)).toMatchObject({ res: 1, ivl: 2 });
    expect(gradeItem(item({ ivl: 4 }), 1, TODAY)).toMatchObject({ res: 1 });
  });
  it("counts right, wrong and not done, and they add up to the size", () => {
    const d = deckOf([
      item({ id: "1", ivl: 0, ease: 2.5 }), // not done
      item({ id: "2", ivl: 0, ease: 2.3 }), // forgotten
      item({ id: "3", ivl: 1 }), // right
      item({ id: "4", ivl: 6, res: 2 }), // recorded wrong
      item({ id: "5", ivl: 40, res: 1 }), // recorded right
      item({ id: "6", ivl: 40, res: 0 }), // a new pass: not done, though the schedule is far on
    ]);
    expect(resultCounts(d)).toEqual({ right: 2, wrong: 2, fresh: 2 });
  });
  it("a deck with nothing in it is all zeros", () => {
    expect(resultCounts(deckOf([]))).toEqual({ right: 0, wrong: 0, fresh: 0 });
  });
  it("a new pass puts every item back to not done and leaves the schedule alone", () => {
    const items = [item({ id: "1", ivl: 9, ease: 2.7, dueDay: TODAY + 9, res: 1 }), item({ id: "2", ivl: 0, ease: 2.3 })];
    const after = restartPass(items);
    expect(after.map((i) => i.res)).toEqual([0, 0]);
    expect(after.map(({ ivl, ease, dueDay }) => [ivl, ease, dueDay])).toEqual([[9, 2.7, TODAY + 9], [0, 2.3, TODAY]]);
    expect(resultCounts(deckOf(after))).toEqual({ right: 0, wrong: 0, fresh: 2 });
    expect(items[0].res).toBe(1);
  });
});

describe("Tạm dừng ôn (a paused deck)", () => {
  const deckOf = (over: Partial<Deck> = {}): Deck => ({ id: "d", subjectId: null, title: "T", kind: "cards", lastAt: 0, items: [item({ id: "1", ivl: 2, dueDay: TODAY - 3 }), item({ id: "2", ivl: 0, ease: 2.5, dueDay: TODAY })], ...over });
  it("is paused until it is resumed, or through the last day it names (that day included)", () => {
    expect(pausedOn(deckOf(), TODAY)).toBe(false);
    expect(pausedOn(deckOf({ paused: true }), TODAY + 400)).toBe(true);
    expect(pausedOn(deckOf({ paused: true, pausedUntil: null }), TODAY)).toBe(true);
    const until = (d: number) => new Date(d * 86_400_000).toISOString().slice(0, 10);
    expect(pausedOn(deckOf({ paused: true, pausedUntil: until(TODAY + 2) }), TODAY + 2)).toBe(true);
    expect(pausedOn(deckOf({ paused: true, pausedUntil: until(TODAY + 2) }), TODAY + 3)).toBe(false);
  });
  it("a paused deck has nothing due, and is left out of the round of the day", () => {
    const plain = deckOf();
    const paused = deckOf({ id: "p", paused: true });
    expect(dueIn(plain, TODAY)).toBe(2);
    expect(dueIn(paused, TODAY)).toBe(0);
    expect(reviewDueIn(paused, TODAY)).toBe(0);
    expect(buildQueue([plain, paused], TODAY, { subject: ALL_SUBJECTS }).map((e) => e.deckId)).toEqual(["d", "d"]);
  });
  it("can still be studied by name, and its schedule is not touched", () => {
    const paused = deckOf({ id: "p", paused: true });
    expect(buildQueue([paused], TODAY, { subject: ALL_SUBJECTS, deckId: "p", all: true })).toHaveLength(2);
    expect(buildQueue([paused], TODAY, { subject: ALL_SUBJECTS, deckId: "p" })).toHaveLength(2);
    expect(paused.items[0]).toMatchObject({ ivl: 2, dueDay: TODAY - 3 });
  });
  it("counts again once the pause is over", () => {
    const until = new Date((TODAY - 1) * 86_400_000).toISOString().slice(0, 10);
    expect(dueIn(deckOf({ paused: true, pausedUntil: until }), TODAY)).toBe(2);
  });
});

describe("the day's round (planDay) and its limits", () => {
  const mk = (id: string, items: Partial<LearnItem>[], over: Partial<Deck> = {}): Deck => ({ id, subjectId: null, title: id, kind: "cards", lastAt: 0, items: items.map((o, i) => item({ id: `${id}-${i}`, ...o })), ...over });
  /** n items seen before, due `late` days ago, then m new ones */
  const decks = (): Deck[] => [
    mk("a", [{ ivl: 3, dueDay: TODAY - 2 }, { ivl: 3, dueDay: TODAY - 9 }, { ivl: 3, dueDay: TODAY }, { ivl: 3, dueDay: TODAY + 4 }]),
    mk("b", [{ ivl: 0, ease: 2.5, dueDay: TODAY }, { ivl: 0, ease: 2.5, dueDay: TODAY }, { ivl: 0, ease: 2.5, dueDay: TODAY }]),
  ];
  const none = { total: 0, fresh: 0 };
  const open = { newPerDay: 0, reviewPerDay: 0 };

  it("holds every due item when there is no limit, the ones seen before first and the longest overdue of them first, then the new ones", () => {
    const plan = planDay(decks(), TODAY, { subject: ALL_SUBJECTS, limits: open, done: none });
    expect(plan.queue.map((e) => `${e.deckId}:${e.itemId}`)).toEqual(["a:a-1", "a:a-0", "a:a-2", "b:b-0", "b:b-1", "b:b-2"]);
    expect(plan).toMatchObject({ review: 3, fresh: 3, waiting: 0 });
  });
  it("takes at most what each limit allows, keeping the longest overdue, and says how many wait", () => {
    const plan = planDay(decks(), TODAY, { subject: ALL_SUBJECTS, limits: { newPerDay: 2, reviewPerDay: 2 }, done: none });
    expect(plan.queue.map((e) => e.itemId)).toEqual(["a-1", "a-0", "b-0", "b-1"]);
    expect(plan).toMatchObject({ review: 2, fresh: 2, waiting: 2 });
  });
  it("counts what was answered today against the limits: answers on new items against the new limit, the others against the review limit", () => {
    const limits = { newPerDay: 2, reviewPerDay: 2 };
    expect(planDay(decks(), TODAY, { subject: ALL_SUBJECTS, limits, done: { total: 3, fresh: 2 } })).toMatchObject({ review: 1, fresh: 0, waiting: 5 });
    expect(planDay(decks(), TODAY, { subject: ALL_SUBJECTS, limits, done: { total: 9, fresh: 2 } }).queue).toEqual([]);
  });
  it("leaves out a paused deck and a subject that was not chosen", () => {
    const [a, b] = decks();
    expect(planDay([a, { ...b, paused: true }], TODAY, { subject: ALL_SUBJECTS, limits: open, done: none }).queue).toHaveLength(3);
    expect(planDay([a, { ...b, subjectId: "s1" }], TODAY, { subject: "s1", limits: open, done: none }).queue).toHaveLength(3);
  });
  it("splits what is due in a deck into the ones to review and the new ones, and a paused deck has neither", () => {
    const [a, b] = decks();
    expect(dueSplit(a, TODAY)).toEqual({ review: 3, fresh: 0 });
    expect(dueSplit(b, TODAY)).toEqual({ review: 0, fresh: 3 });
    expect(dueSplit({ ...b, paused: true }, TODAY)).toEqual({ review: 0, fresh: 0 });
  });
  it("adds up what was answered today over every subject", () => {
    const log: ReviewLog = { [String(TODAY)]: { "": { n: 5, right: 4, fresh: 2 }, s1: { n: 3, right: 3 } }, [String(TODAY - 1)]: { "": { n: 50, right: 50, fresh: 50 } } };
    expect(doneToday(log, TODAY)).toEqual({ total: 8, fresh: 2 });
    expect(doneToday({}, TODAY)).toEqual({ total: 0, fresh: 0 });
  });
  it("counts as due today the length of the round, which is what the summary and the notices say", () => {
    expect(dueToday(decks(), {}, TODAY, open)).toBe(6);
    expect(dueToday(decks(), {}, TODAY, { newPerDay: 1, reviewPerDay: 1 })).toBe(2);
  });
  it("records a first answer on an item as one of the new ones", () => {
    const log = addReview(addReview({}, TODAY, null, true, true), TODAY, null, false);
    expect(log[String(TODAY)][""]).toEqual({ n: 2, right: 1, fresh: 1 });
  });
});

describe("items left long overdue (overdueCount, spreadOverdue, neglected)", () => {
  /** `late` items seen before, each due `days` days ago, and `fresh` new ones due today */
  const left = (id: string, late: number, days: number, fresh = 0, over: Partial<Deck> = {}): Deck => ({
    id,
    subjectId: null,
    title: id,
    kind: "cards",
    lastAt: 0,
    items: [
      ...Array.from({ length: late }, (_, k) => item({ id: `${id}-l${k}`, ivl: 3, dueDay: TODAY - days - k })),
      ...Array.from({ length: fresh }, (_, k) => item({ id: `${id}-n${k}`, ivl: 0, ease: 2.5, dueDay: TODAY })),
    ],
    ...over,
  });
  it("counts the items seen before that are due more than 14 days ago, and not the new ones or the less late", () => {
    expect(overdueCount(left("a", 5, 15, 4), TODAY)).toBe(5);
    expect(overdueCount(left("a", 5, 10, 4), TODAY)).toBe(0);
    expect(overdueCount(left("a", 1, 15), TODAY)).toBe(1);
    expect(overdueCount(left("a", 1, 14), TODAY)).toBe(0);
  });
  it("spreads them evenly over 7 days from today, the longest overdue first, touching only the due day", () => {
    const deck = left("a", 14, 20, 3);
    const moves = spreadOverdue(deck, TODAY);
    expect(moves.size).toBe(14);
    const days = [...moves.entries()].sort((a, b) => deck.items.findIndex((i) => i.id === b[0]) - deck.items.findIndex((i) => i.id === a[0])).map(([, d]) => d);
    // a-l13 is the longest overdue (due 33 days ago): it comes first; two items a day
    expect(moves.get("a-l13")).toBe(TODAY);
    expect(moves.get("a-l0")).toBe(TODAY + 6);
    const perDay = new Map<number, number>();
    for (const d of moves.values()) perDay.set(d, (perDay.get(d) ?? 0) + 1);
    expect([...perDay.keys()].sort()).toEqual([TODAY, TODAY + 1, TODAY + 2, TODAY + 3, TODAY + 4, TODAY + 5, TODAY + 6]);
    expect([...perDay.values()]).toEqual([2, 2, 2, 2, 2, 2, 2]);
    expect(days.length).toBe(14);
    expect([...moves.keys()].some((id) => id.includes("-n"))).toBe(false);
    expect(spreadOverdue(left("a", 0, 20, 5), TODAY).size).toBe(0);
  });
  it("offers a deck with 20 or more long-overdue items, the most late first, at most two, never a paused one", () => {
    const a = left("a", 25, 20);
    const b = left("b", 40, 30);
    const c = left("c", 21, 16);
    const small = left("small", 19, 30);
    const paused = left("p", 50, 30, 0, { paused: true });
    expect(neglected([a, b, c, small, paused], TODAY).map((o) => [o.deck.id, o.late])).toEqual([["b", 40], ["a", 25]]);
    expect(neglected([small], TODAY)).toEqual([]);
  });
});

describe("a card moves forward at most once a day", () => {
  const fresh = () => item({ ivl: 0 });
  const answer = (grades: Grade[], start = fresh()) => grades.reduce((i, g) => gradeItem(i, g, TODAY), start);
  it.each([
    { name: "Nhớ, Nhớ, Nhớ", grades: [2, 2, 2] as Grade[], days: 2, ease: 2.5 },
    { name: "Quên, then Dễ", grades: [0, 3] as Grade[], days: 1, ease: 2.3 },
    { name: "Quên, Quên, Nhớ", grades: [0, 0, 2] as Grade[], days: 1, ease: 2.3 },
    { name: "Nhớ, Quên, Nhớ", grades: [2, 0, 2] as Grade[], days: 1, ease: 2.3 },
  ])("$name on one day", ({ grades, days, ease }) => {
    const out = answer(grades);
    expect(out.ivl).toBe(days);
    expect(out.dueDay).toBe(TODAY + days);
    expect(out.ease).toBeCloseTo(ease);
  });
  it("goes on as before on later days: Nhớ on day 0, 2 and 7", () => {
    const a = gradeItem(fresh(), 2, TODAY);
    const b = gradeItem(a, 2, TODAY + 2);
    const c = gradeItem(b, 2, TODAY + 7);
    expect([a.ivl, b.ivl, c.ivl]).toEqual([2, 5, 13]);
  });
  it("Quên on one day and Nhớ on the next is 2 days", () => {
    expect(gradeItem(gradeItem(fresh(), 0, TODAY), 2, TODAY + 1)).toMatchObject({ ivl: 2, dueDay: TODAY + 3 });
  });
  it("knows whether an item was answered today: never for a new one", () => {
    expect(gradedToday(fresh(), TODAY)).toBe(false);
    expect(gradedToday(gradeItem(fresh(), 2, TODAY), TODAY)).toBe(true);
    expect(gradedToday(gradeItem(fresh(), 0, TODAY), TODAY)).toBe(true);
    expect(gradedToday(gradeItem(fresh(), 2, TODAY), TODAY + 1)).toBe(false);
  });
});

describe("resetting a deck", () => {
  it("makes every item new again and leaves what is written on it", () => {
    const items = [item({ id: "1", ivl: 9, ease: 2.7, dueDay: TODAY + 9, res: 1, ex: "note" }), item({ id: "2", ivl: 0, ease: 2.3, res: 2 })];
    const out = resetItems(items, TODAY);
    expect(out).toEqual([
      { id: "1", q: "q", a: "a", ex: "note", ivl: 0, ease: 2.5, dueDay: TODAY, res: 0 },
      { id: "2", q: "q", a: "a", ivl: 0, ease: 2.5, dueDay: TODAY, res: 0 },
    ]);
    expect(out.every((i) => isNew(i) && !gradedToday(i, TODAY))).toBe(true);
  });
});
