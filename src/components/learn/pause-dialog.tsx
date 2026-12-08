"use client";

import { useState } from "react";
import { MiniCalendar } from "@/components/plan-table/mini-calendar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PAUSE_COPY } from "@/config/learn";
import { addDaysYmd } from "@/lib/plan-date";
import { cn } from "@/lib/utils";
import { dayToDate } from "@/lib/learn-sync";
import type { Deck } from "@/types/learn";

type Props = {
  deck: Deck;
  /** Today as a day number (see `learnDay`). */
  today: number;
  onClose: () => void;
  /** `until`: the last day of the pause ('YYYY-MM-DD'), or null for until the person resumes it. */
  onPause: (deck: Deck, until: string | null) => void;
};

type Choice = (typeof PAUSE_COPY.options)[number]["id"] | "day";

/** Asks until when a deck is paused: until it is resumed, a week, two weeks, a month, or a day picked on the calendar. */
export function PauseDialog({ deck, today, onClose, onPause }: Props) {
  const todayYmd = dayToDate(today);
  const [choice, setChoice] = useState<Choice>("forever");
  const [day, setDay] = useState("");
  const untilOf = (): string | null => {
    if (choice === "day") return day || null;
    const days = PAUSE_COPY.options.find((o) => o.id === choice)?.days ?? null;
    return days === null ? null : addDaysYmd(todayYmd, days);
  };
  // a day that has gone by would pause nothing
  const ready = choice !== "day" || day >= todayYmd;
  const items = [...PAUSE_COPY.options.map((o) => ({ id: o.id as Choice, label: o.label })), { id: "day" as Choice, label: PAUSE_COPY.pickDay }];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined} className="w-[min(480px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="m-0 text-xl font-extrabold">{PAUSE_COPY.title}</DialogTitle>
            <div title={deck.title} className="truncate text-sm text-muted">
              {deck.title}
            </div>
          </div>
          <DialogCloseButton className="size-11" />
        </div>
        <p className="m-0 text-sm leading-normal text-muted">{PAUSE_COPY.note}</p>
        <div role="radiogroup" aria-label={PAUSE_COPY.untilLabel} className="flex flex-wrap gap-2">
          {items.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={choice === o.id}
              onClick={() => setChoice(o.id)}
              className={cn(
                "min-h-11 cursor-pointer rounded-xl border px-3.5 text-sm font-semibold",
                choice === o.id ? "border-selected bg-selected text-selected-ink" : "border-card-line bg-card text-ink hover:bg-hover",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        {choice === "day" && (
          <div className="rounded-[16px] border border-card-line bg-card p-3">
            <MiniCalendar value={day} today={todayYmd} onSelect={setDay} />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button onClick={onClose}>{PAUSE_COPY.cancel}</Button>
          <Button variant="primary" disabled={!ready} onClick={() => onPause(deck, untilOf())}>
            {PAUSE_COPY.confirm}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
