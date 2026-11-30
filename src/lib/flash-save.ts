import type { QueueEntry } from "@/lib/learn";
import type { Grade } from "@/types/learn";

/**
 * A round of flashcards written down so it can go on later, here or on another device (lib/quiz-progress.ts keeps it). What the schedule
 * of each card got is already saved by the grade itself; this is only where the person is in the round: the cards in order (the ones put
 * back after "Quên" are at the end), the place, and what was graded at each place. A card deleted since is dropped when the round is
 * opened again (`unpackFlash`).
 */
export type SavedFlash = {
  v: 1;
  kind: "cards";
  deckId: string;
  title: string;
  /** "Ôn" (only what is due) or "Học" (all of it). */
  review: boolean;
  savedAt: number;
  /** The ids of the cards in the order they are asked. */
  queue: string[];
  pos: number;
  right: number;
  /** The cards already put back once after "Quên". */
  again: string[];
  /** The grade given at each place of the queue ("place" → grade), so going back to a card does not grade it twice. */
  graded: Record<string, Grade>;
};

/** The part of a round of flashcards that is kept (the same as `Run` in components/learn/review-session.tsx without what is on the screen). */
export type FlashRun = { queue: QueueEntry[]; pos: number; right: number; again: string[]; graded: Record<number, Grade> };

export type FlashMeta = { deckId: string; title: string; review: boolean; now?: number };

const keyOf = (deckId: string, itemId: string) => `${deckId}/${itemId}`;

export function packFlash(run: FlashRun, meta: FlashMeta): SavedFlash {
  return {
    v: 1,
    kind: "cards",
    deckId: meta.deckId,
    title: meta.title,
    review: meta.review,
    savedAt: meta.now ?? Date.now(),
    queue: run.queue.map((e) => e.itemId),
    pos: run.pos,
    right: run.right,
    again: run.again.map((k) => k.slice(k.indexOf("/") + 1)),
    graded: Object.fromEntries(Object.entries(run.graded).map(([place, g]) => [place, g])),
  };
}

/** How far the saved round is, for the card that offers to go on. */
export const savedFlashProgress = (saved: SavedFlash): { done: number; total: number } => ({ done: Math.min(saved.pos, saved.queue.length), total: saved.queue.length });

/** The round as it was without the cards that are gone (`valid`: the ids of the cards the deck has now); null when nothing is left to go through. */
export function unpackFlash(saved: SavedFlash, valid: (itemId: string) => boolean): FlashRun | null {
  if (saved.v !== 1 || saved.kind !== "cards") return null;
  const queue: QueueEntry[] = [];
  const moved = new Map<number, number>();
  let pos = 0;
  saved.queue.forEach((itemId, at) => {
    if (!valid(itemId)) return;
    moved.set(at, queue.length);
    queue.push({ deckId: saved.deckId, itemId });
    if (at < saved.pos) pos += 1;
  });
  if (queue.length === 0 || pos >= queue.length) return null;
  const graded: Record<number, Grade> = {};
  for (const [place, g] of Object.entries(saved.graded)) {
    const to = moved.get(Number(place));
    if (to !== undefined) graded[to] = g;
  }
  return { queue, pos, right: saved.right, again: saved.again.filter(valid).map((id) => keyOf(saved.deckId, id)), graded };
}
