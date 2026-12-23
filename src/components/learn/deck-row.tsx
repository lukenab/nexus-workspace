import { useState, type CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { DeckBar } from "@/components/learn/deck-bar";
import { PauseDialog } from "@/components/learn/pause-dialog";
import { ResetDeckDialog } from "@/components/learn/reset-deck-dialog";
import { ShareDialog } from "@/components/share/share-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ARCHIVE_COPY } from "@/config/archive";
import { ICONS } from "@/config/icons";
import { EDIT_COPY, KIND_LABEL, LEARN_COPY, MERGE_COPY, PAUSE_COPY, RESET_COPY } from "@/config/learn";
import { SHARE_COPY } from "@/config/shares";
import { SUBJECT_COPY } from "@/config/subjects";
import { useCanShare } from "@/hooks/use-shares";
import { cn } from "@/lib/utils";
import { dueSplit, lastStudiedText, pausedOn, reviewDueIn, studyModes } from "@/lib/learn";
import type { Deck } from "@/types/learn";
import { clearProgress } from "@/lib/quiz-progress";
import { archiveWithUndo } from "@/stores/archive-actions";
import { useLearn } from "@/stores/learn-store";
import type { Subject } from "@/types/subjects";

type Props = {
  deck: Deck;
  today: number;
  /** The deck's subject (it may be archived), null for none. */
  subject: Subject | null;
  /** `review`: the deck has items seen before that are due (so the button is "Ôn"); otherwise it is learnt or studied ahead ("Học"). */
  onStart: (deck: Deck, review: boolean) => void;
  /** "Sửa bộ thẻ": opens the editor. */
  onEdit: (deck: Deck) => void;
  /** While decks are being picked to merge (lib/deck-merge.ts): the row is a tick box instead of "Học" and the menu; a deck of the other kind is dimmed and cannot be ticked. */
  pick?: { checked: boolean; blocked: boolean; onToggle: () => void };
};

/** One line: name and subline | "12 mục · 5 đến hạn" | learnt bar | "Ôn" (items due) or "Học" (study ahead). */
export function DeckRow({ deck, today, subject, onStart, onEdit, pick }: Props) {
  const canShare = useCanShare();
  const [sharing, setSharing] = useState(false);
  const [pausing, setPausing] = useState(false);
  const pauseDeck = useLearn((s) => s.pauseDeck);
  const resumeDeck = useLearn((s) => s.resumeDeck);
  const resetDeck = useLearn((s) => s.resetDeck);
  const [resetting, setResetting] = useState(false);
  const paused = pausedOn(deck, today);
  const split = dueSplit(deck, today);
  const total = deck.items.length;
  // "Ôn" when something seen before is due; a deck of new cards (or one with nothing due) is learnt: "Học"
  const review = reviewDueIn(deck, today) > 0;
  const verb = review ? LEARN_COPY.review : LEARN_COPY.study;
  return (
    <div
      className={cn("lr-row", paused && "lr-row--paused", pick && "cursor-pointer", pick?.checked && "bg-accent/10", pick?.blocked && "cursor-default opacity-45")}
      onClick={pick && !pick.blocked ? pick.onToggle : undefined}
    >
      <div className="lr-main">
        <span className="lr-name" title={deck.title}>
          {deck.title}
        </span>
        <span className="lr-sub">
          <span aria-hidden="true" className="lr-dot" style={subject ? ({ "--hc": subject.color } as CSSProperties) : undefined} />
          <span className="truncate">
            {subject ? subject.name : SUBJECT_COPY.noSubject} · {studyModes(deck).map((m) => (m === "quiz" ? KIND_LABEL.quiz : KIND_LABEL.cards)).join(", ")} · {lastStudiedText(deck.lastAt, today)}
          </span>
        </span>
      </div>
      <div className="lr-meta">
        {total} mục · {paused ? PAUSE_COPY.state(deck.pausedUntil ?? null) : LEARN_COPY.split(split.review, split.fresh) || "0 đến hạn"}
      </div>
      <DeckBar deck={deck} />
      {pick ? (
        <div className="flex items-center justify-end pr-2">
          <button
            type="button"
            role="checkbox"
            aria-checked={pick.checked}
            aria-label={MERGE_COPY.pick(deck.title)}
            disabled={pick.blocked}
            title={pick.blocked ? MERGE_COPY.otherKind : undefined}
            className="grid size-11 cursor-pointer place-items-center border-0 bg-transparent p-0 disabled:cursor-default"
          >
            <span aria-hidden="true" className={cn("grid size-5 place-items-center rounded-md border-[1.5px] text-white", pick.checked ? "border-accent bg-accent" : "border-card-line")}>
              {pick.checked && <Icon d="M5 12.5l4.5 4.5L19 7.5" size={14} strokeWidth={2.6} />}
            </span>
          </button>
        </div>
      ) : (
      <div className="flex items-center justify-end">
        <button type="button" className="lr-ghost" aria-label={`${verb} ${deck.title}`} onClick={() => onStart(deck, review)}>
          {verb}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Thêm hành động cho ${deck.title}`}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:bg-[rgba(127,127,127,.16)] hover:text-ink"
          >
            <Icon d={ICONS.more} size={20} strokeWidth={3} />
          </DropdownMenuTrigger>
          <DropdownMenuContent aria-label={`Hành động với ${deck.title}`} align="end">
            <DropdownMenuItem onClick={() => onEdit(deck)}>{EDIT_COPY.editDeck}</DropdownMenuItem>
            {paused ? (
              <DropdownMenuItem title={PAUSE_COPY.resumeTip} onClick={() => resumeDeck(deck.id)}>
                {PAUSE_COPY.resume}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem title={PAUSE_COPY.actionTip} onClick={() => setPausing(true)}>
                {PAUSE_COPY.action}
              </DropdownMenuItem>
            )}
            {total > 0 && <DropdownMenuItem onClick={() => setResetting(true)}>{RESET_COPY.action}</DropdownMenuItem>}
            {canShare && <DropdownMenuItem onClick={() => setSharing(true)}>{SHARE_COPY.action}</DropdownMenuItem>}
            <DropdownMenuItem onClick={() => archiveWithUndo("deck", deck.id)}>{ARCHIVE_COPY.action}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      )}
      {pausing && (
        <PauseDialog
          deck={deck}
          today={today}
          onClose={() => setPausing(false)}
          onPause={(d, until) => {
            pauseDeck(d.id, until);
            setPausing(false);
          }}
        />
      )}
      {resetting && (
        <ResetDeckDialog
          deck={deck}
          onCancel={() => setResetting(false)}
          onConfirm={(d) => {
            setResetting(false);
            resetDeck(d.id, today);
            // a round left half way on it would bring the old progress back
            void clearProgress(d.id, "cards");
            void clearProgress(d.id, "quiz");
          }}
        />
      )}
      {canShare && sharing && <ShareDialog open onClose={() => setSharing(false)} kind="deck" sourceId={deck.id} title={deck.title} itemCount={total} />}
    </div>
  );
}
