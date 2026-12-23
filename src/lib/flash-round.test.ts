import { describe, expect, it } from "vitest";
import { latestGrades, roundCards, roundStanding, shuffled, summarizeRound, takeBack, unsureCards } from "@/lib/flash-round";
import type { Grade } from "@/types/learn";

const at = (itemId: string) => ({ deckId: "d", itemId });
// a, b, c, d, then a and b put back after "Quên"
const queue = [at("a"), at("b"), at("c"), at("d"), at("a"), at("b")];

describe("the cards of a round", () => {
  it("are listed once each, however often they were put back", () => {
    expect(roundCards(queue).map((e) => e.itemId)).toEqual(["a", "b", "c", "d"]);
  });
  it("keeps the latest grade of each card", () => {
    const graded: Record<number, Grade> = { 0: 0, 1: 0, 2: 2, 4: 2 };
    expect([...latestGrades(queue, graded)]).toEqual([["d/a", 2], ["d/b", 0], ["d/c", 2]]);
  });
  it("calls unsure the cards whose latest grade is Quên or Khó, not the ones never graded", () => {
    const graded: Record<number, Grade> = { 0: 0, 1: 0, 2: 1, 4: 3 };
    expect(unsureCards(queue, graded).map((e) => e.itemId)).toEqual(["b", "c"]);
    expect(unsureCards(queue, {})).toEqual([]);
  });
  it("shuffles a copy and loses nothing", () => {
    const list = [1, 2, 3, 4, 5];
    const out = shuffled(list, () => 0);
    expect(out).not.toBe(list);
    expect(out).not.toEqual(list);
    expect([...out].sort()).toEqual(list);
  });
});

describe("taking the last grade back", () => {
  const before = { queue: [at("a"), at("b")], pos: 0, right: 0, again: [] as string[], graded: {} as Record<number, Grade> };
  it("goes back to the card and takes the grade and what it counted", () => {
    const after = { ...before, pos: 1, right: 1, graded: { 0: 2 as Grade } };
    expect(takeBack(after, { place: 0, putBack: false, remembered: true })).toEqual(before);
  });
  it("takes the copy of a forgotten card off the end of the queue again", () => {
    const after = { ...before, pos: 1, queue: [...before.queue, at("a")], again: ["d/a"], graded: { 0: 0 as Grade } };
    expect(takeBack(after, { place: 0, putBack: true, remembered: false })).toEqual(before);
  });
  it("leaves the copy of an earlier forgotten card when the second one is taken back", () => {
    const after = { queue: [at("a"), at("b"), at("a")], pos: 3, right: 1, again: ["d/a"], graded: { 0: 0 as Grade, 2: 2 as Grade } };
    expect(takeBack(after, { place: 2, putBack: false, remembered: true })).toEqual({ ...after, pos: 2, right: 0, graded: { 0: 0 } });
  });
});

describe("the header and the end of a round", () => {
  it("counts each card once by its latest grade while the round runs", () => {
    expect(roundStanding(queue, { 0: 0, 1: 2, 4: 3 })).toEqual({ total: 4, remembered: 2, forgotten: 0 });
    expect(roundStanding(queue, { 0: 0 })).toEqual({ total: 4, remembered: 0, forgotten: 1 });
    expect(roundStanding(queue, {})).toEqual({ total: 4, remembered: 0, forgotten: 0 });
  });
  it("counts each card once by its first grade at the end, the forgotten ones first", () => {
    // a: Quên then Nhớ; b: Khó; c: Dễ; d: passed over
    const out = summarizeRound([at("b"), at("a"), at("c"), at("d"), at("a")], { 0: 1, 1: 0, 2: 3, 4: 2 });
    expect(out).toMatchObject({ seen: 3, first: 2, skipped: 1, counts: [1, 1, 0, 1] });
    expect(out.weak.map((e) => e.itemId)).toEqual(["a", "b"]);
  });
  it("says nothing was graded when every card was passed over", () => {
    expect(summarizeRound(queue, {})).toEqual({ seen: 0, first: 0, skipped: 4, counts: [0, 0, 0, 0], weak: [] });
  });
});
