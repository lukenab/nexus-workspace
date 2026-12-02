"use client";

import { useMemo, useState } from "react";
import { SubjectField } from "@/components/learn/subject-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { LEARN_COPY, MERGE_COPY } from "@/config/learn";
import { SUBJECT_MESSAGES } from "@/config/subjects";
import { useSubjectList } from "@/hooks/use-subjects";
import { MERGE_MAX_ITEMS, mergedSubject, mergedTitle, mergeDecks } from "@/lib/deck-merge";
import { cn } from "@/lib/utils";
import { useLearn } from "@/stores/learn-store";
import { useSubjects } from "@/stores/subjects-store";
import { useUi } from "@/stores/ui-store";
import type { Deck } from "@/types/learn";

type Props = {
  /** The decks to merge, in the order they were picked; null = closed. */
  decks: Deck[] | null;
  today: number;
  onClose: () => void;
  onMerged: (deck: Deck) => void;
};

const FIELD = "min-h-11 w-full rounded-xl border border-card-line bg-card px-3 text-sm text-ink";
const clip = (s: string, n = 140) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** "Gộp thành đề mới": shows what comes out of the decks picked (how many items are left, which are the repeats and which only look like one), asks for a name and a subject, and makes the deck. */
export function MergeDialog({ decks, today, onClose, onMerged }: Props) {
  return (
    <Dialog open={decks !== null} onOpenChange={(o) => !o && onClose()}>
      {decks && <Body decks={decks} today={today} onClose={onClose} onMerged={onMerged} />}
    </Dialog>
  );
}

