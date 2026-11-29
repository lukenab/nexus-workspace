"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FLASH_COPY } from "@/config/learn";
import type { FlashRun } from "@/lib/flash-save";
import type { Deck } from "@/types/learn";

export type FlashResume = { id: number; deck: Deck; review: boolean; run: FlashRun } | null;

type Props = { request: FlashResume; onClose: () => void; onResume: (request: NonNullable<FlashResume>) => void; onRestart: (request: NonNullable<FlashResume>) => void };

/** Asked before a round of flashcards on a deck that has one left half way: go on from where it was, or start over. */
export function FlashResumeDialog({ request, onClose, onResume, onRestart }: Props) {
  const go = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && (
        <DialogContent aria-describedby={undefined} initialFocus={go} className="w-[min(480px,calc(100%-32px))] gap-5 p-[22px_22px_24px]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DialogTitle className="m-0 text-xl font-extrabold">{FLASH_COPY.resumeTitle}</DialogTitle>
              <div title={request.deck.title} className="truncate text-sm text-muted">
                {request.deck.title}
              </div>
            </div>
            <DialogCloseButton className="size-11" />
          </div>
          <section className="flex flex-col gap-3 rounded-[16px] border border-card-line bg-card p-4">
            <div className="text-[15px] font-bold">{FLASH_COPY.summary(Math.min(request.run.pos, request.run.queue.length), request.run.queue.length)}</div>
            <div className="flex flex-wrap items-center gap-2">
              <Button ref={go} variant="primary" onClick={() => onResume(request)}>
                {FLASH_COPY.go}
              </Button>
              <Button onClick={() => onRestart(request)}>{FLASH_COPY.restart}</Button>
            </div>
            <p className="m-0 text-xs leading-normal text-muted">{FLASH_COPY.restartNote}</p>
          </section>
        </DialogContent>
      )}
    </Dialog>
  );
}
