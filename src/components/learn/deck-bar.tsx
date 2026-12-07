import { LEARN_COPY } from "@/config/learn";
import { stageCounts } from "@/lib/learn";
import type { Deck } from "@/types/learn";

/**
 * The bar of a deck row: three parts that add up to the deck, so a deck just started is not an empty bar for the week it takes to master a card:
 * thuộc (solid), đang học (light: answered, not mastered yet) and mới (the track). The line under it says the numbers.
 */
export function DeckBar({ deck }: { deck: Deck }) {
  const total = deck.items.length;
  const { mastered, learning, fresh } = stageCounts(deck);
  const part = (n: number) => `${total ? (n / total) * 100 : 0}%`;
  const parts = [mastered > 0 && LEARN_COPY.bar.mastered(mastered), learning > 0 && LEARN_COPY.bar.learning(learning)].filter(Boolean);
  const caption = total === 0 ? LEARN_COPY.bar.empty : parts.length > 0 ? parts.join(" · ") : LEARN_COPY.bar.fresh(fresh);
  return (
    <div className="lr-prog" title={LEARN_COPY.bar.tip}>
      <div
        className="lr-bar lr-bar--stack"
        role="progressbar"
        aria-label={LEARN_COPY.bar.label(deck.title)}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={mastered}
        aria-valuetext={LEARN_COPY.bar.text(mastered, learning, fresh, total)}
      >
        <i style={{ width: part(mastered) }} />
        <i data-stage="learning" style={{ width: part(learning) }} />
      </div>
      <span className="lr-prog-text" aria-hidden="true">
        {caption}
      </span>
    </div>
  );
}