function Body({ decks, today, onClose, onMerged }: { decks: Deck[]; today: number; onClose: () => void; onMerged: (deck: Deck) => void }) {
  const addDeck = useLearn((s) => s.addDeck);
  const notify = useUi((s) => s.notify);
  const { active, byId } = useSubjectList();
  const [title, setTitle] = useState(() => mergedTitle(decks));
  const [subjectId, setSubjectId] = useState<string | null>(() => mergedSubject(decks));
  const [dropSuspects, setDropSuspects] = useState(false);
  const [titleError, setTitleError] = useState(false);
  const kind = decks[0].kind;
  const word = kind === "quiz" ? "câu" : "thẻ";
  const merged = useMemo(() => mergeDecks(decks, today, { dropSuspects }), [decks, today, dropSuspects]);
  const repeats = merged.dropped.length;
  const tooMany = merged.items.length > MERGE_MAX_ITEMS;
  const suspects = merged.suspects;

  const create = () => {
    const name = title.trim().slice(0, 200);
    setTitleError(name === "");
    if (name === "" || tooMany || merged.items.length === 0) return;
    const deck: Deck = { id: crypto.randomUUID(), subjectId, title: name, kind, lastAt: 0, items: merged.items };
    addDeck(deck);
    notify(MERGE_COPY.created(name, decks.length, merged.items.length, word));
    onMerged(deck);
  };

  return (
    <DialogContent aria-describedby={undefined} className="flex max-h-[min(92dvh,760px)] w-[min(640px,calc(100%-32px))] flex-col gap-0 overflow-hidden p-0">
      <div className="flex shrink-0 items-center justify-between gap-3 px-6 pt-5 pb-3">
        <DialogTitle className="m-0 text-xl font-extrabold">{MERGE_COPY.title}</DialogTitle>
        <DialogCloseButton className="size-11" />
      </div>

      <div className="nx-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pb-4">
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {decks.map((d) => (
            <li key={d.id} className="max-w-full truncate rounded-pill border border-card-line bg-track/60 px-3 py-1 text-[12.5px] font-semibold">
              {d.title}
            </li>
          ))}
        </ul>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
          <label className="flex flex-col gap-1.5 text-[13px] font-bold">
            {MERGE_COPY.name}
            <input value={title} maxLength={200} autoFocus aria-invalid={titleError} onChange={(e) => (setTitle(e.target.value), setTitleError(false))} className={cn(FIELD, titleError && "border-danger")} />
            {titleError && (
              <span role="alert" className="text-[13px] font-normal text-danger">
                {MERGE_COPY.nameMissing}
              </span>
            )}
          </label>
          <div className="flex flex-col gap-1.5 text-[13px] font-bold">
            {LEARN_COPY.subject}
            <SubjectField
              label={LEARN_COPY.subject}
              value={subjectId}
              subjects={[...active, ...(subjectId && !active.some((s) => s.id === subjectId) && byId(subjectId) ? [byId(subjectId)!] : [])]}
              onChange={setSubjectId}
              onCreate={(name) => {
                const made = useSubjects.getState().create(name);
                if (made.ok) notify(SUBJECT_MESSAGES.created(made.subject.name));
                return made;
              }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-2xl border border-card-line bg-card px-4 py-3">
          <p aria-live="polite" className="m-0 text-sm font-bold tabular-nums">
            {repeats === 0 ? MERGE_COPY.noRepeats(merged.total, word) : MERGE_COPY.summary(merged.total, merged.items.length, repeats, word)}
          </p>
          {repeats > 0 && (
            <details>
              <summary className="cursor-pointer text-[13px] font-bold text-accent dark:text-focus">{MERGE_COPY.seeDropped(repeats, word)}</summary>
              <ul className="nx-scroll m-0 mt-2 flex max-h-56 list-none flex-col gap-2 overflow-y-auto p-0 pr-1">
                {merged.dropped.map((d, i) => (
                  <li key={i} className="text-[13px] leading-snug">
                    <div className="font-semibold break-words">{clip(d.q)}</div>
                    <div className="text-muted">
                      {MERGE_COPY.from(d.from)} · {d.reason === "same" ? MERGE_COPY.sameAs(d.sameAs) : MERGE_COPY.suspectDropped(d.sameAs)}
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        {(suspects.length > 0 || dropSuspects) && (
          <div className="flex flex-col gap-2 rounded-2xl border border-card-line bg-card px-4 py-3">
            <p className="m-0 text-sm leading-snug">{MERGE_COPY.suspects(suspects.length)}</p>
            <details>
              <summary className="cursor-pointer text-[13px] font-bold text-accent dark:text-focus">{MERGE_COPY.seeSuspects(suspects.length)}</summary>
              <ul className="nx-scroll m-0 mt-2 flex max-h-56 list-none flex-col gap-2 overflow-y-auto p-0 pr-1">
                {suspects.map((s, i) => (
                  <li key={i} className="text-[13px] leading-snug">
                    <div className="font-semibold break-words">{clip(s.q)}</div>
                    <div className="text-muted">{MERGE_COPY.suspectIn(s.titles[0], s.titles[1])}</div>
                  </li>
                ))}
              </ul>
            </details>
            <Switch checked={dropSuspects} onCheckedChange={setDropSuspects} className="w-full justify-between gap-3.5">
              <span className="text-sm font-bold">{MERGE_COPY.dropSuspects}</span>
            </Switch>
          </div>
        )}

        {tooMany && (
          <p role="alert" className="m-0 text-sm font-semibold text-danger">
            {MERGE_COPY.tooMany(merged.items.length, MERGE_MAX_ITEMS, word)}
          </p>
        )}
        <p className="m-0 text-xs leading-snug text-muted">{MERGE_COPY.fresh}</p>
      </div>

      <div className="flex shrink-0 justify-end gap-2 border-t border-card-line px-6 py-3.5">
        <Button size="sm" onClick={onClose}>
          {MERGE_COPY.cancel}
        </Button>
        <Button variant="primary" size="sm" className="px-4" disabled={tooMany || merged.items.length === 0} onClick={create}>
          {MERGE_COPY.create}
        </Button>
      </div>
    </DialogContent>
  );
}
