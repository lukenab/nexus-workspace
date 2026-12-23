"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { RESET_COPY } from "@/config/learn";
import type { Deck } from "@/types/learn";

type Props = {
  /** The deck whose progress is about to be wiped; null = closed. */
  deck: Deck | null;
  onCancel: () => void;
  onConfirm: (deck: Deck) => void;
};

/** "Đặt lại tiến độ cả bộ?": the confirmation, a dialog of the app. The focus starts on "Hủy" so a stray Enter wipes nothing. */
export function ResetDeckDialog({ deck, onCancel, onConfirm }: Props) {
  return (
    <Dialog open={deck !== null} onOpenChange={(open) => !open && onCancel()}>
      {deck && (
        <DialogContent aria-describedby="lr-reset-body" className="w-[min(440px,calc(100%-32px))] gap-3 p-[22px_22px_20px]">
          <DialogTitle className="m-0 text-xl font-extrabold">{RESET_COPY.title}</DialogTitle>
          <p className="m-0 min-w-0 text-[15px] font-bold break-words">{deck.title}</p>
          <p id="lr-reset-body" className="m-0 text-[14px] leading-normal text-muted">
            {RESET_COPY.body(deck.items.length, deck.kind)}
          </p>
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button autoFocus onClick={onCancel}>
              {RESET_COPY.cancel}
            </Button>
            <Button variant="danger" onClick={() => onConfirm(deck)}>
              {RESET_COPY.confirm}
            </Button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
