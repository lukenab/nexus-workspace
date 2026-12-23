import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seedDecks, seedDocs, seedLog } from "@/data/sample-learn";
import { dueIn, learnDay, weekTotals } from "@/lib/learn";
import { STREAK_LEARN_KEY } from "@/config/streak";
import { INITIAL_STREAK } from "@/lib/streak";
import { useLearn } from "@/stores/learn-store";
import { useStreak } from "@/stores/streak-store";
import type { Deck } from "@/types/learn";
import { resultOf } from "@/lib/learn";

const NOW = new Date(2026, 10, 25, 12);
const TODAY = learnDay(NOW);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  useLearn.setState({ decks: seedDecks(TODAY, NOW.getTime()), docs: seedDocs(NOW.getTime()), log: seedLog(TODAY) });
});
afterEach(() => vi.useRealTimers());

const deckOf = (id: string) => useLearn.getState().decks.find((d) => d.id === id)!;

describe("documents", () => {
  it("takes one document out of the list and leaves the others", () => {
    const before = useLearn.getState().docs;
    const [gone, ...rest] = before;
    useLearn.getState().removeDoc(gone.id);
    expect(useLearn.getState().docs).toEqual(rest);
    useLearn.getState().removeDoc("not-there");
    expect(useLearn.getState().docs).toEqual(rest);
  });
});

describe("sample data", () => {
  it("has due items, several subjects and a week of history", () => {
    const { decks, log } = useLearn.getState();
    expect(decks.reduce((n, d) => n + dueIn(d, TODAY), 0)).toBeGreaterThan(0);
    expect(decks.length).toBeGreaterThan(3);
    expect(decks.every((d) => d.subjectId === null)).toBe(true); // nobody gets ready-made subjects
    const week = weekTotals(log, TODAY, "all");
    expect(week.n).toBe(53);
    expect(week.right / week.n).toBeGreaterThan(0.6);
  });
  it("gives every quiz item its right answer among the options", () => {
    for (const d of useLearn.getState().decks.filter((x) => x.kind === "quiz")) {
      for (const i of d.items) expect(i.opts![i.ans!]).toBe(i.a);
    }
  });
});

describe("grade", () => {
  it("moves the item to its next due day, logs the answer and marks the deck as studied", () => {
    const before = deckOf("sc");
    const target = before.items[0];
    const dueBefore = dueIn(before, TODAY);
    useLearn.getState().grade("sc", target.id, 3, true, TODAY);
    const after = deckOf("sc");
    const changed = after.items[0];
    expect(changed.ivl).toBeGreaterThanOrEqual(4);
    expect(changed.dueDay).toBe(TODAY + changed.ivl);
    expect(changed.ease).toBeCloseTo(target.ease + 0.15);
    expect(dueIn(after, TODAY)).toBe(dueBefore - (target.dueDay <= TODAY ? 1 : 0));
    expect(after.lastAt).toBe(NOW.getTime());
    expect(weekTotals(useLearn.getState().log, TODAY, "all").n).toBe(weekTotals(seedLog(TODAY), TODAY, "all").n + 1);
  });
  it("keeps a forgotten item due today", () => {
    const target = deckOf("ex").items[0];
    useLearn.getState().grade("ex", target.id, 0, false, TODAY);
    expect(deckOf("ex").items[0]).toMatchObject({ ivl: 0, dueDay: TODAY });
  });
  it("ignores an item or a deck that is not there", () => {
    const before = useLearn.getState();
    useLearn.getState().grade("nope", "x", 2, true, TODAY);
    useLearn.getState().grade("sc", "nope", 2, true, TODAY);
    expect(useLearn.getState().decks).toBe(before.decks);
    expect(useLearn.getState().log).toBe(before.log);
  });
});

