import type { Grade } from "@/types/learn";

/**
 * A round of multiple choice (the part of Học tập that is not flipping cards), as plain functions so the rules can be tested:
 *
 *  - "quick" (Luyện nhanh): one pass. A question answered wrongly comes back once at the end; the answer to it then does not matter.
 *  - "spaced" (Học ngắt quãng, like Learn in Quizlet): a question answered wrongly has to be answered right TWICE, each time after
 *    other questions (`SPACING` of them) came in between. A wrong answer in the meantime starts the two over. The round is over when
 *    every question is cleared.
 *
 * What goes to the schedule of the cards (Commit) is one result per card per round: right at the first try = Nhớ; wrong at the
 * first try and then cleared = Khó; wrong and not cleared when the round is left = Quên. The answers in between are not graded again.
 *
 * The questions are `slots`: one place in the order for each time a card is asked. You can go back to the ones answered (to look,
 * not to change), skip one (it goes to the end) and jump to one you already answered.
 */
export type QuizMode = "quick" | "spaced";

/** Questions that must come in between two times the same card is asked. */
export const SPACING = 4;
/** Right answers a wrongly answered card needs in a "spaced" round. */
export const NEED_RIGHT = 2;

export type QuizSlot = {
  id: number;
  deckId: string;
  itemId: string;
  opts: string[];
  ans: number;
  /** The question when it is not the card's own (a round asked the other way round); null = the card's. */
  q: string | null;
  /** The option chosen, null = not answered. */
  picked: number | null;
};

export type QuizSource = { deckId: string; itemId: string; opts: string[]; ans: number; q?: string | null };

type ItemState = { asked: number; first: "right" | "wrong" | null; need: number; done: boolean };

export type QuizRun = {
  mode: QuizMode;
  /** True when the options may be put in another order each time a card comes back (options made from the other cards, not written ones). */
  reshuffle: boolean;
  slots: QuizSlot[];
  pos: number;
  nextId: number;
  items: Record<string, ItemState>;
};

export type Commit = { deckId: string; itemId: string; grade: Grade };

const keyOf = (s: { deckId: string; itemId: string }) => `${s.deckId}/${s.itemId}`;

function shuffledOptions(opts: string[], ans: number, rng: () => number): { opts: string[]; ans: number } {
  const order = opts.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { opts: order.map((i) => opts[i]), ans: order.indexOf(ans) };
}

export function startRun(sources: QuizSource[], mode: QuizMode, reshuffle: boolean): QuizRun {
  const items: Record<string, ItemState> = {};
  const slots: QuizSlot[] = [];
  for (const s of sources) {
    const key = keyOf(s);
    if (items[key]) continue; // a card is asked once to begin with
    items[key] = { asked: 0, first: null, need: 0, done: false };
    slots.push({ id: slots.length, deckId: s.deckId, itemId: s.itemId, opts: s.opts, ans: s.ans, q: s.q ?? null, picked: null });
  }
  return { mode, reshuffle, slots, pos: 0, nextId: slots.length, items };
}

export const isDone = (run: QuizRun) => run.pos >= run.slots.length;
export const totalCards = (run: QuizRun) => Object.keys(run.items).length;
/** Cards that are finished (right at the first try, or cleared). */
export const clearedCards = (run: QuizRun) => Object.values(run.items).filter((i) => i.done).length;
/** Cards answered right the first time they were asked. */
export const rightFirstTry = (run: QuizRun) => Object.values(run.items).filter((i) => i.first === "right").length;
/** Cards answered wrongly the first time they were asked. */
export const wrongFirstTry = (run: QuizRun) => Object.values(run.items).filter((i) => i.first === "wrong").length;

/** The ids of the cards answered wrongly the first time they were asked, in the order they were first asked (for "Ôn lại các câu sai"). */
export const wrongCards = (run: QuizRun): string[] =>
  run.slots.filter((s, i) => run.items[`${s.deckId}/${s.itemId}`]?.first === "wrong" && run.slots.findIndex((x) => x.itemId === s.itemId) === i).map((s) => s.itemId);

/**
 * The progress bar as in Quizlet's Learn: the cards in order are cut into groups (7 cards each, or ten groups when there are many cards) and
 * each group is a segment that fills as its cards are finished: a number from 0 to 1 for each segment.
 */
