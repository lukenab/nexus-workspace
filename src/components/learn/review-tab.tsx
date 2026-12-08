"use client";

import { useRouter } from "next/navigation";
import { DeckRow } from "@/components/learn/deck-row";
import { NeglectBanner } from "@/components/learn/neglect-banner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ICONS } from "@/config/icons";
import { LEARN_COPY, RECENT_DECKS } from "@/config/learn";
import { estimateMinutes, inSubject, planDay, type DayLimits, type DoneToday } from "@/lib/learn";
import { useUi } from "@/stores/ui-store";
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
  const router = useRouter();
  const plan = planDay(decks, today, { subject, limits, done });
  const due = plan.queue.length;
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
          {plan.waiting > 0 && (
            <Popover>
              <PopoverTrigger aria-label={LEARN_COPY.limitInfo.label} className="-ml-1 grid size-11 cursor-pointer place-items-center self-center rounded-full border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink">
                <Icon d={ICONS.info} size={18} strokeWidth={2} />
              </PopoverTrigger>
              <PopoverContent align="start" className="w-[min(300px,calc(100vw-32px))] gap-1 p-3">
                <p className="m-0 text-sm leading-normal">{LEARN_COPY.limitInfo.text(limits, plan.waiting)}</p>
                <button
                  type="button"
                  className="lr-ghost self-start"
                  onClick={() => {
                    useUi.getState().setSettingsTab("learn");
                    router.push("/settings");
                  }}
                >
                  {LEARN_COPY.limitInfo.change}
                </button>
              </PopoverContent>
            </Popover>
          )}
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
