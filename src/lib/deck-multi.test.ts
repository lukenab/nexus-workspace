import { describe, expect, it } from "vitest";
import { createDeckBody, patchItemBody } from "@/lib/api/learn-schemas";
import { buildItems, blankRow, rowFromDraft, rowFromItem, type EditRow } from "@/lib/deck-edit";
import { checkItem, FULL_LIMITS } from "@/lib/deck-items";
import { diffDecks, itemFromServer, itemToServer, mergeDecks } from "@/lib/learn-sync";
import type { Deck, LearnItem } from "@/types/learn";

const opts = ["Time", "Scope", "Cost", "Fun"];

describe("checkItem with several right answers", () => {
  const raw = (over: Record<string, unknown>) => ({ q: "Chọn 2", opts, ans: 0, ...over });
  it("keeps all the right ones, in order, and makes the answer text from them", () => {
    expect(checkItem("quiz", raw({ ans: 2, multi: [2, 0] }), FULL_LIMITS)).toEqual({ q: "Chọn 2", a: "Time; Cost", opts, ans: 0, multi: [0, 2] });
  });
  it("one right answer in the list is an ordinary question, and the same one twice is one", () => {
    expect(checkItem("quiz", raw({ multi: [3] }), FULL_LIMITS)).toEqual({ q: "Chọn 2", a: "Fun", opts, ans: 3 });
    expect(checkItem("quiz", raw({ multi: [1, 1] }), FULL_LIMITS)).toEqual({ q: "Chọn 2", a: "Scope", opts, ans: 1 });
  });
  it("is nothing when a right answer is not an option", () => {
    expect(checkItem("quiz", raw({ multi: [0, 9] }), FULL_LIMITS)).toBeNull();
  });
  it("a card has no right answers to choose", () => {
    expect(checkItem("cards", { q: "a", a: "b", multi: [0, 1] }, FULL_LIMITS)).toEqual({ q: "a", a: "b" });
  });
});

describe("the deck editor", () => {
  const row = (over: Partial<EditRow>): EditRow => ({ ...blankRow("quiz"), q: "Chọn 2", opts, ...over });
  it("makes an item with two right answers, and positions count only the options that are filled in", () => {
    const { items, problems } = buildItems("quiz", [row({ opts: ["", "Time", "Scope", "Cost"], multi: [1, 3] })], 100, () => "id");
    expect(problems).toEqual([]);
    expect(items[0]).toMatchObject({ opts: ["Time", "Scope", "Cost"], ans: 0, multi: [0, 2], a: "Time; Cost" });
  });
  it("asks for at least two right ones when the box is ticked", () => {
    const { items, problems } = buildItems("quiz", [row({ multi: [1] })], 100);
    expect(items).toEqual([]);
    expect(problems[0].message).toContain("ít nhất 2");
  });
  it("a question with one right answer has no list, and goes back to one when the box is cleared", () => {
    const { items } = buildItems("quiz", [row({ ans: 2, multi: null })], 100);
    expect(items[0].multi).toBeUndefined();
    expect(items[0]).toMatchObject({ ans: 2, a: "Cost" });
  });
  it("opens an item with its right answers, and a draft too", () => {
    const item: LearnItem = { id: "i", q: "q", a: "Time; Cost", opts, ans: 0, multi: [0, 2], ease: 2.5, ivl: 0, dueDay: 1 };
    expect(rowFromItem(item).multi).toEqual([0, 2]);
    expect(rowFromDraft("quiz", { q: "q", a: "x", opts, ans: 1, multi: [1, 2] }).multi).toEqual([1, 2]);
    expect(rowFromDraft("quiz", { q: "q", a: "x", opts, ans: 1 }).multi).toBeNull();
  });
});

describe("the server's check of an item", () => {
  const base = { title: "T", kind: "quiz" as const, subjectId: null, items: [{ q: "q", a: "a", opts, ans: 0, multi: [0, 2], ease: 2.5, ivl: 0, dueDate: "2026-12-01" }] };
  it("takes right answers that are options, different and in order, the first being `ans`", () => {
    expect(createDeckBody.safeParse(base).success).toBe(true);
    for (const multi of [[2, 0], [0, 0], [0, 9], [1, 2], [0]]) {
      expect(createDeckBody.safeParse({ ...base, items: [{ ...base.items[0], multi }] }).success, JSON.stringify(multi)).toBe(false);
    }
  });
  it("takes `[]` in a change to go back to one right answer", () => {
    expect(patchItemBody.safeParse({ multi: [] }).success).toBe(true);
    expect(patchItemBody.safeParse({ ans: 1, multi: [] }).success).toBe(true);
  });
});

describe("the browser and the server agree on the right answers", () => {
  const multi: LearnItem = { id: "i", q: "q", a: "Time; Cost", opts, ans: 0, multi: [0, 2], ease: 2.5, ivl: 0, dueDay: 20_000 };
  const deck = (items: LearnItem[]): Deck => ({ id: "d", subjectId: null, title: "d", kind: "quiz", items, lastAt: 0 });
  it("carries them both ways, and leaves out a list of one", () => {
    expect(itemFromServer(itemToServer(multi))).toEqual(multi);
    expect(itemToServer({ ...multi, multi: [1] }).multi).toBeUndefined();
  });
  it("sends a change to them as a change of the item, and `[]` when they go", () => {
    const before = deck([multi]);
    const toTwo = deck([{ ...multi, ans: 1, multi: [1, 3], a: "Scope; Fun" }]);
    expect(diffDecks(new Map([["d", before]]), [toTwo]).itemsPatch[0].fields).toMatchObject({ ans: 1, multi: [1, 3] });
    const toOne = deck([{ id: "i", q: "q", a: "Cost", opts, ans: 2, ease: 2.5, ivl: 0, dueDay: 20_000 }]);
    expect(diffDecks(new Map([["d", before]]), [toOne]).itemsPatch[0].fields).toMatchObject({ ans: 2, multi: [] });
  });
  it("merges them with the rest of what is written: the browser's edit wins where it changed it", () => {
    const base = deck([multi]);
    const local = deck([{ ...multi, ans: 1, multi: [1, 3], a: "Scope; Fun" }]);
    const server = deck([multi]);
    const merged = mergeDecks(new Map([["d", base]]), [local], [server]);
    expect(merged[0].items[0]).toMatchObject({ ans: 1, multi: [1, 3] });
    const goneLocal = deck([{ id: "i", q: "q", a: "Cost", opts, ans: 2, ease: 2.5, ivl: 0, dueDay: 20_000 }]);
    expect(mergeDecks(new Map([["d", base]]), [goneLocal], [server])[0].items[0].multi).toBeUndefined();
  });
});
