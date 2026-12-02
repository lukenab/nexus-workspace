import { DeckRow } from "@/components/learn/deck-row";
import { Button } from "@/components/ui/button";
import { LEARN_COPY, RECENT_DECKS } from "@/config/learn";
import { buildQueue, estimateMinutes, inSubject } from "@/lib/learn";
import type { Deck } from "@/types/learn";
import type { Subject } from "@/types/subjects";

type Props = {
  decks: Deck[];
  today: number;
  byId: (id: string | null) => Subject | null;
  /** A subject id, or ALL_SUBJECTS. */
  subject: string;
  /** `deck` null = everything due in the chosen subject. */
  onStart: (deck: Deck | null, review: boolean) => void;
  onEdit: (deck: Deck) => void;
  /** Opens the tab "Bộ thẻ", where every deck is. */
  onSeeAll: () => void;
};

/** Ôn tập: how many items are due (for the subject chosen in the header), the button to begin, and the decks to carry on with (the latest few, and a link to all of them when there are more). */
export function ReviewTab({ decks, today, byId, subject, onStart, onEdit, onSeeAll }: Props) {
  const due = buildQueue(decks, today, { subject }).length;
  const inChosen = decks.filter((d) => inSubject(d.subjectId, subject));
  const recent = inChosen
    .filter((d) => d.lastAt > 0)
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
          <span className="text-base text-muted">{LEARN_COPY.dueUnit}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="primary" disabled={due === 0} onClick={() => onStart(null, true)}>
            {due === 0 ? LEARN_COPY.allDone : LEARN_COPY.start}
          </Button>
          <span className="text-sm text-muted">{due === 0 ? LEARN_COPY.nothingDue : LEARN_COPY.minutes(estimateMinutes(due))}</span>
        </div>
      </div>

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