describe("the streak", () => {
  beforeEach(() => useStreak.setState({ ...INITIAL_STREAK }));
  it("is lifted by the first answer of the day, a flashcard or a quiz question, once", () => {
    const first = deckOf("sc").items[0];
    useLearn.getState().grade("sc", first.id, 3, true, TODAY);
    expect(useStreak.getState()).toMatchObject({ count: 1, lastCountedDay: "2026-11-25", todayTaskIds: [STREAK_LEARN_KEY] });
    useLearn.getState().grade("sc", deckOf("sc").items[1].id, 3, true, TODAY);
    expect(useStreak.getState()).toMatchObject({ count: 1, todayTaskIds: [STREAK_LEARN_KEY] });
  });
  it("is not lifted by an answer that is ignored (an item or a deck that is not there)", () => {
    useLearn.getState().grade("nope", "x", 2, true, TODAY);
    useLearn.getState().grade("sc", "nope", 2, true, TODAY);
    expect(useStreak.getState()).toMatchObject({ count: 0, todayTaskIds: [] });
  });
});

describe("adding", () => {
  it("puts a new deck and a new document first", () => {
    useLearn.getState().addDeck({ id: "n", subjectId: null, title: "Mới", kind: "cards", items: [], lastAt: 0 });
    useLearn.getState().addDoc({ id: "nd", name: "Tài liệu mới 1.pdf", subjectId: null, ext: "PDF", addedAt: 1 });
    expect(useLearn.getState().decks[0].id).toBe("n");
    expect(useLearn.getState().docs[0].id).toBe("nd");
  });
});

describe("saving a deck from the editor", () => {
  it("replaces the name, the subject and the items of that deck only, keeping the order of the others", () => {
    const item = (id: string, q: string) => ({ id, q, a: "a", ease: 2.5, ivl: 0, dueDay: 1 });
    const mk = (id: string): Deck => ({ id, subjectId: null, title: id, kind: "cards", lastAt: 7, items: [item(`${id}-1`, "q")] });
    useLearn.setState({ decks: [mk("x"), mk("y")] });
    useLearn.getState().saveDeck("y", { title: "Mới", subjectId: "s1", items: [item("y-1", "Đã sửa"), item("y-2", "Thêm")] });
    const [x, y] = useLearn.getState().decks;
    expect(x.title).toBe("x");
    expect(y).toMatchObject({ id: "y", title: "Mới", subjectId: "s1", kind: "cards", lastAt: 7 });
    expect(y.items.map((i) => i.q)).toEqual(["Đã sửa", "Thêm"]);
  });
});

describe("ungrade", () => {
  const entry = () => ({ deck: deckOf("sc"), item: deckOf("sc").items[0] });
  const tallyOf = (subjectId: string | null) => useLearn.getState().log[String(TODAY)]?.[subjectId ?? ""];

  it("puts the card back where it was, with its result written out, and takes its answer out of the numbers", () => {
    const { deck, item } = entry();
    useLearn.setState({ log: {} });
    const undo = useLearn.getState().grade("sc", item.id, 2, true, TODAY)!;
    useLearn.getState().ungrade(undo);
    const back = deckOf("sc").items[0];
    expect(back).toMatchObject({ ease: item.ease, ivl: item.ivl, dueDay: item.dueDay });
    expect(back.res).toBe(resultOf(item));
    // the entry stays at zero, so the change can be sent
    expect(tallyOf(deck.subjectId)).toEqual({ n: 0, right: 0 });
  });
  it("takes nothing out of the numbers for an answer that was not counted (the second of the day)", () => {
    const { deck, item } = entry();
    useLearn.setState({ log: {} });
    useLearn.getState().grade("sc", item.id, 2, true, TODAY);
    const counted = tallyOf(deck.subjectId);
    const first = deckOf("sc").items[0];
    const again = useLearn.getState().grade("sc", item.id, 0, false, TODAY)!;
    expect(again.counted).toBe(false);
    useLearn.getState().ungrade(again);
    expect(tallyOf(deck.subjectId)).toEqual(counted);
    expect(deckOf("sc").items[0]).toMatchObject({ ivl: first.ivl, ease: first.ease, dueDay: first.dueDay, res: 1 });
  });
});
