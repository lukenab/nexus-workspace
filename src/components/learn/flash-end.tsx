import { Button } from "@/components/ui/button";
import { FLASH_COPY, GRADES } from "@/config/learn";
import { cardKey, type RoundSummary } from "@/lib/flash-round";
import type { QueueEntry } from "@/lib/learn";

/** How many of the weak cards are listed by name. */
const LISTED = 5;

type Props = {
  summary: RoundSummary;
  /** The question of a card and in how many days it is due; null for a card that is gone. */
  card: (entry: QueueEntry) => { q: string; days: number } | null;
};

/** The end of a round of flashcards: how much was remembered at the first try, the four counts and the cards to look after. */
export function FlashEnd({ summary, card }: Props) {
  const weak = summary.weak.flatMap((e) => {
    const c = card(e);
    return c ? [{ key: cardKey(e), ...c }] : [];
  });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 text-center">
        <p role="status" className="m-0 text-[24px] leading-tight font-extrabold text-balance compact:text-[20px]">
          {summary.seen > 0 ? FLASH_COPY.endTitle(summary.first, summary.seen) : FLASH_COPY.endNone}
        </p>
        {summary.skipped > 0 && <p className="m-0 text-sm text-muted">{FLASH_COPY.endSkipped(summary.skipped)}</p>}
      </div>
      {summary.seen > 0 && (
        <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
          {GRADES.map((g) => (
            <li key={g.grade} className="lr-tally" data-grade={g.grade}>
              <b>{summary.counts[g.grade]}</b>
              <span>{g.label}</span>
            </li>
          ))}
        </ul>
      )}
      {weak.length > 0 && (
        <section className="flex flex-col">
          <h3 className="lr-h pb-2">{FLASH_COPY.attention}</h3>
          <ul className="m-0 list-none p-0">
            {weak.slice(0, LISTED).map((c) => (
              <li key={c.key} className="flex items-baseline justify-between gap-3 border-t border-card-line py-2.5 text-sm">
                <span className="min-w-0 truncate font-semibold" title={c.q}>
                  {c.q}
                </span>
                <span className="shrink-0 text-[13px] text-muted">{FLASH_COPY.due(c.days)}</span>
              </li>
            ))}
          </ul>
          {weak.length > LISTED && <p className="m-0 border-t border-card-line pt-2 text-[13px] text-muted">{FLASH_COPY.more(weak.length - LISTED)}</p>}
        </section>
      )}
    </div>
  );
}

type ActionProps = { weak: number; onWeak: () => void; onAgain: () => void; onClose: () => void };

/** The buttons of the end of a round; the first one that matters has the focus. */
export function FlashEndActions({ weak, onWeak, onAgain, onClose }: ActionProps) {
  const big = "min-h-12 flex-1 px-5 text-[15px]";
  return (
    <>
      {weak > 0 && (
        <Button variant="primary" autoFocus className={`${big} basis-full min-[561px]:basis-0`} onClick={onWeak}>
          {FLASH_COPY.weak(weak)}
        </Button>
      )}
      <Button className={big} onClick={onAgain}>
        {FLASH_COPY.fromStart}
      </Button>
      <Button variant={weak > 0 ? "secondary" : "primary"} autoFocus={weak === 0} className={big} onClick={onClose}>
        {FLASH_COPY.close}
      </Button>
    </>
  );
}