export function progressSegments(run: QuizRun): number[] {
  const keys = Object.keys(run.items);
  const per = keys.length <= 70 ? 7 : Math.ceil(keys.length / 10);
  const out: number[] = [];
  for (let i = 0; i < keys.length; i += per) {
    const part = keys.slice(i, i + per);
    out.push(part.filter((k) => run.items[k].done).length / part.length);
  }
  return out;
}

/** Index of the first question that has not been answered (the length when all are). */
export const frontier = (run: QuizRun) => {
  const at = run.slots.findIndex((s) => s.picked === null);
  return at < 0 ? run.slots.length : at;
};

/** The current question can be put at the end, because another one is waiting after it. */
export const canSkip = (run: QuizRun) => run.slots[run.pos]?.picked === null && run.slots.slice(run.pos + 1).some((s) => s.picked === null);

export function skip(run: QuizRun): QuizRun {
  if (!canSkip(run)) return run;
  const slots = [...run.slots];
  const [slot] = slots.splice(run.pos, 1);
  slots.push(slot);
  return { ...run, slots };
}

/** Back to the question before (to look at it), or on to the next: on a question that is not answered, "next" skips it. */
export function move(run: QuizRun, delta: 1 | -1): QuizRun {
  if (delta < 0) return { ...run, pos: Math.max(0, run.pos - 1) };
  if (run.slots[run.pos]?.picked === null) return skip(run);
  return { ...run, pos: Math.min(run.slots.length, run.pos + 1) };
}

/** To a question already answered, or to the one that is next to be answered; nothing for the ones beyond. */
export function jump(run: QuizRun, to: number): QuizRun {
  if (to < 0 || to > frontier(run)) return run;
  return { ...run, pos: to };
}

/** Answers the current question (once): the new state and what to put in the schedule of the cards. */
export function answer(run: QuizRun, option: number, rng: () => number = Math.random): { run: QuizRun; commits: Commit[] } {
  const slot = run.slots[run.pos];
  if (!slot || slot.picked !== null || option < 0 || option >= slot.opts.length) return { run, commits: [] };
  const right = option === slot.ans;
  const key = keyOf(slot);
  const st: ItemState = { ...run.items[key] };
  const commits: Commit[] = [];
  const first = st.asked === 0;
  let again = false;
  st.asked += 1;

  if (first) {
    st.first = right ? "right" : "wrong";
    if (right) {
      st.done = true;
      commits.push({ deckId: slot.deckId, itemId: slot.itemId, grade: 2 });
    } else if (run.mode === "quick") {
      commits.push({ deckId: slot.deckId, itemId: slot.itemId, grade: 0 });
      again = true;
    } else {
      st.need = NEED_RIGHT;
      again = true;
    }
  } else if (run.mode === "quick") {
    st.done = true; // it came back once: that is all that was asked
  } else if (right) {
    st.need -= 1;
    if (st.need <= 0) {
      st.done = true;
      commits.push({ deckId: slot.deckId, itemId: slot.itemId, grade: 1 });
    } else again = true;
  } else {
    st.need = NEED_RIGHT;
    again = true;
  }

  const slots = run.slots.map((s, i) => (i === run.pos ? { ...s, picked: option } : s));
  let nextId = run.nextId;
  if (again) {
    // in a "quick" round the card comes back at the end; in a "spaced" one after SPACING other questions (at the end if fewer are left)
    const at = run.mode === "quick" ? slots.length : Math.min(slots.length, run.pos + 1 + SPACING);
    const options = run.reshuffle ? shuffledOptions(slot.opts, slot.ans, rng) : { opts: slot.opts, ans: slot.ans };
    slots.splice(at, 0, { id: nextId++, deckId: slot.deckId, itemId: slot.itemId, opts: options.opts, ans: options.ans, q: slot.q, picked: null });
  }
  return { run: { ...run, slots, nextId, items: { ...run.items, [key]: st } }, commits };
}

/** Leaving the round before it is over: a card answered wrongly in a "spaced" round and not cleared yet counts as forgotten. */
export function closingCommits(run: QuizRun): Commit[] {
  if (run.mode !== "spaced") return [];
  const out: Commit[] = [];
  for (const [key, st] of Object.entries(run.items)) {
    if (st.first === "wrong" && !st.done) {
      const [deckId, itemId] = [key.slice(0, key.indexOf("/")), key.slice(key.indexOf("/") + 1)];
      out.push({ deckId, itemId, grade: 0 });
    }
  }
  return out;
}
