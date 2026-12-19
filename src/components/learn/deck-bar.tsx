import { LEARN_COPY } from "@/config/learn";
import { resultCounts } from "@/lib/learn";
import type { Deck } from "@/types/learn";

/**
 * The bar of a deck row: what was answered fills it, so a deck that was gone through once is a full bar, in two parts, đúng (solid) and sai (hatched: the last answer was "Quên"); a deck of flashcards says "nhớ" and "quên" instead, since nothing in it is right or wrong; what was
 * not answered yet is the track. The line under it says the numbers (`resultCounts`), each count with a dot of its colour in front.
 */
export function DeckBar({ deck }: { deck: Deck }) {
  const total = deck.items.length;
  const { right, wrong, fresh } = resultCounts(deck);
  const done = right + wrong;
  const part = (n: number) => `${total ? (n / total) * 100 : 0}%`;
  const caption =
    total === 0 ? (
      LEARN_COPY.bar.empty
    ) : done === 0 ? (
      LEARN_COPY.bar.fresh(fresh)
    ) : (
      <>
        {right > 0 && (
          <span className="lr-prog-key" data-result="right">
            {LEARN_COPY.bar.right(right, deck.kind)}
          </span>
        )}
        {wrong > 0 && (
          <span className="lr-prog-key" data-result="wrong">
            {LEARN_COPY.bar.wrong(wrong, deck.kind)}
          </span>
        )}
      </>
    );
  return (
    <div className="lr-prog" title={LEARN_COPY.bar.tip(deck.kind)}>
      <div
        className="lr-bar lr-bar--stack"
        role="progressbar"
        aria-label={LEARN_COPY.bar.label(deck.title)}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={LEARN_COPY.bar.text(right, wrong, fresh, total, deck.kind)}
      >
        <i style={{ width: part(right) }} />
        <i data-result="wrong" style={{ width: part(wrong) }} />
      </div>
      <span className="lr-prog-text" aria-hidden="true">
        {caption}
      </span>
    </div>
  );
}
