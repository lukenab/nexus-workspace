import type { QueueEntry } from "@/lib/learn";
import type { Grade } from "@/types/learn";

/**
 * What a round of flashcards holds, read from its queue and the grades given at each place of it (components/learn/review-session.tsx). A forgotten card is put
 * back at the end of the queue, so the same card can be at two places: here every card counts once.
 */

export const cardKey = (e: QueueEntry) => `${e.deckId}/${e.itemId}`;

/** Every card of the round once, in the order they were first asked. */
export function roundCards(queue: QueueEntry[]): QueueEntry[] {
  const seen = new Set<string>();
  return queue.filter((e) => !seen.has(cardKey(e)) && Boolean(seen.add(cardKey(e))));
}

/** The latest grade of each card that was graded ("deckId/itemId" → grade): the one at its highest place in the queue. */
export function latestGrades(queue: QueueEntry[], graded: Record<number, Grade>): Map<string, Grade> {
  const out = new Map<string, Grade>();
  queue.forEach((e, place) => {
    if (graded[place] !== undefined) out.set(cardKey(e), graded[place]);
  });
  return out;
}

/** The cards whose latest grade is "Quên" or "Khó": what is not yet known well. */
export function unsureCards(queue: QueueEntry[], graded: Record<number, Grade>): QueueEntry[] {
  const latest = latestGrades(queue, graded);
  return roundCards(queue).filter((e) => (latest.get(cardKey(e)) ?? 2) <= 1);
}

/** The part of a running round that an answer changes (`Run` in components/learn/review-session.tsx). */
export type Answered = { queue: QueueEntry[]; pos: number; right: number; again: string[]; graded: Record<number, Grade> };

/**
 * "Hoàn tác": the run as it was before the grade given at `place`. `putBack`: that grade had put a copy of the card at the end of the queue (taken off again);
 * `remembered`: it had counted as remembered. The round stands on that card again.
 */
export function takeBack<T extends Answered>(run: T, { place, putBack, remembered }: { place: number; putBack: boolean; remembered: boolean }): T {
  const graded = { ...run.graded };
  delete graded[place];
  const entry = run.queue[place];
  return {
    ...run,
    pos: place,
    graded,
    right: run.right - (remembered ? 1 : 0),
    queue: putBack ? run.queue.slice(0, -1) : run.queue,
    again: putBack && entry ? run.again.filter((k) => k !== cardKey(entry)) : run.again,
  };
}

export function shuffled<T>(list: T[], rng: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
