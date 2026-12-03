"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MutableRefObject } from "react";
import { Icon } from "@/components/icon";
import { QuestionCard } from "@/components/learn/question-picture";
import { ExpandButton, ignoreRepeat, sessionPad, sessionWindow, useExpanded } from "@/components/learn/session-frame";
import { Button } from "@/components/ui/button";
import { DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ICONS } from "@/config/icons";
import { QUIZ_COPY } from "@/config/learn";
import { MULTI_COPY } from "@/config/quiz-multi";
import { useItemImageUrls } from "@/hooks/use-item-images";
import type { Choice, QueueEntry } from "@/lib/learn";
import type { QuizOptions, QuizScope } from "@/lib/quiz-options";
import { clearProgress, flushProgress, saveProgress } from "@/lib/quiz-progress";
import { answer, canSkip, clearedCards, frontier, isDone, jump, move, needed, optionState, progressSegments, rightFirstTry, skip, slotRight, startRun, totalCards, wrongCards, wrongFirstTry, type Commit, type QuizMode, type QuizRun, type QuizSource } from "@/lib/quiz-run";
import { packRun } from "@/lib/quiz-save";
import { cn } from "@/lib/utils";
import { useLearn } from "@/stores/learn-store";
import { useUi } from "@/stores/ui-store";

export type QuizSessionData = {
  title: string;
  queue: QueueEntry[];
  /** A round made from a deck of cards: for each card ("deckId/itemId") its options and the right one. A deck written as a quiz has its own. */
  choices?: Record<string, Choice>;
  mode: QuizMode;
  /** Options made from the other cards may be put in another order when a card comes back (a quiz written by hand keeps its own). */
  reshuffle: boolean;
  deckId: string;
  /** "Ôn" or "Học" and the options chosen, kept with the round so that it can be started over the same way. */
  review: boolean;
  options: Pick<QuizOptions, "shuffle" | "hardOnly" | "reverse">;
  /** What the round is made of, shown under the title. */
  scope: QuizScope;
  /** A round left half way, to go on with instead of starting one. */
  resume?: QuizRun;
};

type Props = {
  session: QuizSessionData;
  today: number;
  onClose: () => void;
  /** Given a function to run when the round is left before its end (see ReviewSession): it saves the place and says so. */
  finishRef: MutableRefObject<(() => void) | null>;
  /** "Ôn lại các câu sai": a new round with only these cards. */
  onRetry?: (itemIds: string[]) => void;
};

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
/** Up to this many questions get a dot each, to jump to one; a longer round has the bar only. */
const DOTS_MAX = 40;

/**
 * A round of multiple choice (rules in lib/quiz-run.ts) in a window that keeps its size from one question to the next: the title and
 * the progress on top, the question and the options in the middle (which scrolls when they are long), the buttons at the bottom.
 * Answer, see whether it was right, go on; go back to look at a question, skip one (it goes to the end), jump to one answered.
 * Keys: ← and → (back and on), 1 to 9 (choose an option). Where the person is gets written down after every move (lib/quiz-progress.ts).
 */
