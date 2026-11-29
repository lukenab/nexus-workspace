"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MutableRefObject } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ICONS } from "@/config/icons";
import { LEARN_COPY, QUIZ_COPY } from "@/config/learn";
import type { Choice, QueueEntry } from "@/lib/learn";
import { answer, canSkip, clearedCards, closingCommits, frontier, isDone, jump, move, rightFirstTry, skip, startRun, totalCards, wrongFirstTry, type Commit, type QuizMode, type QuizSource } from "@/lib/quiz-run";
import { cn } from "@/lib/utils";
import { useLearn } from "@/stores/learn-store";

export type QuizSessionData = {
  title: string;
  queue: QueueEntry[];
  /** A round made from a deck of cards: for each card ("deckId/itemId") its options and the right one. A deck written as a quiz has its own. */
  choices?: Record<string, Choice>;
  mode: QuizMode;
  /** Options made from the other cards may be put in another order when a card comes back (a quiz written by hand keeps its own). */
  reshuffle: boolean;
};

type Props = {
  session: QuizSessionData;
  today: number;
  onClose: () => void;
  /** Given a function that grades what is still owed when the round is left before its end (see ReviewSession). */
  finishRef: MutableRefObject<(() => void) | null>;
};

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
/** Up to this many questions get a dot each, to jump to one; a longer round has the bar only. */
const DOTS_MAX = 40;

/**
 * A round of multiple choice (rules in lib/quiz-run.ts): answer, see whether it was right, go on; go back to look at a question, skip one
 * (it goes to the end), jump to one answered. Keys: ← and → (back and on), 1 to 6 (choose an option).
 */
