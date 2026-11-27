"use client";

import { Icon } from "@/components/icon";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { MODE_COPY } from "@/config/learn";
import type { Deck } from "@/types/learn";

export type ModeRequest = { id: number; deck: Deck; review: boolean } | null;

type Props = {
  request: ModeRequest;
  onClose: () => void;
  onFlashcard: (deck: Deck, review: boolean) => void;
  onQuiz: (deck: Deck, review: boolean) => void;
};

const FLASH_ICON = "M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM8 10h8M8 14h5";
const QUIZ_ICON = "M5 7h2M5 12h2M5 17h2M10 7h9M10 12h9M10 17h9";

/**
 * "Học" or "Ôn" on a deck that can be studied both ways (cards with at least four different answers) asks how, as Quizlet does:
 * flashcards (turn the card, say how well you remembered) or multiple choice (four options made from the other cards).
 * A deck that can only be studied one way goes straight in, without this window.
 */
export function ModeDialog({ request, onClose, onFlashcard, onQuiz }: Props) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && (
        <DialogContent aria-describedby="lr-mode-note" className="w-[min(560px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="m-0 min-w-0 truncate text-xl font-extrabold">{MODE_COPY.title(request.review, request.deck.title)}</DialogTitle>
            <DialogCloseButton className="size-11" />
          </div>
          <p id="lr-mode-note" className="m-0 text-sm text-muted">
            {MODE_COPY.ask}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                { id: "flash", icon: FLASH_ICON, name: MODE_COPY.flashcard, text: MODE_COPY.flashcardText, go: () => onFlashcard(request.deck, request.review) },
                { id: "quiz", icon: QUIZ_ICON, name: MODE_COPY.quiz, text: MODE_COPY.quizText, go: () => onQuiz(request.deck, request.review) },
              ] as const
            ).map((m, i) => (
              <button
                key={m.id}
                type="button"
                autoFocus={i === 0}
                onClick={m.go}
                className="flex cursor-pointer flex-col items-start gap-2 rounded-[16px] border border-card-line bg-card p-4 text-left font-[inherit] text-ink hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <span aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-accent text-accent-ink">
                  <Icon d={m.icon} size={22} strokeWidth={1.9} />
                </span>
                <span className="text-base font-extrabold">{m.name}</span>
                <span className="text-[13px] leading-normal text-muted">{m.text}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
