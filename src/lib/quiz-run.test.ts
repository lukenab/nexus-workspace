import { describe, expect, it } from "vitest";
import { NEED_RIGHT, SPACING, answer, canSkip, clearedCards, closingCommits, frontier, isDone, jump, move, progressSegments, rightFirstTry, skip, wrongCards, startRun, totalCards, wrongFirstTry, type QuizMode, type QuizRun } from "@/lib/quiz-run";

const src = (n: number) => Array.from({ length: n }, (_, i) => ({ deckId: "d", itemId: `c${i}`, opts: ["a", "b", "c", "d"], ans: 1 }));
const RIGHT = 1;
const WRONG = 0;
const keep = () => 0.99; // a shuffle that leaves things where they are

/** Answers the current question and returns the run and everything committed so far. */
function play(mode: QuizMode, n: number) {
  let run = startRun(src(n), mode, false);
  const commits: { itemId: string; grade: number }[] = [];
  const act = (option: number) => {
    const r = answer(run, option, keep);
    run = r.run;
    commits.push(...r.commits.map((c) => ({ itemId: c.itemId, grade: c.grade })));
  };
  const next = () => (run = move(run, 1));
  return { get run() { return run; }, commits, act, next };
}
const asked = (run: QuizRun) => run.slots.map((s) => s.itemId);

describe("starting a round", () => {
  it("has one question for each card, once, in the order given", () => {
    const run = startRun([...src(3), ...src(3)], "spaced", false);
    expect(asked(run)).toEqual(["c0", "c1", "c2"]);
    expect(totalCards(run)).toBe(3);
    expect(run.pos).toBe(0);
    expect(isDone(run)).toBe(false);
  });
});

describe("quick round (Luyện nhanh)", () => {
  it("a right answer at the first try is Nhớ and the card is done", () => {
    const p = play("quick", 2);
    p.act(RIGHT);
    expect(p.commits).toEqual([{ itemId: "c0", grade: 2 }]);
    expect(clearedCards(p.run)).toBe(1);
  });
  it("a wrong answer is Quên once, and the card comes back once at the end; the repeat is not graded", () => {
    const p = play("quick", 2);
    p.act(WRONG);
    expect(p.commits).toEqual([{ itemId: "c0", grade: 0 }]);
    expect(asked(p.run)).toEqual(["c0", "c1", "c0"]);
    p.next();
    p.act(RIGHT);
    p.next(); // the repeat of c0
    p.act(WRONG);
    expect(p.commits).toEqual([{ itemId: "c0", grade: 0 }, { itemId: "c1", grade: 2 }]);
    expect(asked(p.run)).toHaveLength(3); // it does not come back again
    p.next();
    expect(isDone(p.run)).toBe(true);
    expect(clearedCards(p.run)).toBe(2);
  });
});

describe("spaced round (Học ngắt quãng): wrong, then right twice with other questions in between", () => {
  it("a right answer at the first try is Nhớ at once", () => {
    const p = play("spaced", 3);
    p.act(RIGHT);
    expect(p.commits).toEqual([{ itemId: "c0", grade: 2 }]);
  });

  it("after a wrong answer the card comes back after SPACING other questions, and nothing is graded yet", () => {
    const p = play("spaced", 8);
    p.act(WRONG);
    expect(p.commits).toEqual([]);
    expect(asked(p.run).indexOf("c0", 1)).toBe(1 + SPACING);
    expect(wrongFirstTry(p.run)).toBe(1);
    expect(clearedCards(p.run)).toBe(0);
  });

  it("needs two right answers, each after other questions, and then it is Khó (one result for the card)", () => {
    const p = play("spaced", 12);
    p.act(WRONG);
    p.next();
    for (let i = 0; i < SPACING; i++) {
      expect(p.run.slots[p.run.pos].itemId).not.toBe("c0");
      p.act(RIGHT);
      p.next();
    }
    expect(p.run.slots[p.run.pos].itemId).toBe("c0"); // first time back
    p.act(RIGHT);
    expect(clearedCards(p.run)).toBe(SPACING); // c0 is not cleared after one right answer
    const after = asked(p.run).slice(p.run.pos + 1, p.run.pos + 1 + SPACING);
    expect(after).not.toContain("c0"); // and the next time is after other questions again
    expect(asked(p.run).indexOf("c0", p.run.pos + 1)).toBe(p.run.pos + 1 + SPACING);
    p.next();
    for (let i = 0; i < SPACING; i++) {
      p.act(RIGHT);
      p.next();
    }
    expect(p.run.slots[p.run.pos].itemId).toBe("c0"); // second time back
    p.act(RIGHT);
    expect(p.commits.filter((c) => c.itemId === "c0")).toEqual([{ itemId: "c0", grade: 1 }]);
    expect(NEED_RIGHT).toBe(2);
  });

  it("a wrong answer in between starts the two over, and still only one result is committed in the end", () => {
    const p = play("spaced", 4);
    p.act(WRONG); // c0
    p.next();
    p.act(RIGHT); p.next();
    p.act(RIGHT); p.next();
    p.act(RIGHT); p.next();
    expect(p.run.slots[p.run.pos].itemId).toBe("c0");
    p.act(RIGHT); // 1 of 2
    p.next();
    expect(p.run.slots[p.run.pos].itemId).toBe("c0"); // fewer than SPACING questions left: it comes at the end
    p.act(WRONG); // starts over
    expect(p.commits.filter((c) => c.itemId === "c0")).toEqual([]);
    p.next();
    p.act(RIGHT); p.next();
    p.act(RIGHT);
    expect(p.commits.filter((c) => c.itemId === "c0")).toEqual([{ itemId: "c0", grade: 1 }]);
    expect(isDone(move(p.run, 1))).toBe(true);
  });

  it("when no other question is left the card is asked at the end (nothing to put in between)", () => {
    const p = play("spaced", 1);
    p.act(WRONG);
    expect(asked(p.run)).toEqual(["c0", "c0"]);
  });

  it("leaving the round with a card wrong and not cleared counts it as forgotten (Quên); cleared and right cards add nothing", () => {
    const p = play("spaced", 6);
    p.act(WRONG);
    p.next();
    p.act(RIGHT);
    expect(closingCommits(p.run)).toEqual([{ deckId: "d", itemId: "c0", grade: 0 }]);
    expect(closingCommits(startRun(src(2), "quick", false))).toEqual([]);
  });

  it("the result counts the cards answered right at the first try", () => {
    const p = play("spaced", 3);
    p.act(RIGHT); p.next();
    p.act(WRONG); p.next();
    p.act(RIGHT);
    expect(rightFirstTry(p.run)).toBe(2);
    expect(wrongFirstTry(p.run)).toBe(1);
  });
});

