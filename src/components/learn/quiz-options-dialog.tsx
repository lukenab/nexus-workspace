"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ALL_SUBJECTS, QUIZ_COPY } from "@/config/learn";
import { ICONS } from "@/config/icons";
import { buildQueue, canChoose, isHard } from "@/lib/learn";
import { readQuizOptions, writeQuizOptions, type QuizOptions } from "@/lib/quiz-options";
import { clearProgress, loadProgress } from "@/lib/quiz-progress";
import { closingCommits, clearedCards, totalCards, type QuizMode, type QuizRun } from "@/lib/quiz-run";
import { isExpired, unpackRun, type SavedRun } from "@/lib/quiz-save";
import { cn } from "@/lib/utils";
import { useLearn } from "@/stores/learn-store";
import type { Deck } from "@/types/learn";

export type QuizRequest = { id: number; deck: Deck; review: boolean } | null;

type Props = {
  request: QuizRequest;
  decks: Deck[];
  today: number;
  onClose: () => void;
  onStart: (request: NonNullable<QuizRequest>, options: QuizOptions) => void;
  /** Go on with the round the person left half way (already checked against the deck as it is now). */
  onResume: (request: NonNullable<QuizRequest>, run: QuizRun, saved: SavedRun) => void;
};

/** How many questions a round with these options has (a deck of cards needs four different options to ask about a card). */
export function quizQuestionCount(deck: Deck, decks: Deck[], today: number, dueOnly: boolean, options: QuizOptions): number {
  const reverse = options.reverse && deck.kind === "cards";
  if (deck.kind === "cards" && !canChoose(deck, reverse)) return 0;
  return buildQueue(decks, today, { subject: ALL_SUBJECTS, deckId: deck.id, all: !dueOnly }).filter((e) => {
    const item = deck.items.find((i) => i.id === e.itemId);
    return item !== undefined && (deck.kind === "cards" || Boolean(item.opts)) && (!options.hardOnly || isHard(item));
  }).length;
}

/**
 * The choices before a round of multiple choice: how to go through it (quick, or spaced), and a few options, remembered for next time.
 * When a round was left half way on this deck (here or on another device) it comes first, to go on with or to start over.
 */
export function QuizOptionsDialog({ request, decks, today, onClose, onStart, onResume }: Props) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && <Body key={request.id} request={request} decks={decks} today={today} onClose={onClose} onStart={onStart} onResume={onResume} />}
    </Dialog>
  );
}

/** A choice that is on or off: the whole chip is the button, and it says which it is with a tick. */
function Chip({ on, label, hint, onClick }: { on: boolean; label: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={hint}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-pill border px-3.5 text-sm font-semibold text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none",
        on ? "border-accent bg-card shadow-[inset_0_0_0_1px_var(--accent)]" : "border-card-line bg-transparent hover:bg-hover",
      )}
    >
      <span aria-hidden="true" className={cn("grid size-4 place-items-center rounded-full", on ? "bg-accent text-accent-ink" : "border border-soft")}>
        {on && <Icon d={ICONS.check} size={10} strokeWidth={3.5} />}
      </span>
      {label}
    </button>
  );
}

