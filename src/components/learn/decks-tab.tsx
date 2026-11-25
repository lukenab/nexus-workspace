import { DeckRow } from "@/components/learn/deck-row";
import { LEARN_COPY } from "@/config/learn";
import { inSubject } from "@/lib/learn";
import type { Deck } from "@/types/learn";

type Props = {
  decks: Deck[];
  today: number;
  subjects: string[];
  subject: string;
  onStart: (deck: Deck, review: boolean) => void;
  onCreate: () => void;
};

/** Bộ thẻ: one row per deck (no card around each), and a way to make a new one from a document. */
export function DecksTab({ decks, today, subjects, subject, onStart, onCreate }: Props) {
  const shown = decks.filter((d) => inSubject(d.subject, subject));
  return (
    <div className="lr-body">
      <div>
        <button type="button" className="lr-ghost -ml-3.5" onClick={onCreate}>
          {LEARN_COPY.fromDoc}
        </button>
      </div>
      {shown.length === 0 ? (
        <p className="m-0 py-6 text-center text-[15px] text-muted">{LEARN_COPY.noDecks}</p>
      ) : (
        <div className="lr-list">
          {shown.map((deck) => (
            <DeckRow key={deck.id} deck={deck} today={today} subjects={subjects} onStart={onStart} />
          ))}
        </div>
      )}
    </div>
  );
}