describe("the options of a card that comes back", () => {
  it("are put in another order when they were made from other cards, with the answer following", () => {
    let run = startRun([{ deckId: "d", itemId: "x", opts: ["a", "b", "c", "d"], ans: 1 }, ...src(0)], "spaced", true);
    run = answer(run, 0, () => 0).run; // wrong
    const again = run.slots[run.slots.length - 1];
    expect(again.opts[again.ans]).toBe("b");
    expect(again.opts).not.toEqual(["a", "b", "c", "d"]);
    expect([...again.opts].sort()).toEqual(["a", "b", "c", "d"]);
  });
  it("stay as they were for a quiz written by hand", () => {
    let run = startRun([{ deckId: "d", itemId: "x", opts: ["a", "b", "Tất cả các đáp án trên"], ans: 2 }], "spaced", false);
    run = answer(run, 0).run;
    expect(run.slots[1].opts).toEqual(["a", "b", "Tất cả các đáp án trên"]);
    expect(run.slots[1].ans).toBe(2);
  });
});

describe("going back, skipping and jumping", () => {
  it("back goes to the question before, which can be looked at but not answered again", () => {
    const p = play("spaced", 3);
    p.act(RIGHT);
    p.next();
    const back = move(p.run, -1);
    expect(back.pos).toBe(0);
    const again = answer(back, WRONG);
    expect(again.commits).toEqual([]);
    expect(again.run).toBe(back);
    expect(move(startRun(src(2), "spaced", false), -1).pos).toBe(0); // nowhere before the first
  });

  it("skip puts the question at the end and shows the next one; the last waiting question cannot be skipped", () => {
    let run = startRun(src(3), "spaced", false);
    expect(canSkip(run)).toBe(true);
    run = skip(run);
    expect(asked(run)).toEqual(["c1", "c2", "c0"]);
    expect(run.pos).toBe(0);
    run = answer(run, RIGHT).run;
    run = move(run, 1);
    run = answer(run, RIGHT).run;
    run = move(run, 1);
    expect(asked(run)[run.pos]).toBe("c0");
    expect(canSkip(run)).toBe(false);
    expect(skip(run)).toBe(run);
    expect(move(run, 1)).toBe(run); // "next" on the last unanswered question does not run past it
  });

  it("next on a question that is not answered skips it", () => {
    const run = move(startRun(src(3), "quick", false), 1);
    expect(asked(run)).toEqual(["c1", "c2", "c0"]);
    expect(run.pos).toBe(0);
  });

  it("jumping goes to an answered question or the next to answer, not beyond", () => {
    const p = play("spaced", 5);
    p.act(RIGHT); p.next();
    p.act(RIGHT); p.next();
    expect(frontier(p.run)).toBe(2);
    expect(jump(p.run, 0).pos).toBe(0);
    expect(jump(p.run, 2).pos).toBe(2);
    expect(jump(p.run, 4)).toBe(p.run);
    expect(jump(p.run, -1)).toBe(p.run);
  });

  it("answering the last question and going on is the end of the round", () => {
    const p = play("quick", 1);
    p.act(RIGHT);
    p.next();
    expect(isDone(p.run)).toBe(true);
  });
});

describe("the cards to go over again", () => {
  it("are the ones answered wrongly the first time, each once, in the order they were asked", () => {
    const p = play("spaced", 5);
    p.act(RIGHT); p.next(); // c0
    p.act(WRONG); p.next(); // c1
    p.act(WRONG); p.next(); // c2
    p.act(RIGHT); p.next(); // c3
    p.act(RIGHT); p.next(); // c4
    expect(wrongCards(p.run)).toEqual(["c1", "c2"]);
    expect(wrongCards(startRun(src(3), "quick", false))).toEqual([]);
  });
});

describe("the segments of the progress bar", () => {
  it("are groups of 7 cards, each filling as its cards are finished", () => {
    const p = play("quick", 20);
    expect(progressSegments(p.run)).toEqual([0, 0, 0]);
    for (let i = 0; i < 9; i++) {
      p.act(RIGHT);
      p.next();
    }
    expect(progressSegments(p.run)).toEqual([1, 2 / 7, 0]);
  });
  it("the last group may be short, and a big deck has ten groups at most", () => {
    expect(progressSegments(startRun(src(3), "quick", false))).toEqual([0]);
    expect(progressSegments(startRun(src(310), "quick", false))).toHaveLength(10);
    expect(progressSegments(startRun([], "quick", false))).toEqual([]);
  });
});