export function QuizBody({ session, today, onClose, finishRef, onRetry }: Props) {
  const decks = useLearn((s) => s.decks);
  const grade = useLearn((s) => s.grade);
  const notify = useUi((s) => s.notify);
  const [expanded, toggleExpanded] = useExpanded();
  const [run, setRun] = useState<QuizRun>(() => {
    if (session.resume) return session.resume;
    const sources: QuizSource[] = [];
    for (const e of session.queue) {
      const item = decks.find((d) => d.id === e.deckId)?.items.find((i) => i.id === e.itemId);
      const choice = session.choices?.[`${e.deckId}/${e.itemId}`];
      const opts = choice?.opts ?? item?.opts;
      const ans = choice?.ans ?? item?.ans;
      if (item && opts && ans !== undefined) sources.push({ deckId: e.deckId, itemId: e.itemId, opts, ans, ...(!choice && item.multi ? { multi: item.multi } : {}), q: choice?.q ?? null });
    }
    return startRun(sources, session.mode, session.reshuffle);
  });
  /** Options chosen so far in a question with several right answers (it is answered once there are as many as there are right ones). */
  const [draft, setDraft] = useState<{ slotId: number; picks: number[] }>({ slotId: -1, picks: [] });
  const next = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);

  const commit = useCallback((c: Commit) => grade(c.deckId, c.itemId, c.grade, c.grade >= 2, today), [grade, today]);

  const done = isDone(run);
  const cards = totalCards(run);
  const cleared = clearedCards(run);
  const started = run.slots.some((s) => s.picked !== null);

  // where the person is is written down after every move, and forgotten when the round ends
  useEffect(() => {
    if (done) void clearProgress(session.deckId);
    else if (started) saveProgress(packRun(run, { deckId: session.deckId, title: session.title, review: session.review, options: session.options, scope: session.scope }));
  }, [run, done, started, session]);
  // leaving half way: send what is waiting, and say that it is kept
  const latest = useRef({ done, started, cleared, cards });
  useEffect(() => {
    latest.current = { done, started, cleared, cards };
  });
  useEffect(() => {
    finishRef.current = () => {
      const now = latest.current;
      if (now.done || !now.started) return;
      flushProgress();
      notify(QUIZ_COPY.saved(now.cleared, now.cards));
    };
    return () => {
      finishRef.current = null;
    };
  }, [finishRef, notify]);

  // the pictures of the questions of this round are asked for once, when it opens
  const imageIds = useMemo(() => session.queue.flatMap((e) => { const img = decks.find((d) => d.id === e.deckId)?.items.find((i) => i.id === e.itemId)?.img; return img ? [img] : []; }), [decks, session.queue]);
  const imageUrls = useItemImageUrls(imageIds);

  const slot = done ? undefined : run.slots[run.pos];
  const item = slot ? decks.find((d) => d.id === slot.deckId)?.items.find((i) => i.id === slot.itemId) : undefined;
  const state = slot ? run.items[`${slot.deckId}/${slot.itemId}`] : undefined;
  const answered = slot !== undefined && slot.picked !== null;
  const wasRight = slot !== undefined && slotRight(slot);
  const need = slot ? needed(slot) : 1;
  const selected = slot && draft.slotId === slot.id ? draft.picks : [];
  const atFrontier = run.pos + 1 >= frontier(run);
  const last = run.pos + 1 >= run.slots.length;
  const retry = state && state.asked > 0 && state.need > 0 && !answered;
  const wrong = done ? wrongCards(run) : [];

  // another question starts at its top and the focus rests on the body of the window (never on a button that has just been disabled, which would drop it out of the window and
  // leave the keys dead until the next click, or on "Mở rộng", which Enter would press); after an answer the explanation is brought into view and the focus goes to the button that goes on, so Enter does it
  const slotId = slot?.id;
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [slotId]);
  useEffect(() => {
    if (!answered) {
      body.current?.focus({ preventScroll: true });
      return;
    }
    feedback.current?.scrollIntoView({ block: "nearest" });
    if (atFrontier) next.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when another question is answered or shown
  }, [slotId, answered]);

  // handlers (not state updaters) save the grade, so it is stored exactly once
  const pick = (i: number) => {
    if (!slot || slot.picked !== null) return;
    let choice: number | number[] = i;
    if (need > 1) {
      // several right answers: choosing again takes it back, and the question is answered when the last of them is chosen
      const now = selected.includes(i) ? selected.filter((x) => x !== i) : [...selected, i];
      setDraft({ slotId: slot.id, picks: now });
      if (now.length < need) return;
      choice = now;
    }
    const r = answer(run, choice);
    r.commits.forEach(commit);
    setRun(r.run);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === "INPUT" || ignoreRepeat(e)) return;
    if (e.key === "ArrowLeft") setRun((r) => move(r, -1));
    else if (e.key === "ArrowRight" && !done) setRun((r) => move(r, 1));
    else if (/^[1-9]$/.test(e.key) && slot && slot.picked === null && Number(e.key) <= slot.opts.length) pick(Number(e.key) - 1);
  };

  return (
    <DialogContent
      aria-describedby={undefined}
      initialFocus={body}
      onKeyDown={onKey}
      className={cn(sessionWindow(expanded), "transition-[width,height,border-radius] duration-200 motion-reduce:transition-none")}
    >
      <header className={cn("flex flex-col gap-2.5 pt-5 pb-3", sessionPad(expanded))}>
        <div className="flex items-center justify-between gap-3">
          <DialogTitle title={session.title} className="m-0 min-w-0 truncate text-base font-extrabold">
            {session.title}
          </DialogTitle>
          <span className="flex shrink-0 items-center gap-2">
            <ExpandButton expanded={expanded} onToggle={toggleExpanded} />
            <DialogCloseButton className="size-11" />
          </span>
        </div>
        <div className="flex min-h-6 items-center justify-between gap-3 text-[13px] text-muted tabular-nums">
          <span>{QUIZ_COPY.scopeLine(QUIZ_COPY.scope[session.scope], cards)}</span>
          {retry && state && <span className="rounded-pill bg-track px-2.5 py-0.5 text-xs font-semibold text-ink">{QUIZ_COPY.again(state.need)}</span>}
        </div>
        <div role="progressbar" aria-label="Tiến độ phiên học" aria-valuemin={0} aria-valuemax={cards} aria-valuenow={cleared} aria-valuetext={QUIZ_COPY.progress(cleared, cards)} className="flex items-center gap-2">
          <span title={QUIZ_COPY.masteredHint} className="grid h-8 min-w-8 shrink-0 place-items-center rounded-full bg-live px-2 text-xs font-extrabold text-white tabular-nums">
            {cleared}
          </span>
          <div className="flex min-w-0 flex-1 gap-1.5">
            {progressSegments(run).map((fill, i) => (
              <div key={i} className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-track">
                <div className="h-full rounded-full bg-live transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${fill * 100}%` }} />
              </div>
            ))}
          </div>
          <span title={QUIZ_COPY.totalHint} className="grid h-8 min-w-8 shrink-0 place-items-center rounded-full bg-track px-2 text-xs font-extrabold text-ink tabular-nums">
            {cards}
          </span>
        </div>
        {!done && run.slots.length <= DOTS_MAX && (
          <div role="group" aria-label={QUIZ_COPY.dotsLabel} className="flex flex-wrap gap-1">
            {run.slots.map((s, i) => {
              const st = s.picked === null ? "todo" : slotRight(s) ? "right" : "wrong";
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={i > frontier(run)}
                  aria-label={QUIZ_COPY.dot(i + 1, st)}
                  aria-current={i === run.pos ? "step" : undefined}
                  onClick={() => setRun((r) => jump(r, i))}
                  className="grid size-6 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 disabled:cursor-default"
                >
                  <span aria-hidden="true" className={cn("block size-2.5 rounded-full", st === "right" && "bg-live", st === "wrong" && "bg-danger", st === "todo" && "bg-track", i === run.pos && "outline-2 outline-offset-2 outline-(--lr-accent)")} />
                </button>
              );
            })}
          </div>
        )}
      </header>

      <div ref={body} tabIndex={-1} className={cn("flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto border-y border-card-line py-4 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", sessionPad(expanded))}>
        {done && (
          <div className="flex flex-1 flex-col items-center justify-center gap-2.5 text-center">
            <Icon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6" size={52} strokeWidth={1.6} className="text-accent" />
            <div className="text-[22px] font-extrabold">{QUIZ_COPY.done}</div>
            <p className="m-0 text-sm text-muted">{QUIZ_COPY.doneSummary(cards, rightFirstTry(run))}</p>
            {session.mode === "spaced" && <p className="m-0 text-sm text-muted">{QUIZ_COPY.doneSpaced(wrongFirstTry(run))}</p>}
          </div>
        )}

        {!done && slot && (
          <>
            <QuestionCard key={slot.id} picture={item?.img} src={item?.img ? imageUrls[item.img] : undefined}>
              <div className="text-[19px] leading-snug font-bold [overflow-wrap:anywhere] whitespace-pre-line">{slot.q ?? item?.q ?? ""}</div>
            </QuestionCard>
            {need > 1 && !answered && (
              <p role="status" className="m-0 -mb-1 text-[13px] font-bold text-muted tabular-nums">
                {MULTI_COPY.choose(need)} · {MULTI_COPY.chosen(selected.length, need)}
              </p>
            )}
            <div role="group" aria-label={QUIZ_COPY.answers} className="flex flex-col gap-2">
              {slot.opts.map((text, i) => {
                const state = answered ? optionState(slot, i) : selected.includes(i) ? "picked" : "idle";
                return (
                  <button key={`${slot.id}-${i}`} type="button" className="lr-choice" data-state={state} disabled={answered} aria-pressed={need > 1 && !answered ? selected.includes(i) : undefined} onClick={() => pick(i)}>
                    <b aria-hidden="true">{LETTERS[i]}</b>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{text}</span>
                    {state === "right" && <span className="sr-only">Đáp án đúng</span>}
                    {state === "wrong" && <span className="sr-only">Bạn đã chọn sai</span>}
                  </button>
                );
              })}
            </div>
            {answered && (
              <div
                ref={feedback}
                role="status"
                className={
                  wasRight
                    ? "rounded-[14px] border border-[rgba(47,143,85,.45)] bg-[rgba(47,143,85,.14)] px-3.5 py-3 text-sm leading-normal"
                    : "rounded-[14px] border border-[rgba(194,69,60,.45)] bg-[rgba(194,69,60,.14)] px-3.5 py-3 text-sm leading-normal"
                }
              >
                <strong>{wasRight ? QUIZ_COPY.right : QUIZ_COPY.wrong}</strong>
                {slot.multi && !wasRight && ` ${MULTI_COPY.correctWere(slot.multi.map((i) => LETTERS[i]).join(", "))}`} {item?.ex}
                {!wasRight && atFrontier && <span className="mt-1 block text-[13px] text-muted">{session.mode === "spaced" ? QUIZ_COPY.wrongSpaced : state?.asked === 1 ? QUIZ_COPY.wrongQuick : ""}</span>}
              </div>
            )}
          </>
        )}
      </div>

      <footer className={cn("flex items-center gap-2 py-3", sessionPad(expanded))}>
        {done ? (
          <>
            <div className="flex-auto" />
            {onRetry && wrong.length > 0 && (
              <Button className="min-h-12 px-5" onClick={() => onRetry(wrong)}>
                {QUIZ_COPY.retryWrong(wrong.length)}
              </Button>
            )}
            <Button variant="primary" className="min-h-12 px-7 text-[15px]" autoFocus onClick={onClose}>
              {QUIZ_COPY.close}
            </Button>
          </>
        ) : (
          <>
            <button
              type="button"
              aria-label={QUIZ_COPY.previous}
              aria-keyshortcuts="ArrowLeft"
              title={`${QUIZ_COPY.previous} (←)`}
              disabled={run.pos === 0}
              onClick={() => setRun(move(run, -1))}
              className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover disabled:cursor-default disabled:opacity-40 disabled:hover:bg-card"
            >
              <Icon d={ICONS.chevronLeft} size={22} strokeWidth={2.2} />
            </button>
            <p className="m-0 min-w-0 flex-auto truncate text-center text-[13px] text-muted compact:hidden">{slot && QUIZ_COPY.keys({ answered, last, options: slot.opts.length, first: run.pos === 0 })}</p>
            <Button title={QUIZ_COPY.skipHint} className="min-h-12 px-5" disabled={answered || !canSkip(run)} onClick={() => setRun(skip(run))}>
              {QUIZ_COPY.skip}
            </Button>
            <Button ref={next} variant="primary" className="min-h-12 min-w-[132px] px-6 text-[15px]" disabled={!answered} aria-keyshortcuts="ArrowRight" title={`${last ? QUIZ_COPY.results : QUIZ_COPY.next} (→)`} onClick={() => setRun(move(run, 1))}>
              {last ? QUIZ_COPY.results : QUIZ_COPY.next}
            </Button>
          </>
        )}
      </footer>
    </DialogContent>
  );
}
