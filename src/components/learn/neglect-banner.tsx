"use client";

import { useState } from "react";
import { PauseDialog } from "@/components/learn/pause-dialog";
import { Button } from "@/components/ui/button";
import { LEARN_COPY } from "@/config/learn";
import { neglected } from "@/lib/learn";
import { useLearn } from "@/stores/learn-store";
import { useUi } from "@/stores/ui-store";
import type { Deck } from "@/types/learn";

const KEY = "nexus-learn-neglect";

/** The decks the person put off today ("Để sau"), by day number: asked again tomorrow. */
function readDismissed(today: number): Set<string> {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { day?: number; ids?: string[] } | null;
    return new Set(raw && raw.day === today && Array.isArray(raw.ids) ? raw.ids : []);
  } catch {
    return new Set();
  }
}
function writeDismissed(today: number, ids: Set<string>) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ day: today, ids: [...ids] }));
  } catch {
    /* storage full or blocked: it is asked again at the next visit */
  }
}

/**
 * Over the number of Ôn tập: a deck that holds a lot of long-overdue items (`neglected`, lib/learn.ts) is offered a spread of them over the next days or a pause,
 * so a deck left alone after an exam does not keep the round full. "Để sau" hides it until tomorrow. Nothing changes until a button is pressed.
 */
export function NeglectBanner({ decks, today }: { decks: Deck[]; today: number }) {
  const spread = useLearn((s) => s.spreadOverdue);
  const pauseDeck = useLearn((s) => s.pauseDeck);
  const [dismissed, setDismissed] = useState(() => readDismissed(today));
  const [pausing, setPausing] = useState<Deck | null>(null);
  const offers = neglected(decks, today).filter((o) => !dismissed.has(o.deck.id));
  if (offers.length === 0 && !pausing) return null;

  const dismiss = (id: string) => {
    const next = new Set(dismissed).add(id);
    setDismissed(next);
    writeDismissed(today, next);
  };

  return (
    <section aria-label={LEARN_COPY.neglect.label} className="flex flex-col gap-2">
      {offers.map(({ deck, late }) => (
        <div key={deck.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[16px] border border-card-line bg-card px-4 py-3">
          <p className="m-0 min-w-0 flex-[1_1_240px] text-sm font-semibold text-ink">{LEARN_COPY.neglect.text(deck.title, late)}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              title={LEARN_COPY.neglect.spreadTip}
              onClick={() => {
                const n = spread(deck.id, today);
                if (n > 0) useUi.getState().notify(LEARN_COPY.neglect.spreadDone(n));
              }}
            >
              {LEARN_COPY.neglect.spread}
            </Button>
            <Button onClick={() => setPausing(deck)}>{LEARN_COPY.neglect.pause}</Button>
            <button type="button" className="lr-ghost" onClick={() => dismiss(deck.id)}>
              {LEARN_COPY.neglect.dismiss}
            </button>
          </div>
        </div>
      ))}
      {pausing && (
        <PauseDialog
          deck={pausing}
          today={today}
          onClose={() => setPausing(null)}
          onPause={(d, until) => {
            pauseDeck(d.id, until);
            setPausing(null);
          }}
        />
      )}
    </section>
  );
}
