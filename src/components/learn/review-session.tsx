"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MutableRefObject } from "react";
import { QuestionCard } from "@/components/learn/question-picture";
import { QuizBody } from "@/components/learn/quiz-session";
import { ResetDeckDialog } from "@/components/learn/reset-deck-dialog";
import { RestartMenu } from "@/components/learn/restart-menu";
import { Icon } from "@/components/icon";
import { FlashEnd, FlashEndActions } from "@/components/learn/flash-end";
import { ExpandButton, ignoreRepeat, sessionPad, sessionWindow, useExpanded } from "@/components/learn/session-frame";
import { Button } from "@/components/ui/button";
import { ICONS } from "@/config/icons";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FLASH_COPY, GRADES, LEARN_COPY } from "@/config/learn";
import { MULTI_COPY } from "@/config/quiz-multi";
import { useItemImageUrls } from "@/hooks/use-item-images";
import { gradedToday, intervalText, scheduleAfter, type Choice, type QueueEntry } from "@/lib/learn";
import type { QuizOptions, QuizScope } from "@/lib/quiz-options";
import { optionState, slotRight, type QuizMode, type QuizRun } from "@/lib/quiz-run";
import { cardKey as keyOf, roundCards, roundStanding, summarizeRound, takeBack, unsureCards } from "@/lib/flash-round";
import { packFlash, type FlashRun } from "@/lib/flash-save";
import { clearProgress, flushProgress, saveProgress } from "@/lib/quiz-progress";
import { cn } from "@/lib/utils";
import { useLearn, type GradeUndo } from "@/stores/learn-store";
import { useUi } from "@/stores/ui-store";
import type { Grade } from "@/types/learn";

export type Session = {
  id: number;
  title: string;
  queue: QueueEntry[];
  /** A round of multiple choice made from a deck of cards: for each card ("deckId/itemId") the options and the right one. */
  choices?: Record<string, Choice>;
  /** Set for a round of multiple choice on one deck (components/learn/quiz-session.tsx); a session without it is flashcards, or the mix of "Hôm nay". */
  /** Set for a round of flashcards on one deck: where it is kept so it can go on (lib/flash-save.ts); `resume` is a round left half way. */
  flash?: { deckId: string; review: boolean; resume?: FlashRun };
  quiz?: { mode: QuizMode; reshuffle: boolean; deckId: string; review: boolean; options: QuizOptions; scope: QuizScope; resume?: QuizRun };
};

type Props = {
  session: Session | null;
  today: number;
  onClose: () => void;
  /** "Ôn lại các câu sai" at the end of a round of multiple choice: a new round with only these cards. */
  onRetry?: (session: Session, itemIds: string[]) => void;
  /** A new round of flashcards with these cards of this one; `part`: only some of them, so the bar of the deck is left alone. */
  onRestart: (session: Session, cards: QueueEntry[], part: boolean) => void;
  /** "Đặt lại tiến độ cả bộ" was confirmed in a round on one deck. */
  onReset: (deckId: string) => void;
};

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** The window to go through items: flip a card and say how well you remembered, or answer a quiz. */
export function ReviewSession({ session, today, onClose, onRetry, onRestart, onReset }: Props) {
  // A round of multiple choice that is left half way keeps its place (lib/quiz-progress.ts); the round says so when the window closes.
  const finish = useRef<(() => void) | null>(null);
  const leave = () => {
    finish.current?.();
    onClose();
  };
  return (
    <Dialog open={session !== null} onOpenChange={(open) => !open && leave()}>
      {session &&
        (session.quiz ? (
          <QuizBody
            key={session.id}
            session={{ title: session.title, queue: session.queue, choices: session.choices, ...session.quiz }}
            today={today}
            onClose={leave}
            finishRef={finish}
            onRetry={onRetry && ((ids) => onRetry(session, ids))}
          />
        ) : (
          <SessionBody key={session.id} session={session} today={today} onClose={leave} finishRef={finish} onRestart={(cards, part) => onRestart(session, cards, part)} onReset={onReset} />
        ))}
    </Dialog>
  );
}

