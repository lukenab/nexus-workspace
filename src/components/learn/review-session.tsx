"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AI_COPY, GRADES, LEARN_COPY } from "@/config/learn";
import { useAiStatus } from "@/hooks/use-ai-status";
import { ApiClientError } from "@/lib/api/client";
import { explainRemote, giveAiConsentRemote, type AiStatus } from "@/lib/ai-api";
import { intervalText, nextInterval, type Choice, type QueueEntry } from "@/lib/learn";
import { useLearn } from "@/stores/learn-store";
import type { Grade, LearnItem } from "@/types/learn";

export type Session = {
  id: number;
  title: string;
  queue: QueueEntry[];
  /** A round of multiple choice made from a deck of cards: for each card ("deckId/itemId") the options and the right one. */
  choices?: Record<string, Choice>;
};

type Props = {
  session: Session | null;
  today: number;
  onClose: () => void;
};

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** The window to go through items: flip a card and say how well you remembered, or answer a quiz. */
export function ReviewSession({ session, today, onClose }: Props) {
  return (
    <Dialog open={session !== null} onOpenChange={(open) => !open && onClose()}>
      {session && <SessionBody key={session.id} session={session} today={today} onClose={onClose} />}
    </Dialog>
  );
}

type Run = {
  queue: QueueEntry[];
  pos: number;
  flipped: boolean;
  /** Quiz: the option chosen on the current item. */
  picked: number | null;
  right: number;
  /** Items already put back once after "Quên". */
  again: string[];
};

const keyOf = (e: QueueEntry) => `${e.deckId}/${e.itemId}`;

type Explained = { name: "idle" } | { name: "consent" } | { name: "loading" } | { name: "done"; text: string; tip?: string } | { name: "error"; message: string };

