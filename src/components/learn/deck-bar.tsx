"use client";

import { useRef, useState } from "react";
import { LEARN_COPY } from "@/config/learn";
import { resultCounts } from "@/lib/learn";
import type { Deck } from "@/types/learn";

/** How much of the bar a part needs for its whole words ("7 nhớ"), and for the number alone ("7"); a part narrower than that says nothing inside (the title has the words). */
const WORDS_FROM = 0.32;
const NUMBER_FROM = 0.1;

/**
 * The bar of a deck row: what was answered fills it, so a deck that was gone through once is a full bar, in two parts, nhớ/đúng (the accent colour) and quên/sai (solid red: the last answer was
 * "Quên"); what was not answered yet is the track. At rest it is a thin bar with no words. The words (`LEARN_COPY.bar`, "nhớ" and "quên" for flashcards, "đúng" and "sai" for a quiz) are inside
 * the parts and show when the pointer is over it, when it has the keyboard focus, and after a tap on a screen with no pointer (tap again, or move on, to close it): then the bar grows thicker. A part
 * too narrow for its words shows only its number, or nothing; the `title` (which also says how the counts are made) and the label for a screen reader always have all three counts.
 * It is a button so a finger and the keyboard can reach it; it does nothing else.
 */
export function DeckBar({ deck }: { deck: Deck }) {
  const [open, setOpen] = useState(false);
  const pointer = useRef("");
  const total = deck.items.length;
  const { right, wrong, fresh } = resultCounts(deck);
  const share = (n: number) => (total ? n / total : 0);
  const part = (n: number) => `${share(n) * 100}%`;
  /** The words of a part if it is wide enough, else its number, else nothing. */
  const inside = (n: number, words: string) => (share(n) >= WORDS_FROM ? words : share(n) >= NUMBER_FROM ? String(n) : "");
  const text = LEARN_COPY.bar.text(right, wrong, fresh, total, deck.kind);
  return (
    <button
      type="button"
      className="lr-prog"
      data-open={open || undefined}
      aria-label={`${LEARN_COPY.bar.label(deck.title)}: ${text}`}
      title={total === 0 ? LEARN_COPY.bar.empty : LEARN_COPY.bar.tip(right, wrong, fresh, total, deck.kind)}
      onPointerDown={(e) => {
        pointer.current = e.pointerType;
      }}
      onClick={() => {
        // a mouse has hover; a finger, a pen and the keyboard open and close it
        if (pointer.current !== "mouse") setOpen((o) => !o);
        pointer.current = "";
      }}
      onBlur={() => setOpen(false)}
    >
      <span className="lr-bar lr-bar--stack" aria-hidden="true">
        {right > 0 && (
          <span data-result="right" style={{ width: part(right) }}>
            {inside(right, LEARN_COPY.bar.right(right, deck.kind))}
          </span>
        )}
        {wrong > 0 && (
          <span data-result="wrong" style={{ width: part(wrong) }}>
            {inside(wrong, LEARN_COPY.bar.wrong(wrong, deck.kind))}
          </span>
        )}
        <span data-result="fresh">{total === 0 ? LEARN_COPY.bar.empty : fresh > 0 ? (share(fresh) >= 0.5 ? LEARN_COPY.bar.fresh(fresh) : share(fresh) >= NUMBER_FROM ? String(fresh) : "") : ""}</span>
      </span>
    </button>
  );
}
