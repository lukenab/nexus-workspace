import { describe, expect, it } from "vitest";
import { latestGrades, roundCards, shuffled, unsureCards } from "@/lib/flash-round";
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
