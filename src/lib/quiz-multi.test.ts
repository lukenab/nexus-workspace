import { describe, expect, it } from "vitest";
import { savedRunBody } from "@/lib/api/quiz-schemas";
import { answer, move, needed, optionState, slotRight, startRun, type QuizSlot } from "@/lib/quiz-run";
import { packRun, unpackRun, type SavedRun } from "@/lib/quiz-save";

const meta = { deckId: "11111111-1111-4111-8111-111111111111", title: "Bộ", review: false, options: { shuffle: false, hardOnly: false, reverse: false }, now: 1_000 };
const keep = () => 0.99;
/** One question with four options, B and D right (positions 1 and 3), and an ordinary one after it. */
const sources = () => [
  { deckId: "deck", itemId: "m", opts: ["a", "b", "c", "d"], ans: 1, multi: [1, 3] },
  { deckId: "deck", itemId: "s", opts: ["x", "y", "z"], ans: 0 },
];

describe("a question with several right answers", () => {
  it("needs as many options chosen as there are right ones, and nothing happens before", () => {
    const run = startRun(sources(), "spaced", false);
    expect(needed(run.slots[0])).toBe(2);
    expect(needed(run.slots[1])).toBe(1);
    expect(answer(run, 1).run).toBe(run); // one is not enough
    expect(answer(run, [1]).run).toBe(run);
    expect(answer(run, [1, 2, 3]).run).toBe(run); // nor is too many
    expect(answer(run, [1, 1]).run).toBe(run); // the same one twice is one
    expect(answer(run, [1, 9]).run).toBe(run); // an option that is not there
    expect(answer(run, [1, 3]).run).not.toBe(run);
  });

  it("is right only when exactly the right ones are chosen, whatever the order", () => {
    const run = startRun(sources(), "quick", false);
    const right = answer(run, [3, 1]);
    expect(right.run.slots[0]).toMatchObject({ picked: 1, picks: [1, 3] });
    expect(slotRight(right.run.slots[0])).toBe(true);
    expect(right.commits).toEqual([{ deckId: "deck", itemId: "m", grade: 2 }]);
    const partly = answer(run, [1, 2]);
    expect(slotRight(partly.run.slots[0])).toBe(false);
    expect(partly.commits).toEqual([{ deckId: "deck", itemId: "m", grade: 0 }]);
    expect(partly.run.slots).toHaveLength(3); // it comes back once at the end
  });

  it("shows every right option, also the one that was missed, and the wrong one that was chosen", () => {
    const run = startRun(sources(), "quick", false);
    expect(run.slots[0].opts.map((_, i) => optionState(run.slots[0], i))).toEqual(["idle", "idle", "idle", "idle"]);
    const after = answer(run, [1, 2]).run.slots[0];
    expect(after.opts.map((_, i) => optionState(after, i))).toEqual(["idle", "right", "wrong", "right"]);
  });

  it("in a spaced round comes back until it is right twice, and keeps its right answers", () => {
    let run = startRun(sources(), "spaced", false);
    run = answer(run, [0, 1], keep).run; // wrong
    expect(run.slots.filter((s) => s.itemId === "m")).toHaveLength(2);
    expect(run.slots.find((s) => s.id === 2)).toMatchObject({ multi: [1, 3], picked: null });
    expect(run.slots.find((s) => s.id === 2)?.picks).toBeUndefined();
  });

  it("is turned over with the options when they are shuffled for another try, so the right ones stay right", () => {
    for (let seed = 1; seed < 20; seed++) {
      let n = seed;
      const rng = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
      const run = answer(startRun(sources(), "spaced", true), [0, 2], rng).run;
      const again = run.slots.find((s) => s.id === 2) as QuizSlot;
      expect(again.multi?.map((i) => again.opts[i]).sort()).toEqual(["b", "d"]);
      expect(again.ans).toBe(again.multi![0]);
    }
  });

  it("an ordinary question is unchanged: one option, no list", () => {
    let run = startRun(sources(), "quick", false);
    run = move(answer(run, [1, 3]).run, 1);
    const r = answer(run, 0);
    expect(slotRight(r.run.slots[1])).toBe(true);
    expect(r.run.slots[1].picks).toBeUndefined();
    expect(answer(run, [0, 1]).run).toBe(run); // a list is for questions with several right answers
  });

  it("a source with one 'right answer' in a list is an ordinary question", () => {
    const run = startRun([{ deckId: "d", itemId: "i", opts: ["a", "b"], ans: 0, multi: [0] }], "quick", false);
    expect(run.slots[0].multi).toBeUndefined();
  });
});

describe("writing it down", () => {
  const M = "22222222-2222-4222-8222-222222222222";
  const S = "33333333-3333-4333-8333-333333333333";
  const own = () => sources().map((x) => ({ ...x, deckId: meta.deckId, itemId: x.itemId === "m" ? M : S }));
  const answered = () => answer(startRun(own(), "spaced", false), [1, 2]).run;
  it("keeps the right ones and what was chosen, and reads them back", () => {
    const run = answered();
    const saved = packRun(run, meta);
    expect(saved.slots[0]).toMatchObject({ a: 1, m: [1, 3], p: 1, ps: [1, 2] });
    expect(saved.slots[1].m).toBeUndefined();
    expect(unpackRun(JSON.parse(JSON.stringify(saved)) as SavedRun, () => true)).toEqual(run);
  });
  it("is accepted by the server's check, and refused when the lists make no sense", () => {
    const saved = packRun(answered(), meta);
    expect(savedRunBody.safeParse({ state: saved }).success).toBe(true);
    const bad = { ...saved, slots: [{ ...saved.slots[0], m: [1] }, ...saved.slots.slice(1)] };
    expect(savedRunBody.safeParse({ state: bad }).success).toBe(false);
  });
  it("does not read a round whose right answers point outside the options", () => {
    const saved = packRun(answered(), meta);
    const broken = { ...saved, slots: [{ ...saved.slots[0], m: [1, 9] }, ...saved.slots.slice(1)] };
    expect(unpackRun(broken, () => true)).toBeNull();
    const mismatched = { ...saved, slots: [{ ...saved.slots[0], m: [2, 3] }, ...saved.slots.slice(1)] };
    expect(unpackRun(mismatched, () => true)).toBeNull(); // `a` is the first right one
  });
});
