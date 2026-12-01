import type { QuizMode, QuizRun, QuizSlot } from "@/lib/quiz-run";
import type { QuizOptions, QuizScope } from "@/lib/quiz-options";

/**
 * A round of multiple choice written down so it can go on later, here or on another device (lib/quiz-progress.ts keeps it). The
 * texts of the options and of questions asked the other way round are kept once in `texts` and the questions point to them, so a deck
 * of several hundred cards stays small. What is NOT kept is the deck itself: a card that has been deleted since is dropped when the
 * round is opened again (`unpackRun`).
 */
export type SavedRun = {
  v: 1;
  deckId: string;
  /** The deck's title when the round began, for the card that offers to go on. */
  title: string;
  mode: QuizMode;
  reshuffle: boolean;
  /** "Ôn" (only what is due) or "Học" (all of it): kept so that "Bắt đầu lại" starts the same kind of round. */
  review: boolean;
  options: Pick<QuizOptions, "shuffle" | "hardOnly" | "reverse">;
  /** What the round is made of (for the line under its title). */
  scope?: QuizScope;
  /** When it was last written, in milliseconds (the newer of a copy here and a copy on the server wins). */
  savedAt: number;
  texts: string[];
  /** One for each time a card is asked: i = card, o = its options (indexes into texts), a = the right one, q = the question when it is not the card's own (-1: it is), p = the option chosen (-1: not answered). A question with two or more right answers also has m = all the right ones and, once answered, ps = all the ones chosen. */
  slots: { id: number; i: string; o: number[]; a: number; q: number; p: number; m?: number[]; ps?: number[] }[];
  pos: number;
  nextId: number;
  /** For each card: [times asked, first answer (0 none, 1 right, 2 wrong), right answers still needed, finished (0 or 1)]. */
  items: Record<string, [number, 0 | 1 | 2, number, 0 | 1]>;
};

/** A round that has not been touched for this long is let go (and what it still owed is graded then). */
export const SAVED_RUN_DAYS = 30;
/** More than this and it is not kept on the server (the browser's own copy is, if it fits). */
export const SAVED_RUN_MAX_BYTES = 200_000;

export type PackMeta = { deckId: string; title: string; review: boolean; options: SavedRun["options"]; scope?: QuizScope; now?: number };

export function packRun(run: QuizRun, meta: PackMeta): SavedRun {
  const texts: string[] = [];
  const index = new Map<string, number>();
  const text = (s: string) => {
    let at = index.get(s);
    if (at === undefined) {
      at = texts.length;
      texts.push(s);
      index.set(s, at);
    }
    return at;
  };
  return {
    v: 1,
    deckId: meta.deckId,
    title: meta.title,
    mode: run.mode,
    reshuffle: run.reshuffle,
    review: meta.review,
    options: meta.options,
    ...(meta.scope ? { scope: meta.scope } : {}),
    savedAt: meta.now ?? Date.now(),
    texts,
    slots: run.slots.map((s) => ({ id: s.id, i: s.itemId, o: s.opts.map(text), a: s.ans, q: s.q === null ? -1 : text(s.q), p: s.picked ?? -1, ...(s.multi ? { m: s.multi } : {}), ...(s.picks ? { ps: s.picks } : {}) })),
    pos: run.pos,
    nextId: run.nextId,
    items: Object.fromEntries(
      Object.entries(run.items).map(([key, st]) => [key.slice(key.indexOf("/") + 1), [st.asked, st.first === "right" ? 1 : st.first === "wrong" ? 2 : 0, st.need, st.done ? 1 : 0] as [number, 0 | 1 | 2, number, 0 | 1]]),
    ),
  };
}

/** How far the saved round is, for the card that offers to go on, without building it. */
export function savedSummary(saved: SavedRun): { cleared: number; cards: number } {
  const all = Object.values(saved.items);
  return { cleared: all.filter((st) => st[3] === 1).length, cards: all.length };
}

export const isExpired = (saved: { savedAt: number }, now = Date.now()) => now - saved.savedAt > SAVED_RUN_DAYS * 86_400_000;

/**
 * The round as it was, without the cards that are no longer in the deck (`valid`: the ids of the cards it has now). Null when nothing
 * is left to do or the saved text does not make sense (an index that points nowhere).
 */
export function unpackRun(saved: SavedRun, valid: (itemId: string) => boolean): QuizRun | null {
  if (saved.v !== 1 || saved.slots.length === 0) return null;
  const deckId = saved.deckId;
  const slots: QuizSlot[] = [];
  let pos = 0;
  for (const [at, s] of saved.slots.entries()) {
    if (!valid(s.i)) continue;
    const opts = s.o.map((k) => saved.texts[k]);
    if (opts.length < 2 || opts.some((x) => typeof x !== "string") || s.a < 0 || s.a >= opts.length || s.p >= opts.length) return null;
    const q = s.q < 0 ? null : saved.texts[s.q];
    if (q === undefined) return null;
    if (s.m && (s.m.length < 2 || s.m.some((x) => x < 0 || x >= opts.length) || s.m[0] !== s.a)) return null;
    if (s.ps && s.ps.some((x) => x < 0 || x >= opts.length)) return null;
    slots.push({ id: s.id, deckId, itemId: s.i, opts, ans: s.a, ...(s.m ? { multi: s.m } : {}), q, picked: s.p < 0 ? null : s.p, ...(s.m && s.ps && s.p >= 0 ? { picks: s.ps } : {}) });
    if (at < saved.pos) pos += 1;
  }
  if (slots.length === 0) return null;
  const items: QuizRun["items"] = {};
  for (const [itemId, st] of Object.entries(saved.items)) {
    if (!valid(itemId)) continue;
    items[`${deckId}/${itemId}`] = { asked: st[0], first: st[1] === 1 ? "right" : st[1] === 2 ? "wrong" : null, need: st[2], done: st[3] === 1 };
  }
  const run: QuizRun = { mode: saved.mode, reshuffle: saved.reshuffle, slots, pos: Math.min(pos, slots.length), nextId: saved.nextId, items };
  return run.pos >= run.slots.length ? null : run;
}
