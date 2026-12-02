import { DeckRow } from "@/components/learn/deck-row";
import { Button } from "@/components/ui/button";
import { LEARN_COPY, MERGE_COPY } from "@/config/learn";
import { mergeKind } from "@/lib/deck-merge";
import { inSubject } from "@/lib/learn";
import type { Deck } from "@/types/learn";
import type { Subject } from "@/types/subjects";

/** Picking decks to merge (the button "Gộp đề" of the header): the ids in the order they were ticked, and what to do next. */
export type MergePick = { picked: string[]; onToggle: (id: string) => void; onCancel: () => void; onGo: () => void };

type Props = {
  decks: Deck[];
  today: number;
  byId: (id: string | null) => Subject | null;
  subject: string;
  onStart: (deck: Deck, review: boolean) => void;
  onEdit: (deck: Deck) => void;
  merge?: MergePick | null;
};

/** Bộ thẻ: one row per deck (no card around each), and a way to make a new one from a document. While merging, each row is a tick box and a bar at the bottom says what is chosen. */
export function DecksTab({ decks, today, byId, subject, onStart, onEdit, merge }: Props) {
  const shown = decks.filter((d) => inSubject(d.subjectId, subject));
  const chosen = merge ? merge.picked.flatMap((id) => shown.find((d) => d.id === id) ?? []) : [];
  const kind = chosen.length > 0 ? chosen[0].kind : null;
  const items = chosen.reduce((n, d) => n + d.items.length, 0);
  const ready = chosen.length >= 2 && mergeKind(chosen) !== null;
  return (
    <div className="lr-body">
      {merge && <p className="m-0 text-[13px] text-muted">{kind ? MERGE_COPY.kindNote(kind) : MERGE_COPY.hint}</p>}
      {shown.length === 0 ? (
        <p className="m-0 py-6 text-center text-[15px] text-muted">{LEARN_COPY.noDecks}</p>
      ) : (
        <div className="lr-list">
          {shown.map((deck) => (
            <DeckRow
              key={deck.id}
              deck={deck}
              today={today}
              subject={byId(deck.subjectId)}
              onStart={onStart}
              onEdit={onEdit}
              pick={merge ? { checked: merge.picked.includes(deck.id), blocked: kind !== null && deck.kind !== kind, onToggle: () => merge.onToggle(deck.id) } : undefined}
            />
          ))}
        </div>
      )}
      {merge && (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-card-line bg-menu px-4 py-3 shadow-[0_10px_30px_rgba(0,0,0,.16)]">
          <span aria-live="polite" className="mr-auto text-sm font-bold">
            {chosen.length === 0 ? MERGE_COPY.needTwo : MERGE_COPY.picked(chosen.length, items, kind === "quiz")}
          </span>
          <Button size="sm" onClick={merge.onCancel}>
            {MERGE_COPY.cancel}
          </Button>
          <Button variant="primary" size="sm" className="px-4" disabled={!ready} title={ready ? undefined : MERGE_COPY.needTwo} onClick={merge.onGo}>
            {MERGE_COPY.go}
          </Button>
        </div>
      )}
    </div>
  );
}
