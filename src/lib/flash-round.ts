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

/** Where the different cards of a round stand now, by the latest grade of each: for the line and the bar of the header. */
export function roundStanding(queue: QueueEntry[], graded: Record<number, Grade>): { total: number; remembered: number; forgotten: number } {
  const latest = [...latestGrades(queue, graded).values()];
  const forgotten = latest.filter((g) => g === 0).length;
  return { total: roundCards(queue).length, remembered: latest.length - forgotten, forgotten };
}

export type RoundSummary = {
  /** Different cards graded at least once, and how many of them were remembered at the first try (Khó, Nhớ or Dễ). */
  seen: number;
  first: number;
  /** Cards of the round that were never graded (passed over). */
  skipped: number;
  /** How many cards got each grade at the first try: [Quên, Khó, Nhớ, Dễ]. */
  counts: [number, number, number, number];
  /** The cards whose first grade was Quên or Khó: the forgotten ones first. */
  weak: QueueEntry[];
};

/** What the end of a round says. Every card counts once, by its first grade: the one at its lowest place in the queue. */
export function summarizeRound(queue: QueueEntry[], graded: Record<number, Grade>): RoundSummary {
  const first = new Map<string, Grade>();
  queue.forEach((e, place) => {
    if (graded[place] !== undefined && !first.has(cardKey(e))) first.set(cardKey(e), graded[place]);
  });
  const cards = roundCards(queue);
  const counts: RoundSummary["counts"] = [0, 0, 0, 0];
  for (const g of first.values()) counts[g] += 1;
  const withGrade = (g: Grade) => cards.filter((e) => first.get(cardKey(e)) === g);
  return { seen: first.size, first: first.size - counts[0], skipped: cards.length - first.size, counts, weak: [...withGrade(0), ...withGrade(1)] };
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