function Body({ request, decks, today, onClose, onStart, onResume }: Props & { request: NonNullable<QuizRequest> }) {
  const { deck, review } = request;
  const grade = useLearn((s) => s.grade);
  const restartResults = useLearn((s) => s.restartResults);
  // what was chosen last time (this window only opens from a click, so it is never built on the server)
  const [options, setOptions] = useState<QuizOptions>(() => readQuizOptions());
  const start = useRef<HTMLButtonElement>(null);
  const goOn = useRef<HTMLButtonElement>(null);
  const set = (patch: Partial<QuizOptions>) => setOptions((o) => ({ ...o, ...patch }));
  const reverseOk = deck.kind === "cards" && canChoose(deck, true);
  const effective: QuizOptions = { ...options, reverse: options.reverse && reverseOk };
  /** "Ôn" asks only for the cards due today, "Học" for all of them; the chip lets the person change that here. */
  const [dueOnly, setDueOnly] = useState(review);
  const count = quizQuestionCount(deck, decks, today, dueOnly, effective);

  /** The round left half way, as it is on the deck now: undefined while it is being looked for, null when there is none. */
  const [left, setLeft] = useState<{ saved: SavedRun; run: QuizRun } | null | undefined>(undefined);
  /** What a round that is given up still owes the schedule: a card answered wrongly and not cleared yet counts as forgotten. */
  const giveUp = (run: QuizRun) => {
    for (const c of closingCommits(run)) grade(c.deckId, c.itemId, c.grade, c.grade >= 2, today);
    void clearProgress(deck.id);
  };
  useEffect(() => {
    let alive = true;
    void loadProgress(deck.id).then((saved) => {
      if (!alive) return;
      const ids = new Set(deck.items.map((i) => i.id));
      const run = saved ? unpackRun(saved, (id) => ids.has(id)) : null;
      if (saved && run && isExpired(saved)) giveUp(run);
      else if (saved && !run) void clearProgress(deck.id);
      setLeft(saved && run && !isExpired(saved) ? { saved, run } : null);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- looked for once, when the window opens
  }, [deck.id]);

  // when the window has found out whether there is a round to go on with, the focus goes to the button that does what is most likely wanted
  useEffect(() => {
    if (left === undefined) return;
    (left ? goOn : start).current?.focus();
  }, [left]);

  const begin = () => {
    writeQuizOptions(options);
    if (left) giveUp(left.run);
    onStart({ ...request, review: dueOnly }, effective);
  };

  return (
    <DialogContent aria-describedby={undefined} initialFocus={start} className="w-[min(560px,calc(100%-32px))] gap-5 p-[22px_22px_24px]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <DialogTitle className="m-0 text-xl font-extrabold">{QUIZ_COPY.title}</DialogTitle>
          <div title={deck.title} className="truncate text-sm text-muted">
            {deck.title}
          </div>
        </div>
        <DialogCloseButton className="size-11" />
      </div>

      {left === undefined && (
        <div role="status" aria-busy="true" className="grid h-[200px] place-items-center text-sm text-muted">
          {QUIZ_COPY.loading}
        </div>
      )}

      {left && (
        <section aria-label={QUIZ_COPY.resume.title} className="flex flex-col gap-3 rounded-[16px] border border-card-line bg-card p-4">
          <div>
            <div className="text-xs font-bold tracking-[0.04em] text-muted uppercase">{QUIZ_COPY.resume.title}</div>
            <div className="mt-0.5 text-[15px] font-bold">{QUIZ_COPY.resume.summary(QUIZ_COPY.modes[left.run.mode].name, clearedCards(left.run), totalCards(left.run))}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button ref={goOn} variant="primary" onClick={() => onResume(request, left.run, left.saved)}>
              {QUIZ_COPY.resume.go}
            </Button>
            <Button
              onClick={() => {
                giveUp(left.run);
                // a new pass: the bar of the deck starts from nothing again (the schedule, with the "Quên" just given, stays)
                restartResults(deck.id);
                setLeft(null);
              }}
            >
              {QUIZ_COPY.resume.restart}
            </Button>
          </div>
          {left.run.mode === "spaced" && <p className="m-0 text-xs leading-normal text-muted">{QUIZ_COPY.resume.restartNote}</p>}
        </section>
      )}

      {!left && left !== undefined && (
        <>
          <div role="radiogroup" aria-label={QUIZ_COPY.modeLabel} className="grid gap-3 sm:grid-cols-2">
            {(["spaced", "quick"] as QuizMode[]).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={options.mode === m}
                onClick={() => set({ mode: m })}
                className={cn(
                  "flex min-h-[116px] cursor-pointer flex-col items-start gap-1.5 rounded-[16px] border p-4 text-left font-[inherit] text-ink transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none",
                  options.mode === m ? "border-accent bg-card shadow-[inset_0_0_0_1px_var(--accent)]" : "border-card-line bg-transparent",
                )}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="text-base font-extrabold whitespace-nowrap">{QUIZ_COPY.modes[m].name}</span>
                  {QUIZ_COPY.modes[m].badge && <span className="shrink-0 rounded-pill bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-accent">{QUIZ_COPY.modes[m].badge}</span>}
                </span>
                <span className="text-[13px] leading-normal text-muted">{QUIZ_COPY.modes[m].text}</span>
              </button>
            ))}
          </div>

          <div role="group" aria-label={QUIZ_COPY.optionsLabel} className="flex flex-col gap-2">
            <div className="text-xs font-bold text-muted">{QUIZ_COPY.optionsLabel}</div>
            <div className="flex flex-wrap gap-2">
              <Chip on={options.shuffle} label={QUIZ_COPY.shuffle.label} hint={QUIZ_COPY.shuffle.hint} onClick={() => set({ shuffle: !options.shuffle })} />
              <Chip on={dueOnly} label={QUIZ_COPY.dueOnly.label} hint={QUIZ_COPY.dueOnly.hint} onClick={() => setDueOnly(!dueOnly)} />
              <Chip on={options.hardOnly} label={QUIZ_COPY.hardOnly.label} hint={QUIZ_COPY.hardOnly.hint} onClick={() => set({ hardOnly: !options.hardOnly })} />
              {reverseOk && <Chip on={options.reverse} label={QUIZ_COPY.reverse.label} hint={QUIZ_COPY.reverse.hint} onClick={() => set({ reverse: !options.reverse })} />}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span role="status" className="text-sm text-muted tabular-nums">
              {count > 0 ? QUIZ_COPY.count(count) : QUIZ_COPY.none}
            </span>
            <div className="flex gap-2">
              <Button onClick={onClose}>{QUIZ_COPY.cancel}</Button>
              <Button ref={start} variant="primary" disabled={count === 0} onClick={begin}>
                {QUIZ_COPY.start}
              </Button>
            </div>
          </div>
        </>
      )}
    </DialogContent>
  );
}
