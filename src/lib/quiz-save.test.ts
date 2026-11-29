import { describe, expect, it } from "vitest";
import { answer, isDone, move, startRun, type QuizRun } from "@/lib/quiz-run";
import { isExpired, packRun, SAVED_RUN_DAYS, savedSummary, unpackRun, type SavedRun } from "@/lib/quiz-save";

const meta = { deckId: "deck", title: "Bộ", review: false, options: { shuffle: false, hardOnly: false, reverse: false }, now: 1_000 };
const src = (n: number, extra: Record<string, unknown> = {}) => Array.from({ length: n }, (_, i) => ({ deckId: "deck", itemId: `c${i}`, opts: ["Đúng", "Sai", `Khác ${i}`], ans: 0, ...extra }));
const keep = () => 0.99;
const all = () => true;

/** A round with c0 answered wrongly, c1 right, and the third question waiting. */
function midway(): QuizRun {
  let run = startRun(src(6), "spaced", true);
  run = answer(run, 1, keep).run; // c0 wrong
  run = move(run, 1);
  run = answer(run, 0, keep).run; // c1 right
  return move(run, 1);
}

describe("writing a round down and reading it back", () => {
  it("gives the same round", () => {
    const run = midway();
    const back = unpackRun(JSON.parse(JSON.stringify(packRun(run, meta))) as SavedRun, all);
    expect(back).toEqual(run);
  });
  it("keeps each text once, however many questions use it", () => {
    const saved = packRun(startRun(src(50), "quick", false), meta);
    expect(saved.texts.filter((t) => t === "Đúng")).toHaveLength(1);
    expect(saved.texts.length).toBe(2 + 50);
  });
  it("keeps a question asked the other way round", () => {
    const run = startRun(src(2, { q: "Định nghĩa" }), "quick", false);
    const back = unpackRun(packRun(run, meta), all)!;
    expect(back.slots.map((s) => s.q)).toEqual(["Định nghĩa", "Định nghĩa"]);
  });
  it("says how far it is without building it", () => {
    expect(savedSummary(packRun(midway(), meta))).toEqual({ cleared: 1, cards: 6 });
  });
});

describe("a deck that changed since", () => {
  it("drops the cards that are gone and counts the way again from where the person was", () => {
    const run = midway(); // slots: c0(wrong, answered) c1(answered) c2 ... with c0's repeat after 4 others; pos = 2
    const back = unpackRun(packRun(run, meta), (id) => id !== "c0")!;
    expect(back.slots.some((s) => s.itemId === "c0")).toBe(false);
    expect(back.items["deck/c0"]).toBeUndefined();
    expect(back.pos).toBe(1); // c0's slot before the position went, so one answered question is before it
    expect(back.slots[back.pos].itemId).toBe("c2");
  });
  it("is nothing when no card is left, or when everything before the end was dropped", () => {
    expect(unpackRun(packRun(midway(), meta), () => false)).toBeNull();
    const done = startRun(src(1), "quick", false);
    const finished = move(answer(done, 0, keep).run, 1);
    expect(isDone(finished)).toBe(true);
    expect(unpackRun(packRun(finished, meta), all)).toBeNull();
  });
  it("is nothing when the saved text does not make sense", () => {
    const saved = packRun(midway(), meta);
    expect(unpackRun({ ...saved, slots: saved.slots.map((s, i) => (i === 0 ? { ...s, o: [999, 998, 997] } : s)) }, all)).toBeNull();
    expect(unpackRun({ ...saved, slots: saved.slots.map((s, i) => (i === 0 ? { ...s, a: 9 } : s)) }, all)).toBeNull();
    expect(unpackRun({ ...saved, slots: saved.slots.map((s, i) => (i === 0 ? { ...s, p: 9 } : s)) }, all)).toBeNull();
    expect(unpackRun({ ...saved, v: 2 as unknown as 1 }, all)).toBeNull();
  });
});

describe("how old a round may be", () => {
  it("is let go after the days it is kept", () => {
    const saved = packRun(midway(), meta);
    expect(isExpired(saved, saved.savedAt + 1000)).toBe(false);
    expect(isExpired(saved, saved.savedAt + (SAVED_RUN_DAYS + 1) * 86_400_000)).toBe(true);
  });
});