export function QuizBody({ session, today, onClose, finishRef }: Props) {
  const decks = useLearn((s) => s.decks);
  const grade = useLearn((s) => s.grade);
  const [run, setRun] = useState(() => {
    const sources: QuizSource[] = [];
    for (const e of session.queue) {
      const item = decks.find((d) => d.id === e.deckId)?.items.find((i) => i.id === e.itemId);
      const choice = session.choices?.[`${e.deckId}/${e.itemId}`];
      const opts = choice?.opts ?? item?.opts;
      const ans = choice?.ans ?? item?.ans;
      if (item && opts && ans !== undefined) sources.push({ deckId: e.deckId, itemId: e.itemId, opts, ans, q: choice?.q ?? null });
    }
    return startRun(sources, session.mode, session.reshuffle);
  });

  const commit = useCallback((c: Commit) => grade(c.deckId, c.itemId, c.grade, c.grade >= 2, today), [grade, today]);

  // what is still owed to the schedule if the round is left in the middle
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    finishRef.current = () => closingCommits(latest.current).forEach(commit);
    return () => {
      finishRef.current = null;
    };
  }, [finishRef, commit]);

  const done = isDone(run);
  const slot = done ? undefined : run.slots[run.pos];
  const item = slot ? decks.find((d) => d.id === slot.deckId)?.items.find((i) => i.id === slot.itemId) : undefined;
  const state = slot ? run.items[`${slot.deckId}/${slot.itemId}`] : undefined;
  const answered = slot !== undefined && slot.picked !== null;
  const wasRight = slot !== undefined && slot.picked === slot.ans;
  const cards = totalCards(run);
  const cleared = clearedCards(run);
  const atFrontier = run.pos + 1 >= frontier(run); // the question answered last, not one looked at again
  const last = run.pos + 1 >= run.slots.length;
  const retry = state && state.asked > 0 && state.need > 0 && !answered;

  // handlers (not state updaters) save the grade, so it is stored exactly once
  const pick = (i: number) => {
    const r = answer(run, i);
    r.commits.forEach(commit);
    setRun(r.run);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === "INPUT") return;
    if (e.key === "ArrowLeft") setRun((r) => move(r, -1));
    else if (e.key === "ArrowRight" && !done) setRun((r) => move(r, 1));
    else if (/^[1-9]$/.test(e.key) && slot && slot.picked === null && Number(e.key) <= slot.opts.length) pick(Number(e.key) - 1);
  };

  return (
    <DialogContent aria-describedby={undefined} onKeyDown={onKey} className="w-[min(580px,calc(100%-32px))] gap-4 p-[22px_22px_22px]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <DialogTitle className="m-0 truncate text-base font-extrabold">{session.title}</DialogTitle>
          <div className="text-[13px] text-muted tabular-nums">{done ? `${cards}/${cards}` : QUIZ_COPY.progress(run.pos + 1, run.slots.length, cleared, cards)}</div>
        </div>
        <DialogCloseButton className="size-11" />
      </div>
      <div role="progressbar" aria-label="Tiến độ phiên học" aria-valuemin={0} aria-valuemax={cards} aria-valuenow={cleared} className="h-1.5 shrink-0 overflow-hidden rounded-[3px] bg-track">
        <div className="h-full rounded-[3px] bg-accent transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(cleared / Math.max(1, cards)) * 100}%` }} />
      </div>

      {!done && run.slots.length <= DOTS_MAX && (
        <div role="group" aria-label={QUIZ_COPY.dotsLabel} className="flex flex-wrap gap-1">
          {run.slots.map((s, i) => {
            const st = s.picked === null ? "todo" : s.picked === s.ans ? "right" : "wrong";
            const reachable = i <= frontier(run);
            return (
              <button
                key={s.id}
                type="button"
                disabled={!reachable}
                aria-label={QUIZ_COPY.dot(i + 1, st)}
                aria-current={i === run.pos ? "step" : undefined}
                onClick={() => setRun((r) => jump(r, i))}
                className={cn(
                  "grid size-6 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 disabled:cursor-default",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "block size-2.5 rounded-full",
                    st === "right" && "bg-live",
                    st === "wrong" && "bg-danger",
                    st === "todo" && "bg-track",
                    i === run.pos && "outline-2 outline-offset-2 outline-(--lr-accent)",
                  )}
                />
              </button>
            );
          })}
        </div>
      )}

      {done && (
        <div className="flex flex-col items-center gap-2.5 pt-5 pb-1 text-center">
          <Icon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6" size={52} strokeWidth={1.6} className="text-accent" />
          <div className="text-[22px] font-extrabold">{LEARN_COPY.sessionDone}</div>
          <p className="m-0 text-sm text-muted">{QUIZ_COPY.done(cards, rightFirstTry(run))}</p>
          {session.mode === "spaced" && <p className="m-0 text-sm text-muted">{QUIZ_COPY.doneSpaced(wrongFirstTry(run))}</p>}
          <Button variant="primary" className="mt-1.5 min-h-12 px-7 text-[15px]" autoFocus onClick={onClose}>
            Xong
          </Button>
        </div>
      )}

      {!done && slot && (
        <>
          <div className="flex flex-col gap-2 rounded-[18px] border border-card-line bg-card px-[22px] py-5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold tracking-[0.04em] text-muted">
              <span>CÂU HỎI</span>
              {retry && state && <span className="rounded-pill bg-track px-2 py-0.5 tracking-normal text-ink">{QUIZ_COPY.again(state.need)}</span>}
            </div>
            <div className="text-[19px] leading-snug font-bold whitespace-pre-line">{slot.q ?? item?.q ?? ""}</div>
          </div>
          <div role="group" aria-label="Các đáp án" className="flex flex-col gap-2">
            {slot.opts.map((text, i) => {
              const optionState = !answered ? "idle" : i === slot.ans ? "right" : i === slot.picked ? "wrong" : "idle";
              return (
                <button key={`${slot.id}-${i}`} type="button" className="lr-choice" data-state={optionState} disabled={answered} onClick={() => pick(i)}>
                  <b aria-hidden="true">{LETTERS[i]}</b>
                  <span className="min-w-0 flex-1">{text}</span>
                  {optionState === "right" && <span className="sr-only">Đáp án đúng</span>}
                  {optionState === "wrong" && <span className="sr-only">Bạn đã chọn sai</span>}
                </button>
              );
            })}
          </div>
          {answered && (
            <div
              role="status"
              className={
                wasRight
                  ? "rounded-[14px] border border-[rgba(47,143,85,.45)] bg-[rgba(47,143,85,.14)] px-3.5 py-3 text-sm leading-normal"
                  : "rounded-[14px] border border-[rgba(194,69,60,.45)] bg-[rgba(194,69,60,.14)] px-3.5 py-3 text-sm leading-normal"
              }
            >
              <strong>{wasRight ? LEARN_COPY.right : LEARN_COPY.wrong}</strong> {item?.ex}
              {!wasRight && atFrontier && <span className="mt-1 block text-[13px] text-muted">{session.mode === "spaced" ? QUIZ_COPY.wrongSpaced : state?.asked === 1 ? QUIZ_COPY.wrongQuick : ""}</span>}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={QUIZ_COPY.previous}
              title={`${QUIZ_COPY.previous} (←)`}
              disabled={run.pos === 0}
              onClick={() => setRun(move(run, -1))}
              className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover disabled:cursor-default disabled:opacity-40 disabled:hover:bg-card"
            >
              <Icon d={ICONS.chevronLeft} size={22} strokeWidth={2.2} />
            </button>
            <div className="flex-auto" />
            {!answered && canSkip(run) && (
              <Button title={QUIZ_COPY.skipHint} className="min-h-12 px-5" onClick={() => setRun(skip(run))}>
                {QUIZ_COPY.skip}
              </Button>
            )}
            {answered && (
              <Button variant="primary" className="min-h-12 px-6 text-[15px]" autoFocus={atFrontier} title={`${last ? QUIZ_COPY.results : QUIZ_COPY.next} (→)`} onClick={() => setRun(move(run, 1))}>
                {last ? QUIZ_COPY.results : QUIZ_COPY.next}
              </Button>
            )}
          </div>
        </>
      )}
    </DialogContent>
  );
}