/** "Giải thích thêm": one card explained by the AI service (only the text of the card is sent). Not shown without a server that has AI on. */
function Explain({ item, picked, status, onUsed }: { item: LearnItem; picked: number | null; status: AiStatus; onUsed: () => void }) {
  const [state, setState] = useState<Explained>({ name: "idle" });
  const left = Math.max(0, status.explain.limit - status.explain.used);

  const ask = async () => {
    setState({ name: "loading" });
    try {
      if (!status.consent) await giveAiConsentRemote();
      const res = await explainRemote({ q: item.q, a: item.a, ...(item.opts ? { opts: item.opts } : {}), ...(picked !== null ? { picked } : {}), ...(item.ex ? { ex: item.ex } : {}) });
      setState({ name: "done", text: res.explanation, tip: res.tip });
    } catch (e) {
      setState({ name: "error", message: e instanceof ApiClientError ? e.message : AI_COPY.failed });
    }
    onUsed();
  };

  if (state.name === "done") {
    return (
      <div role="status" className="rounded-[14px] border border-card-line bg-card px-3.5 py-3 text-sm leading-normal">
        <p className="m-0">{state.text}</p>
        {state.tip && <p className="mt-2 mb-0 text-muted">💡 {state.tip}</p>}
        <p className="mt-2 mb-0 text-xs text-muted">{AI_COPY.explainWarn}</p>
      </div>
    );
  }
  if (state.name === "consent") {
    return (
      <Button className="min-h-11 text-left whitespace-normal" onClick={ask}>
        {AI_COPY.explainConsent(status.provider)}
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Button className="min-h-11" disabled={state.name === "loading" || left === 0} onClick={() => (status.consent ? void ask() : setState({ name: "consent" }))}>
        {state.name === "loading" ? AI_COPY.explaining : AI_COPY.explain}
      </Button>
      {state.name === "error" && (
        <p role="alert" className="m-0 text-[13px] text-danger">
          {state.message}
        </p>
      )}
      <p className="m-0 text-xs text-muted">{left === 0 ? "Hết lượt giải thích hôm nay." : AI_COPY.explainLeft(left)}</p>
    </div>
  );
}

function SessionBody({ session, today, onClose }: { session: Session; today: number; onClose: () => void }) {
  const decks = useLearn((s) => s.decks);
  const grade = useLearn((s) => s.grade);
  const { status: ai, refresh: refreshAi } = useAiStatus();
  const [run, setRun] = useState<Run>({ queue: session.queue, pos: 0, flipped: false, picked: null, right: 0, again: [] });

  const total = session.queue.length;
  const done = run.pos >= run.queue.length;
  const entry = done ? null : run.queue[run.pos];
  const deck = entry ? decks.find((d) => d.id === entry.deckId) : undefined;
  const rawItem = deck?.items.find((i) => i.id === entry?.itemId);
  // in a round made from cards, a card is asked as a question with its options
  const choice = entry ? session.choices?.[keyOf(entry)] : undefined;
  const item = rawItem && choice ? { ...rawItem, opts: choice.opts, ans: choice.ans } : rawItem;

  /** Saves the grade, puts a forgotten item back once, and counts it. */
  const record = (g: Grade, current: Run): Run => {
    if (!entry) return current;
    const right = g >= 2;
    grade(entry.deckId, entry.itemId, g, right, today);
    const again = g === 0 && !current.again.includes(keyOf(entry));
    return {
      ...current,
      right: current.right + (right ? 1 : 0),
      queue: again ? [...current.queue, entry] : current.queue,
      again: again ? [...current.again, keyOf(entry)] : current.again,
    };
  };
  const advance = (current: Run): Run => ({ ...current, pos: current.pos + 1, flipped: false, picked: null });

  // Handlers (not state updaters) save the grade, so it is stored exactly once.
  const pickGrade = (g: Grade) => setRun(advance(record(g, run)));
  const pickOption = (i: number) => {
    if (run.picked !== null || !item) return;
    setRun({ ...record(i === item.ans ? 2 : 0, run), picked: i });
  };

  const isQuiz = Boolean(item?.opts);
  const answered = run.picked !== null;
  const wasRight = item !== undefined && run.picked === item.ans;
  const lastQuestion = run.pos + 1 >= run.queue.length;

  return (
    <DialogContent aria-describedby={undefined} className="w-[min(580px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <DialogTitle className="m-0 truncate text-base font-extrabold">{session.title}</DialogTitle>
          <div className="text-[13px] text-muted tabular-nums">{done ? `${total}/${total}` : `${Math.min(run.pos + 1, run.queue.length)}/${run.queue.length}`}</div>
        </div>
        <DialogCloseButton className="size-11" />
      </div>
      <div
        role="progressbar"
        aria-label="Tiến độ phiên học"
        aria-valuemin={0}
        aria-valuemax={run.queue.length}
        aria-valuenow={Math.min(run.pos, run.queue.length)}
        className="h-1.5 shrink-0 overflow-hidden rounded-[3px] bg-track"
      >
        <div className="h-full rounded-[3px] bg-accent transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(Math.min(run.pos, run.queue.length) / Math.max(1, run.queue.length)) * 100}%` }} />
      </div>

      {done && (
        <div className="flex flex-col items-center gap-2.5 pt-5 pb-1 text-center">
          <Icon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6" size={52} strokeWidth={1.6} className="text-accent" />
          <div className="text-[22px] font-extrabold">{LEARN_COPY.sessionDone}</div>
          <p className="m-0 text-sm text-muted">{LEARN_COPY.sessionDoneSub(total, run.right)}</p>
          <Button variant="primary" className="mt-1.5 min-h-12 px-7 text-[15px]" autoFocus onClick={onClose}>
            Xong
          </Button>
        </div>
      )}

      {!done && item && !isQuiz && (
        <>
          <div className="flex min-h-[180px] flex-col justify-center gap-3.5 rounded-[18px] border border-card-line bg-card p-[22px]">
            <div className="text-xs font-bold tracking-[0.04em] text-muted">CÂU HỎI</div>
            <div className="text-xl leading-snug font-bold">{item.q}</div>
            {run.flipped && (
              <div className="border-t border-card-line pt-3.5">
                <div className="mb-1.5 text-xs font-bold tracking-[0.04em] text-muted">ĐÁP ÁN</div>
                <div className="text-[17px] leading-normal">{item.a}</div>
                {item.ex && <div className="mt-2 text-[13px] leading-normal text-muted">{item.ex}</div>}
              </div>
            )}
          </div>
          {run.flipped && ai && <Explain key={`${keyOf(entry!)}#${run.pos}`} item={item} picked={null} status={ai} onUsed={refreshAi} />}
          {run.flipped ? (
            <div role="group" aria-label="Bạn nhớ được mức nào" className="grid grid-cols-4 gap-2">
              {GRADES.map((g) => (
                <button key={g.grade} type="button" className="lr-grade" onClick={() => pickGrade(g.grade)}>
                  <span>{g.label}</span>
                  <span className="text-xs font-medium text-muted">{intervalText(nextInterval(item, g.grade))}</span>
                </button>
              ))}
            </div>
          ) : (
            <Button variant="primary" className="min-h-12 text-[15px]" autoFocus onClick={() => setRun({ ...run, flipped: true })}>
              Hiện đáp án
            </Button>
          )}
        </>
      )}

      {!done && item && isQuiz && item.opts && (
        <>
          <div className="flex flex-col gap-2 rounded-[18px] border border-card-line bg-card px-[22px] py-5">
            <div className="text-xs font-bold tracking-[0.04em] text-muted">CÂU HỎI</div>
            <div className="text-[19px] leading-snug font-bold">{item.q}</div>
          </div>
          <div role="group" aria-label="Các đáp án" className="flex flex-col gap-2">
            {item.opts.map((text, i) => {
              const state = !answered ? "idle" : i === item.ans ? "right" : i === run.picked ? "wrong" : "idle";
              return (
                <button key={i} type="button" className="lr-choice" data-state={state} disabled={answered} onClick={() => pickOption(i)}>
                  <b aria-hidden="true">{LETTERS[i]}</b>
                  <span className="min-w-0 flex-1">{text}</span>
                  {state === "right" && <span className="sr-only">Đáp án đúng</span>}
                  {state === "wrong" && <span className="sr-only">Bạn đã chọn sai</span>}
                </button>
              );
            })}
          </div>
          {answered && (
            <>
              <div
                role="status"
                className={
                  wasRight
                    ? "rounded-[14px] border border-[rgba(47,143,85,.45)] bg-[rgba(47,143,85,.14)] px-3.5 py-3 text-sm leading-normal"
                    : "rounded-[14px] border border-[rgba(194,69,60,.45)] bg-[rgba(194,69,60,.14)] px-3.5 py-3 text-sm leading-normal"
                }
              >
                <strong>{wasRight ? LEARN_COPY.right : LEARN_COPY.wrong}</strong> {item.ex}
              </div>
              {ai && <Explain key={`${keyOf(entry!)}#${run.pos}`} item={item} picked={run.picked} status={ai} onUsed={refreshAi} />}
              <Button variant="primary" className="min-h-12 text-[15px]" autoFocus onClick={() => setRun(advance(run))}>
                {lastQuestion ? "Xem kết quả" : "Câu tiếp"}
              </Button>
            </>
          )}
        </>
      )}
    </DialogContent>
  );
}
