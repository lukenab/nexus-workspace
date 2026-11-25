import { DeckRow } from "@/components/learn/deck-row";
import { Button } from "@/components/ui/button";
import { ALL_SUBJECTS, LEARN_COPY, RECENT_DECKS } from "@/config/learn";
import { buildQueue, dueIn, estimateMinutes, inSubject } from "@/lib/learn";
import type { Deck } from "@/types/learn";

type Props = {
  decks: Deck[];
  today: number;
  subjects: string[];
  subject: string;
  onSubject: (subject: string) => void;
  /** `deck` null = everything due in the chosen subject. */
  onStart: (deck: Deck | null, review: boolean) => void;
};

/** Ôn tập: how many items are due, a filter per subject, the button to begin, and the decks to carry on with. */
export function ReviewTab({ decks, today, subjects, subject, onSubject, onStart }: Props) {
  const due = buildQueue(decks, today, { subject }).length;
  const perSubject = subjects
    .filter((s) => decks.some((d) => d.subject === s))
    .map((s) => ({ subject: s, due: decks.filter((d) => d.subject === s).reduce((n, d) => n + dueIn(d, today), 0) }));
  const totalDue = perSubject.reduce((n, s) => n + s.due, 0);
  const recent = decks
    .filter((d) => d.lastAt > 0 && inSubject(d.subject, subject))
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
        <div role="group" aria-label={LEARN_COPY.subject} className="-ml-3 flex flex-wrap gap-x-1">
          <button type="button" className="lr-filter" aria-pressed={subject === ALL_SUBJECTS} onClick={() => onSubject(ALL_SUBJECTS)}>
            Tất cả · {totalDue}
          </button>
          {perSubject.map((s) => (
            <button key={s.subject} type="button" className="lr-filter" aria-pressed={subject === s.subject} onClick={() => onSubject(s.subject)}>
              {s.subject} · {s.due}
            </button>
          ))}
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
              <DeckRow key={deck.id} deck={deck} today={today} subjects={subjects} onStart={onStart} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
