"use client";

import { DeckRow } from "@/components/learn/deck-row";
import { LimitInfo } from "@/components/learn/limit-info";
import { NeglectBanner } from "@/components/learn/neglect-banner";
import { Button } from "@/components/ui/button";
import { LEARN_COPY, RECENT_DECKS } from "@/config/learn";
import { estimateMinutes, inSubject, pausedOn, planDay, type DayLimits, type DoneToday } from "@/lib/learn";
import type { Deck } from "@/types/learn";
import type { Subject } from "@/types/subjects";

type Props = {
  decks: Deck[];
  today: number;
  byId: (id: string | null) => Subject | null;
  /** A subject id, or ALL_SUBJECTS. */
  subject: string;
  /** The most items a day takes in, and what was already answered today (Cài đặt → Học tập). */
  limits: DayLimits;
  done: DoneToday;
  /** `deck` null = everything due in the chosen subject. */
  onStart: (deck: Deck | null, review: boolean) => void;
  onEdit: (deck: Deck) => void;
  /** Opens the tab "Bộ thẻ", where every deck is. */
  onSeeAll: () => void;
};

/** Ôn tập: how many items are due (for the subject chosen in the header), the button to begin, and the decks to carry on with (the latest few, and a link to all of them when there are more). */
export function ReviewTab({ decks, today, byId, subject, limits, done, onStart, onEdit, onSeeAll }: Props) {
  const plan = planDay(decks, today, { subject, limits, done });
  const due = plan.queue.length;
  const inChosen = decks.filter((d) => inSubject(d.subjectId, subject));
  // a deck whose review is paused is out of this page (it stays in Bộ thẻ, where it is resumed)
  const recent = inChosen
    .filter((d) => d.lastAt > 0 && !pausedOn(d, today))
    .sort((a, b) => b.lastAt - a.lastAt)
    .slice(0, RECENT_DECKS);

  return (
    <div className="lr-body">
      <div className="flex flex-col gap-3">
        <h2 className="lr-h">{LEARN_COPY.today}</h2>
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className="lr-big" aria-live="polite">
            {due}
          </span>
          <span className="inline-flex items-center gap-1 text-base text-muted">
            {LEARN_COPY.dueUnit}
            {plan.waiting > 0 && <LimitInfo limits={limits} waiting={plan.waiting} />}
          </span>
        </div>
        {due > 0 && <div className="text-sm font-semibold text-ink">{LEARN_COPY.split(plan.review, plan.fresh)}</div>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="primary" disabled={due === 0} onClick={() => onStart(null, true)}>
            {due === 0 ? LEARN_COPY.allDone : LEARN_COPY.start}
          </Button>
          <span className="text-sm text-muted">{due === 0 ? (plan.waiting > 0 ? LEARN_COPY.limitDone : LEARN_COPY.nothingDue) : LEARN_COPY.minutes(estimateMinutes(due))}</span>
        </div>
      </div>

      <NeglectBanner decks={decks} today={today} />

      {recent.length > 0 && (
        <div className="flex flex-col gap-1">
          <h2 className="lr-h">{LEARN_COPY.keepGoing}</h2>
          <div className="lr-list">
            {recent.map((deck) => (
              <DeckRow key={deck.id} deck={deck} today={today} subject={byId(deck.subjectId)} onStart={onStart} onEdit={onEdit} />
            ))}
          </div>
          {inChosen.length > recent.length && (
            <button type="button" className="lr-ghost self-start" onClick={onSeeAll}>
              {LEARN_COPY.seeAll(inChosen.length)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
