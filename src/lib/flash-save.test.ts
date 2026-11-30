import { describe, expect, it } from "vitest";
import { packFlash, savedFlashProgress, unpackFlash, type FlashRun } from "@/lib/flash-save";

const meta = { deckId: "deck", title: "Bộ", review: false, now: 1_000 };
const entry = (id: string) => ({ deckId: "deck", itemId: id });
const run = (): FlashRun => ({ queue: ["a", "b", "c", "d", "b"].map(entry), pos: 3, right: 2, again: ["deck/b"], graded: { 0: 2, 1: 0, 2: 3 } });
const all = () => true;

describe("writing a round of flashcards down and reading it back", () => {
  it("gives the same round", () => {
    expect(unpackFlash(JSON.parse(JSON.stringify(packFlash(run(), meta))), all)).toEqual(run());
  });
  it("says how far it is", () => {
    expect(savedFlashProgress(packFlash(run(), meta))).toEqual({ done: 3, total: 5 });
  });
  it("drops the cards that are gone and counts the place again", () => {
    const back = unpackFlash(packFlash(run(), meta), (id) => id !== "a")!;
    expect(back.queue.map((e) => e.itemId)).toEqual(["b", "c", "d", "b"]);
    expect(back.pos).toBe(2); // "a" was before the place
    expect(back.graded).toEqual({ 0: 0, 1: 3 }); // what was graded at "b" and "c" moves with them
    expect(back.again).toEqual(["deck/b"]);
  });
  it("forgets a card put back whose card is gone", () => {
    expect(unpackFlash(packFlash(run(), meta), (id) => id !== "b")!.again).toEqual([]);
  });
  it("is nothing when no card is left or the place is at the end", () => {
    expect(unpackFlash(packFlash(run(), meta), () => false)).toBeNull();
    expect(unpackFlash(packFlash({ ...run(), pos: 5 }, meta), all)).toBeNull();
    expect(unpackFlash({ ...packFlash(run(), meta), v: 2 as unknown as 1 }, all)).toBeNull();
  });
});
