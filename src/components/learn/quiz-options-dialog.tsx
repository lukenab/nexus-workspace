"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { QUIZ_COPY } from "@/config/learn";
import { buildQueue, canChoose, isHard } from "@/lib/learn";
import { readQuizOptions, writeQuizOptions, type QuizOptions } from "@/lib/quiz-options";
import type { QuizMode } from "@/lib/quiz-run";
import { cn } from "@/lib/utils";
import { ALL_SUBJECTS } from "@/config/learn";
import type { Deck } from "@/types/learn";

export type QuizRequest = { id: number; deck: Deck; review: boolean } | null;

type Props = { request: QuizRequest; decks: Deck[]; today: number; onClose: () => void; onStart: (request: NonNullable<QuizRequest>, options: QuizOptions) => void };

/** How many questions a round with these options has (a deck of cards needs four different options to ask about a card). */
export function quizQuestionCount(deck: Deck, decks: Deck[], today: number, review: boolean, options: QuizOptions): number {
  const reverse = options.reverse && deck.kind === "cards";
  if (deck.kind === "cards" && !canChoose(deck, reverse)) return 0;
  return buildQueue(decks, today, { subject: ALL_SUBJECTS, deckId: deck.id, all: !review }).filter((e) => {
    const item = deck.items.find((i) => i.id === e.itemId);
    return item !== undefined && (deck.kind === "cards" || Boolean(item.opts)) && (!options.hardOnly || isHard(item));
  }).length;
}

/** The choices before a round of multiple choice: how to go through it (quick, or spaced), and a few options. Remembered for next time. */
export function QuizOptionsDialog({ request, decks, today, onClose, onStart }: Props) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && <Body key={request.id} request={request} decks={decks} today={today} onClose={onClose} onStart={onStart} />}
    </Dialog>
  );
}

function Body({ request, decks, today, onClose, onStart }: Props & { request: NonNullable<QuizRequest> }) {
  const { deck, review } = request;
  // what was chosen last time (this window only opens from a click, so it is never built on the server)
  const [options, setOptions] = useState<QuizOptions>(() => readQuizOptions());
  const set = (patch: Partial<QuizOptions>) => setOptions((o) => ({ ...o, ...patch }));
  const reverseOk = deck.kind === "cards" && canChoose(deck, true);
  const effective: QuizOptions = { ...options, reverse: options.reverse && reverseOk };
  const count = quizQuestionCount(deck, decks, today, review, effective);

  const start = () => {
    writeQuizOptions(options);
    onStart(request, effective);
  };

  return (
    <DialogContent aria-describedby={undefined} className="w-[min(560px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
      <div className="flex items-center justify-between gap-3">
        <DialogTitle className="m-0 min-w-0 truncate text-xl font-extrabold">{QUIZ_COPY.title(deck.title)}</DialogTitle>
        <DialogCloseButton className="size-11" />
      </div>

      <div role="radiogroup" aria-label={QUIZ_COPY.modeLabel} className="grid gap-3 sm:grid-cols-2">
        {(["quick", "spaced"] as QuizMode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={options.mode === m}
            onClick={() => set({ mode: m })}
            className={cn(
              "flex cursor-pointer flex-col items-start gap-1.5 rounded-[16px] border p-4 text-left font-[inherit] text-ink hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              options.mode === m ? "border-accent bg-card shadow-[inset_0_0_0_1px_var(--accent)]" : "border-card-line bg-card",
            )}
          >
            <span className="text-base font-extrabold">{QUIZ_COPY.modes[m].name}</span>
            <span className="text-[13px] leading-normal text-muted">{QUIZ_COPY.modes[m].text}</span>
          </button>
        ))}
      </div>

      <fieldset className="m-0 flex flex-col gap-0.5 border-0 p-0">
        <legend className="mb-1 p-0 text-xs font-bold text-muted">{QUIZ_COPY.optionsLabel}</legend>
        <Switch checked={options.shuffle} onCheckedChange={(shuffle) => set({ shuffle })} className="w-full justify-between gap-3">
          <span className="text-sm font-semibold">{QUIZ_COPY.shuffle}</span>
        </Switch>
        <Switch checked={options.hardOnly} onCheckedChange={(hardOnly) => set({ hardOnly })} className="w-full justify-between gap-3">
          <span className="text-sm font-semibold">{QUIZ_COPY.hardOnly}</span>
        </Switch>
        {reverseOk && (
          <Switch checked={options.reverse} onCheckedChange={(reverse) => set({ reverse })} className="w-full justify-between gap-3">
            <span className="text-sm font-semibold">{QUIZ_COPY.reverse}</span>
          </Switch>
        )}
      </fieldset>

      <div className="flex items-center justify-between gap-3">
        <span role="status" className="text-sm text-muted tabular-nums">
          {count > 0 ? QUIZ_COPY.count(count) : QUIZ_COPY.none}
        </span>
        <div className="flex gap-2">
          <Button onClick={onClose}>Hủy</Button>
          <Button variant="primary" disabled={count === 0} onClick={start} autoFocus>
            {QUIZ_COPY.start}
          </Button>
        </div>
      </div>
    </DialogContent>
  );
}
