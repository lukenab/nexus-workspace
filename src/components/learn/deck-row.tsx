import type { CSSProperties } from "react";
import { KIND_LABEL, LEARN_COPY } from "@/config/learn";
import { dueIn, masteredIn, subjectColor } from "@/lib/learn";
import type { Deck } from "@/types/learn";

type Props = {
  deck: Deck;
  today: number;
  subjects: string[];
  /** `review`: the deck has items due (so the button is "Ôn"); otherwise it is studied ahead ("Học"). */
  onStart: (deck: Deck, review: boolean) => void;
};

/** One line: name and subline | "12 mục · 5 đến hạn" | learnt bar | "Ôn" (items due) or "Học" (study ahead). */
export function DeckRow({ deck, today, subjects, onStart }: Props) {
  const due = dueIn(deck, today);
  const total = deck.items.length;
  const done = masteredIn(deck);
  const review = due > 0;
  const verb = review ? LEARN_COPY.review : LEARN_COPY.study;
  return (
    <div className="lr-row">
      <div className="lr-main">
        <span className="lr-name" title={deck.title}>
          {deck.title}
        </span>
        <span className="lr-sub">
          <span aria-hidden="true" className="lr-dot" style={{ "--hc": subjectColor(deck.subject, subjects) } as CSSProperties} />
          <span className="truncate">
            {deck.subject} · {KIND_LABEL[deck.kind]}
          </span>
        </span>
      </div>
      <div className="lr-meta">
        {total} mục · {due} đến hạn
      </div>
      <div
        className="lr-bar"
        role="progressbar"
        aria-label={`Đã thuộc ${deck.title}`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done} trên ${total} mục`}
      >
        <i style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
      <button type="button" className="lr-ghost" aria-label={`${verb} ${deck.title}`} onClick={() => onStart(deck, review)}>
        {verb}
      </button>
    </div>
  );
}
