import { DeckRow } from "@/components/learn/deck-row";
import { LEARN_COPY } from "@/config/learn";
import { inSubject } from "@/lib/learn";
import type { Deck } from "@/types/learn";
import type { Subject } from "@/types/subjects";

type Props = {
  decks: Deck[];
  today: number;
  byId: (id: string | null) => Subject | null;
  subject: string;
  onStart: (deck: Deck, review: boolean) => void;
  onCreate: () => void;
  onEdit: (deck: Deck) => void;
  onQuiz: (deck: Deck) => void;
  /** AI is on: the button says so. */
  aiOn?: boolean;
};

/** Bộ thẻ: one row per deck (no card around each), and a way to make a new one from a document. */
export function DecksTab({ decks, today, byId, subject, onStart, onCreate, onEdit, onQuiz, aiOn = false }: Props) {
  const shown = decks.filter((d) => inSubject(d.subjectId, subject));
  return (
    <div className="lr-body">
      <div>
        <button type="button" className="lr-ghost -ml-3.5" onClick={onCreate}>
          {aiOn ? "+ Tạo bằng AI" : LEARN_COPY.fromDoc}
        </button>
      </div>
      {shown.length === 0 ? (
        <p className="m-0 py-6 text-center text-[15px] text-muted">{LEARN_COPY.noDecks}</p>
      ) : (
        <div className="lr-list">
          {shown.map((deck) => (
            <DeckRow key={deck.id} deck={deck} today={today} subject={byId(deck.subjectId)} onStart={onStart} onEdit={onEdit} onQuiz={onQuiz} />
          ))}
        </div>
      )}
    </div>
  );
}
