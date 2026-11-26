import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { seedDecks, seedDocs, seedLog } from "@/data/sample-learn";
import type { Lifecycle } from "@/lib/archive";
import { addReview, gradeItem, learnDay } from "@/lib/learn";
import { STORAGE_KEYS } from "@/lib/storage";
import type { Deck, Grade, LearnDoc, ReviewLog } from "@/types/learn";

type LearnState = {
  decks: Deck[];
  docs: LearnDoc[];
  log: ReviewLog;
};

type LearnActions = {
  /** Grades one item on `today`: new interval and due day, the log, and "last studied" of its deck. `right` = remembered. */
  grade: (deckId: string, itemId: string, grade: Grade, right: boolean, today: number) => void;
  addDeck: (deck: Deck) => void;
  addDoc: (doc: LearnDoc) => void;
  /** Sets or clears archivedAt / deletedAt of one item (lib/archive.ts, stores/archive-actions.ts); nothing else about it changes. */
  setLifecycle: (id: string, patch: Pick<Lifecycle, "archivedAt" | "deletedAt">) => void;
  /** Wipes for good the items deleted before `cutoffMs`; returns their ids. */
  purgeDeleted: (cutoffMs: number) => string[];
};

/** Sample decks on the very first run (the preview); NEXT_PUBLIC_LEARN_SEED=off starts empty. */
const SEED = process.env.NEXT_PUBLIC_LEARN_SEED !== "off";

function initial(): LearnState {
  if (!SEED) return { decks: [], docs: [], log: {} };
  const now = Date.now();
  const today = learnDay(new Date(now));
  return { decks: seedDecks(today, now), docs: seedDocs(now), log: seedLog(today) };
}

/**
 * Học tập, saved in this browser only (a preview: nothing goes to a server yet). The decks, the documents and the
 * history of reviewed items; the spaced repetition rules are pure functions in lib/learn.ts.
 */
export const useLearn = create<LearnState & LearnActions>()(
  persist(
    (set, get) => ({
      ...initial(),

      grade: (deckId, itemId, grade, right, today) =>
        set((s) => {
          const deck = s.decks.find((d) => d.id === deckId);
          if (!deck?.items.some((i) => i.id === itemId)) return s;
          return {
            decks: s.decks.map((d) =>
              d.id === deckId ? { ...d, lastAt: Date.now(), items: d.items.map((i) => (i.id === itemId ? gradeItem(i, grade, today) : i)) } : d,
            ),
            log: addReview(s.log, today, deck.subjectId, right),
          };
        }),

      addDeck: (deck) => set((s) => ({ decks: [deck, ...s.decks] })),
      addDoc: (doc) => set((s) => ({ docs: [doc, ...s.docs] })),
      // A deck put away keeps its items and their schedule (so restoring loses no progress); it just stops counting as due.
      setLifecycle: (id, p) => set((s) => ({ decks: s.decks.map((d) => (d.id === id ? { ...d, ...p } : d)) })),
      purgeDeleted: (cutoffMs) => {
        const gone = get().decks.filter((d) => d.deletedAt && Date.parse(d.deletedAt) < cutoffMs).map((d) => d.id);
        if (gone.length) set((s) => ({ decks: s.decks.filter((d) => !gone.includes(d.id)) }));
        return gone;
      },
    }),
    {
      name: STORAGE_KEYS.learn,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ decks: s.decks, docs: s.docs, log: s.log }),
    },
  ),
);