type Run = {
  queue: QueueEntry[];
  pos: number;
  flipped: boolean;
  /** Quiz: the option chosen on the current item. */
  picked: number | null;
  /** A question with several right answers: what is chosen so far (all of it once answered). */
  picks?: number[];
  right: number;
  /** Items already put back once after "Quên". */
  again: string[];
  /** The grade given to the item at each place of the queue (a card that was graded is not graded twice when the person goes back to it). */
  graded: Record<number, Grade>;
};

type BodyProps = {
  session: Session;
  today: number;
  onClose: () => void;
  finishRef: MutableRefObject<(() => void) | null>;
  onRestart: (cards: QueueEntry[], part: boolean) => void;
  onReset: (deckId: string) => void;
};

function SessionBody({ session, today, onClose, finishRef, onRestart, onReset }: BodyProps) {
  const decks = useLearn((s) => s.decks);
  const grade = useLearn((s) => s.grade);
  const ungrade = useLearn((s) => s.ungrade);
  const notify = useUi((s) => s.notify);
  const [expanded, toggleExpanded] = useExpanded();
  const resume = session.flash?.resume;
  const [run, setRun] = useState<Run>({ queue: resume?.queue ?? session.queue, pos: resume?.pos ?? 0, flipped: false, picked: null, right: resume?.right ?? 0, again: resume?.again ?? [], graded: resume?.graded ?? {} });

  // a round of flashcards on one deck: where the person is gets written down after every move, forgotten when the round ends, and kept when it is left
  const flash = session.flash;
  const ended = run.pos >= run.queue.length;
  const started = run.pos > 0 || Object.keys(run.graded).length > 0;
  const wrote = useRef(false);
  useEffect(() => {
    if (!flash) return;
    if (ended) void clearProgress(flash.deckId, "cards");
    else if (started) {
      wrote.current = true;
      saveProgress(packFlash(run, { deckId: flash.deckId, title: session.title, review: flash.review }));
    } else if (wrote.current) {
      // back where the round began (the only grade taken back): what was written down would bring that grade back
      wrote.current = false;
      void clearProgress(flash.deckId, "cards");
    }
  }, [run, ended, started, flash, session.title]);
  const latest = useRef({ ended, started, pos: run.pos, total: run.queue.length });
  useEffect(() => {
    latest.current = { ended, started, pos: run.pos, total: run.queue.length };
  });
  useEffect(() => {
    if (!flash) return;
    finishRef.current = () => {
      const now = latest.current;
      if (now.ended || !now.started) return;
      flushProgress();
      notify(FLASH_COPY.saved(now.pos, now.total));
    };
    return () => {
      finishRef.current = null;
    };
  }, [flash, finishRef, notify]);

  const done = run.pos >= run.queue.length;
  const entry = done ? null : run.queue[run.pos];
  const deck = entry ? decks.find((d) => d.id === entry.deckId) : undefined;
  const rawItem = deck?.items.find((i) => i.id === entry?.itemId);
  // in a round made from cards, a card is asked as a question with its options
  const choice = entry ? session.choices?.[keyOf(entry)] : undefined;
  const item = rawItem && choice ? { ...rawItem, opts: choice.opts, ans: choice.ans, multi: undefined } : rawItem;
  // the pictures of the questions of this round are asked for once, when it opens
  const imageIds = useMemo(() => session.queue.flatMap((e) => { const img = decks.find((d) => d.id === e.deckId)?.items.find((i) => i.id === e.itemId)?.img; return img && !session.choices?.[keyOf(e)] ? [img] : []; }), [decks, session.queue, session.choices]);
  const imageUrls = useItemImageUrls(imageIds);

  // the last grade of a card in this window, kept to take it back once ("Hoàn tác"); a question of multiple choice cannot be taken back
  const [undo, setUndo] = useState<{ place: number; putBack: boolean; remembered: boolean; was: GradeUndo } | null>(null);
  const [undone, setUndone] = useState(0);
  const card = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (undone) card.current?.focus({ preventScroll: true });
  }, [undone]);
  const undoLast = () => {
    if (!undo) return;
    ungrade(undo.was);
    setRun({ ...takeBack(run, undo), flipped: true, picked: null, picks: [] });
    setUndo(null);
    setUndone((n) => n + 1);
  };

  /** Saves the grade, puts a forgotten item back once, and counts it. */
  const record = (g: Grade, current: Run): Run => {
    if (!entry) return current;
    // "Khó" is a remembered answer (the bar of the deck counts it so)
    const right = g >= 1;
    const was = grade(entry.deckId, entry.itemId, g, right, today);
    const again = g === 0 && !current.again.includes(keyOf(entry));
    setUndo(was && !item?.opts ? { place: current.pos, putBack: again, remembered: right, was } : null);
    return {
      ...current,
      right: current.right + (right ? 1 : 0),
      queue: again ? [...current.queue, entry] : current.queue,
      again: again ? [...current.again, keyOf(entry)] : current.again,
      graded: { ...current.graded, [current.pos]: g },
    };
  };
  const advance = (current: Run): Run => ({ ...current, pos: current.pos + 1, flipped: false, picked: null, picks: [] });
  /** Previous or next card, graded or not (the end of the queue is the result screen). */
  const go = (delta: number) => setRun((r) => ({ ...r, pos: Math.max(0, Math.min(r.queue.length, r.pos + delta)), flipped: false, picked: null, picks: [] }));
  const [menuOpen, setMenuOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const cards = roundCards(run.queue);
  const unsure = unsureCards(run.queue, run.graded);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    // a menu or a dialog opened from here is a portal: React sends its keys up to this handler too, and none of them is for the card
    if (menuOpen || resetting || !e.currentTarget.contains(e.target as Node)) return;
    if (e.ctrlKey || e.altKey || e.metaKey || (e.target as HTMLElement).tagName === "INPUT") return;
    if (e.key.toLowerCase() === "z") {
      if (!e.repeat) undoLast();
      return;
    }
    if (done) return;
    const byKey = GRADES.find((g) => g.key === e.key);
    if (byKey) {
      // only a card that is turned over and not graded yet
      if (!e.repeat && item && !isQuiz && run.flipped && run.graded[run.pos] === undefined) pickGrade(byKey.grade);
      return;
    }
    if (isQuiz || ignoreRepeat(e)) return;
    if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
  };

  // Handlers (not state updaters) save the grade, so it is stored exactly once.
  const pickGrade = (g: Grade) => setRun(advance(record(g, run)));
  const need = item?.multi?.length ?? 1;
  const picks = run.picks ?? [];
  const pickOption = (i: number) => {
    if (run.picked !== null || !item) return;
    if (item.multi && need > 1) {
      // several right answers: choosing again takes it back; the question is answered when the last of them is chosen
      const now = picks.includes(i) ? picks.filter((x) => x !== i) : [...picks, i];
      if (now.length < need) {
        setRun({ ...run, picks: now });
        return;
      }
      const sorted = [...now].sort((a, b) => a - b);
      const right = sorted.every((x, k) => x === item.multi![k]);
      setRun({ ...record(right ? 2 : 0, run), picked: sorted[0], picks: sorted });
      return;
    }
    setRun({ ...record(i === item.ans ? 2 : 0, run), picked: i });
  };

  const isQuiz = Boolean(item?.opts);
  const answered = run.picked !== null;
  const nextRef = useRef<HTMLButtonElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  // after an answer the explanation is brought into view and the focus goes to the button that goes on, so Enter does it
  useEffect(() => {
    if (!answered) return;
    feedback.current?.scrollIntoView({ block: "nearest" });
    nextRef.current?.focus({ preventScroll: true });
  }, [answered, run.pos]);
  const wasRight = item !== undefined && slotRight({ ans: item.ans ?? -1, multi: item.multi, picked: run.picked, picks });
  const lastQuestion = run.pos + 1 >= run.queue.length;
  /** What stands under a grade: when the card really comes back after it. */
  const when = (g: Grade): string => {
    if (!item || !entry) return "";
    if (g === 0) return run.again.includes(keyOf(entry)) ? intervalText(0) : FLASH_COPY.laterInRound;
    if (gradedToday(item, today) && item.ivl >= 1) return FLASH_COPY.keep;
    return intervalText(scheduleAfter(item, g, today).dueDay - today);
  };
  // forgotten today: any grade that remembers it brings it back tomorrow, so the three say the same
  const forgotToday = Boolean(item && gradedToday(item, today) && item.ivl === 0);
  const standing = roundStanding(run.queue, run.graded);
  const summary = done ? summarizeRound(run.queue, run.graded) : null;
  const endCard = (e: QueueEntry) => {
    const found = decks.find((d) => d.id === e.deckId)?.items.find((i) => i.id === e.itemId);
    return found ? { q: found.q, days: found.dueDay - today } : null;
  };
  const undoButton = undo && (
    <button type="button" className="lr-ghost ml-auto" aria-keyshortcuts="Z" onClick={undoLast}>
      <span aria-hidden="true">↶</span> {FLASH_COPY.undo} <span className="compact:hidden">{FLASH_COPY.undoKey}</span>
    </button>
  );

  return (
    <DialogContent
      aria-describedby={undefined}
      onKeyDown={onKey}
      className={cn(sessionWindow(expanded), "transition-[width,height,border-radius] duration-200 motion-reduce:transition-none")}
    >
      <header className={cn("flex flex-col gap-3 pt-5 pb-3", sessionPad(expanded))}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="m-0 truncate text-base font-extrabold">{session.title}</DialogTitle>
            <div className="text-[13px] text-muted tabular-nums">{done ? LEARN_COPY.sessionDone : FLASH_COPY.place(run.pos + 1, run.queue.length, standing.remembered, standing.forgotten)}</div>
          </div>
          <span className="flex shrink-0 items-center gap-2">
            {!done && (
              <RestartMenu
                total={cards.length}
                unsure={unsure.length}
                open={menuOpen}
                onOpenChange={setMenuOpen}
                onAgain={() => onRestart(cards, false)}
                onUnsure={() => onRestart(unsure, true)}
                onReset={flash ? () => setResetting(true) : undefined}
              />
            )}
            <ExpandButton expanded={expanded} onToggle={toggleExpanded} />
            <DialogCloseButton className="size-11" />
          </span>
        </div>
        {/* two parts over the different cards of the round: remembered, then forgotten, by the latest grade of each */}
        <div
          role="progressbar"
          aria-label={FLASH_COPY.barLabel}
          aria-valuemin={0}
          aria-valuemax={standing.total}
          aria-valuenow={standing.remembered + standing.forgotten}
          aria-valuetext={FLASH_COPY.barText(standing.remembered, standing.forgotten, standing.total)}
          className="flex h-1.5 shrink-0 overflow-hidden rounded-[3px] bg-track"
        >
          <div className="h-full bg-accent transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(standing.remembered / Math.max(1, standing.total)) * 100}%` }} />
          <div className="h-full bg-danger transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(standing.forgotten / Math.max(1, standing.total)) * 100}%` }} />
        </div>
      </header>

      <div className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto border-y border-card-line py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", sessionPad(expanded))}>
        {summary && (
          <>
            <FlashEnd summary={summary} card={endCard} />
            <div className="flex">{undoButton}</div>
          </>
        )}

        {!done && item && !isQuiz && (
          <>
            {/* The card turns over when it is pressed (Space and Enter do the same); a new card starts with its question up. It takes the height the window has left, with the arrows and the grades under it. */}
            <div className="flex min-h-[210px] flex-1 [perspective:1400px]">
              <button
                key={run.pos}
                ref={card}
                type="button"
                autoFocus
                data-flipped={run.flipped}
                aria-label={run.flipped ? "Đang xem đáp án. Bấm để lật về câu hỏi." : "Đang xem câu hỏi. Bấm để lật xem đáp án."}
                onClick={() => setRun({ ...run, flipped: !run.flipped })}
                className={cn("relative block w-full cursor-pointer rounded-[20px] border-0 bg-transparent p-0 text-left text-ink transition-transform duration-500 ease-out [transform-style:preserve-3d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none data-[flipped=true]:[transform:rotateY(180deg)]")}
              >
                <span aria-hidden={run.flipped} className="absolute inset-0 flex flex-col gap-3.5 overflow-y-auto [&>:first-child]:mt-auto [&>:last-child]:mb-auto rounded-[20px] border border-card-line bg-card p-[26px] [-webkit-backface-visibility:hidden] [backface-visibility:hidden]">
                  <span className="text-xs font-bold tracking-[0.04em] text-muted">CÂU HỎI</span>
                  <span className={cn("leading-snug font-bold whitespace-pre-line compact:text-[22px]", expanded ? "text-[32px]" : "text-[26px]")}>{item.q}</span>
                </span>
                <span aria-hidden={!run.flipped} className="absolute inset-0 flex flex-col gap-3 overflow-y-auto [&>:first-child]:mt-auto [&>:last-child]:mb-auto rounded-[20px] border border-card-line bg-card p-[26px] [-webkit-backface-visibility:hidden] [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  <span className="text-xs font-bold tracking-[0.04em] text-muted">ĐÁP ÁN</span>
                  <span className={cn("leading-normal whitespace-pre-line compact:text-[19px]", expanded ? "text-[24px]" : "text-[22px]")}>{item.a}</span>
                  {item.ex && <span className="text-[13px] leading-normal whitespace-pre-line text-muted">{item.ex}</span>}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label="Thẻ trước"
                aria-keyshortcuts="ArrowLeft"
                title="Thẻ trước (←)"
                disabled={run.pos === 0}
                onClick={() => go(-1)}
                className="grid size-12 cursor-pointer place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover disabled:cursor-default disabled:opacity-40 disabled:hover:bg-card"
              >
                <Icon d={ICONS.chevronLeft} size={22} strokeWidth={2.2} />
              </button>
              <span className="min-w-24 text-center text-sm font-bold tabular-nums">
                {run.pos + 1} / {run.queue.length}
              </span>
              <button
                type="button"
                aria-label={lastQuestion ? "Kết thúc" : "Thẻ tiếp"}
                aria-keyshortcuts="ArrowRight"
                title={lastQuestion ? "Kết thúc" : "Thẻ tiếp (→)"}
                onClick={() => go(1)}
                className="grid size-12 cursor-pointer place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover"
              >
                <Icon d={ICONS.chevronRight} size={22} strokeWidth={2.2} />
              </button>
            </div>

            <div className="flex min-h-[64px] items-center justify-center">
              {run.graded[run.pos] !== undefined ? (
                <p className="m-0 text-center text-sm font-bold text-muted">{FLASH_COPY.graded(GRADES.find((g) => g.grade === run.graded[run.pos])?.label ?? "")}</p>
              ) : run.flipped ? (
                <div role="group" aria-label={FLASH_COPY.gradeGroup} className="grid w-full grid-cols-4 gap-2">
                  {GRADES.map((g) => {
                    const why = forgotToday && g.grade > 0 ? FLASH_COPY.forgotToday : "";
                    return (
                      <button key={g.grade} type="button" className="lr-grade" aria-keyshortcuts={g.key} aria-label={`${g.label}: ${g.hint}. ${when(g.grade)}${why && `. ${why}`}`} onClick={() => pickGrade(g.grade)}>
                        <span>{g.label}</span>
                        <span className="text-xs font-medium text-muted">{when(g.grade)}</span>
                        {/* the label of the button already says it all to a screen reader */}
                        <span aria-hidden="true" className="lr-grade-tip">
                          {FLASH_COPY.tip(g.hint, g.key)}
                          {why && <span className="block font-medium text-muted">{why}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="m-0 text-center text-[13px] text-muted">{FLASH_COPY.flipHint}</p>
              )}
            </div>
            {/* only once there is something to take back, so a round starts with nothing under the grades */}
            {undoButton && <div className="-mt-2 flex">{undoButton}</div>}
          </>
        )}

        {!done && item && isQuiz && item.opts && (
          <>
            <QuestionCard key={`${run.pos}`} picture={item.img && !choice ? item.img : undefined} src={item.img ? imageUrls[item.img] : undefined}>
              <div className="flex flex-col gap-2">
                <div className="text-xs font-bold tracking-[0.04em] text-muted">CÂU HỎI</div>
                <div className="text-[19px] leading-snug font-bold [overflow-wrap:anywhere] whitespace-pre-line">{item.q}</div>
              </div>
            </QuestionCard>
            {need > 1 && !answered && (
              <p role="status" className="m-0 -mb-1 text-[13px] font-bold text-muted tabular-nums">
                {MULTI_COPY.choose(need)} · {MULTI_COPY.chosen(picks.length, need)}
              </p>
            )}
            <div role="group" aria-label="Các đáp án" className="flex flex-col gap-2">
              {item.opts.map((text, i) => {
                const state = answered ? optionState({ ans: item.ans ?? -1, multi: item.multi, picked: run.picked, picks }, i) : picks.includes(i) ? "picked" : "idle";
                return (
                  <button key={i} type="button" className="lr-choice" data-state={state} disabled={answered} onClick={() => pickOption(i)}>
                    <b aria-hidden="true">{LETTERS[i]}</b>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{text}</span>
                    {state === "right" && <span className="sr-only">Đáp án đúng</span>}
                    {state === "wrong" && <span className="sr-only">Bạn đã chọn sai</span>}
                  </button>
                );
              })}
            </div>
            {answered && (
              <>
                <div
                  ref={feedback}
                  role="status"
                  className={
                    wasRight
                      ? "rounded-[14px] border border-[rgba(47,143,85,.45)] bg-[rgba(47,143,85,.14)] px-3.5 py-3 text-sm leading-normal"
                      : "rounded-[14px] border border-[rgba(194,69,60,.45)] bg-[rgba(194,69,60,.14)] px-3.5 py-3 text-sm leading-normal"
                  }
                >
                  <strong>{wasRight ? LEARN_COPY.right : LEARN_COPY.wrong}</strong>
                  {item.multi && !wasRight && ` ${MULTI_COPY.correctWere(item.multi.map((i) => LETTERS[i]).join(", "))}`} {item.ex}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {summary && (
        <footer className={cn("flex flex-wrap items-center gap-2 py-3", sessionPad(expanded))}>
          <FlashEndActions weak={summary.weak.length} onWeak={() => onRestart(summary.weak, true)} onAgain={() => onRestart(cards, false)} onClose={onClose} />
        </footer>
      )}

      {!done && item && isQuiz && (
        <footer className={cn("flex items-center justify-end gap-2 py-3", sessionPad(expanded))}>
          <Button ref={nextRef} variant="primary" className="min-h-12 min-w-[132px] px-6 text-[15px]" disabled={!answered} onClick={() => setRun(advance(run))}>
            {lastQuestion ? "Xem kết quả" : "Câu tiếp"}
          </Button>
        </footer>
      )}
      <ResetDeckDialog
        deck={resetting ? (decks.find((d) => d.id === flash?.deckId) ?? null) : null}
        onCancel={() => setResetting(false)}
        onConfirm={(d) => {
          setResetting(false);
          onReset(d.id);
        }}
      />
    </DialogContent>
  );
}
