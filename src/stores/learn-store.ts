import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { seedDecks, seedDocs, seedLog } from "@/data/sample-learn";
import type { Lifecycle } from "@/lib/archive";
import { STREAK_LEARN_KEY } from "@/config/streak";
import { databaseOn } from "@/lib/db-flag";
import { addReview, gradedToday, gradeItem, isNew, learnDay, removeReview, resetItems, restartPass, resultOf, spreadOverdue } from "@/lib/learn";
import { STORAGE_KEYS } from "@/lib/storage";
import { useStreak } from "@/stores/streak-store";
import type { Deck, Grade, LearnDoc, LearnItem, ReviewLog } from "@/types/learn";

type LearnState = {
  decks: Deck[];
  docs: LearnDoc[];
  log: ReviewLog;
  /** Sample material is made once, on the client, and never with a server (a new person starts with nothing). */
  seeded: boolean;
  /** Persisted: who the material above was last synced with (users.id), so another person on this browser never inherits it. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with it; changes are sent to it (lib/learn-sync-run.ts). */
  remote: boolean;
};

/** What one answer changed, to take it back ("Hoàn tác"): the item as it was, and what was added to the numbers of the day (`counted` false for a repeat of the same day). */
export type GradeUndo = { deckId: string; item: LearnItem; day: number; subjectId: string | null; counted: boolean; right: boolean; fresh: boolean };

type LearnActions = {
  seedIfNeeded: () => void;
  /** The server's decks, documents and review numbers become this browser's, and from now on changes are sent to the server too. */
  replaceFromServer: (data: { decks: Deck[]; docs: LearnDoc[]; log: ReviewLog }, userId: string) => void;
  /** Grades one item on `today`: new interval and due day, the log (only for the first answer of the item that day), and "last studied" of its deck. `right` = remembered. */
  grade: (deckId: string, itemId: string, grade: Grade, right: boolean, today: number) => GradeUndo | null;
  /** "Đặt lại tiến độ": every item of the deck is a new item again. The numbers of Tiến độ stay. */
  resetDeck: (deckId: string, today: number) => void;
  /** Takes one answer back: the item's place in the schedule and its result, and what it added to the numbers. The streak stays. */
  ungrade: (undo: GradeUndo) => void;
  /** "Bắt đầu lại": a new pass through the deck, so the bar of its row starts from nothing again. The schedule of its items is kept. */
  restartResults: (deckId: string) => void;
  /** Moves the long-overdue items of a deck to new due days spread over the next days (`spreadOverdue`); returns how many moved. Only their due days change. */
  spreadOverdue: (deckId: string, today: number) => number;
  /** "Tạm dừng ôn": the deck's items stop counting as due, until the day given ('YYYY-MM-DD') or, with null, until it is resumed. The progress is kept. */
  pauseDeck: (deckId: string, until: string | null) => void;
  /** "Tiếp tục ôn": the deck counts as due again. */
  resumeDeck: (deckId: string) => void;
  addDeck: (deck: Deck) => void;
  /** The editor saved a deck: its name, its subject and its items (each keeps its place in the schedule; the sync sends what changed). */
  saveDeck: (id: string, patch: { title: string; subjectId: string | null; items: LearnItem[] }) => void;
  addDoc: (doc: LearnDoc) => void;
  /** Takes a document out of the list (with a server it was already removed there). */
  removeDoc: (id: string) => void;
  /** Sets or clears archivedAt / deletedAt of one item (lib/archive.ts, stores/archive-actions.ts); nothing else about it changes. */
  setLifecycle: (id: string, patch: Pick<Lifecycle, "archivedAt" | "deletedAt">) => void;
  /** Wipes for good the items deleted before `cutoffMs`; returns their ids. */
  purgeDeleted: (cutoffMs: number) => string[];
};

/** Sample decks on the very first run (the preview); NEXT_PUBLIC_LEARN_SEED=off starts empty. */
const SEED = process.env.NEXT_PUBLIC_LEARN_SEED !== "off";

function samples(): Pick<LearnState, "decks" | "docs" | "log"> {
  const now = Date.now();
  const today = learnDay(new Date(now));
  return { decks: seedDecks(today, now), docs: seedDocs(now), log: seedLog(today) };
}

/**
 * Học tập: the decks, the documents and the history of reviewed items; the spaced repetition rules are pure functions in lib/learn.ts.
 * Saved in this browser; with a server the browser's copy is sent on and the server's is the truth (lib/learn-sync-run.ts).
 */
export const useLearn = create<LearnState & LearnActions>()(
  persist(
    (set, get) => ({
      decks: [],
      docs: [],
      log: {},
      seeded: false,
      syncedFor: null,
      remote: false,

      seedIfNeeded: () => {
        if (get().seeded) return;
        set({ seeded: true, ...(SEED && !databaseOn() ? samples() : {}) });
      },
      replaceFromServer: ({ decks, docs, log }, userId) => set({ decks, docs, log, syncedFor: userId, remote: true, seeded: true }),

      grade: (deckId, itemId, grade, right, today) => {
        const deck = get().decks.find((d) => d.id === deckId);
        const item = deck?.items.find((i) => i.id === itemId);
        if (!deck || !item) return null;
        // only the first answer of an item in a day is counted: a second round would otherwise inflate Tiến độ and use up the limits of the day
        const undo: GradeUndo = { deckId, item, day: today, subjectId: deck.subjectId, counted: !gradedToday(item, today), right, fresh: isNew(item) };
        set((s) => ({
          decks: s.decks.map((d) => (d.id === deckId ? { ...d, lastAt: Date.now(), items: d.items.map((i) => (i.id === itemId ? gradeItem(i, grade, today) : i)) } : d)),
          log: undo.counted ? addReview(s.log, today, deck.subjectId, right, undo.fresh) : s.log,
        }));
        // Studying counts for the streak like finishing a task or a habit: the first answer of the day (a flashcard or a quiz question: both go through here) lifts it.
        useStreak.getState().recordTaskDone(STREAK_LEARN_KEY);
        return undo;
      },
      ungrade: ({ deckId, item, day, subjectId, counted, right, fresh }) => {
        // `res` is written out (never left missing): a missing one is not sent, so the server would keep the wrong result
        const back = { ease: item.ease, ivl: item.ivl, dueDay: item.dueDay, res: resultOf(item) };
        set((s) => ({
          decks: s.decks.map((d) => (d.id === deckId ? { ...d, items: d.items.map((i) => (i.id === item.id ? { ...i, ...back } : i)) } : d)),
          log: counted ? removeReview(s.log, day, subjectId, right, fresh) : s.log,
        }));
      },
      resetDeck: (deckId, today) => set((s) => ({ decks: s.decks.map((d) => (d.id === deckId ? { ...d, items: resetItems(d.items, today) } : d)) })),

      restartResults: (deckId) => set((s) => ({ decks: s.decks.map((d) => (d.id === deckId ? { ...d, items: restartPass(d.items) } : d)) })),
      spreadOverdue: (deckId, today) => {
        const deck = get().decks.find((d) => d.id === deckId);
        const moves = deck ? spreadOverdue(deck, today) : new Map<string, number>();
        if (moves.size === 0) return 0;
        set((s) => ({ decks: s.decks.map((d) => (d.id === deckId ? { ...d, items: d.items.map((i) => (moves.has(i.id) ? { ...i, dueDay: moves.get(i.id)! } : i)) } : d)) }));
        return moves.size;
      },
      pauseDeck: (deckId, until) => set((s) => ({ decks: s.decks.map((d) => (d.id === deckId ? { ...d, paused: true, pausedUntil: until } : d)) })),
      resumeDeck: (deckId) =>
        set((s) => ({
          decks: s.decks.map((d) => {
            if (d.id !== deckId) return d;
            const { paused: _p, pausedUntil: _u, ...rest } = d;
            void _p;
            void _u;
            return rest;
          }),
        })),
      addDeck: (deck) => set((s) => ({ decks: [deck, ...s.decks] })),
      saveDeck: (id, patch) => set((s) => ({ decks: s.decks.map((d) => (d.id === id ? { ...d, ...patch } : d)) })),
      addDoc: (doc) => set((s) => ({ docs: [doc, ...s.docs] })),
      removeDoc: (id) => set((s) => ({ docs: s.docs.filter((d) => d.id !== id) })),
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
      version: 2,
      // What was saved before samples were made on the client is somebody's own material: never replace it with samples.
      migrate: (persisted) => ({ ...(persisted as object), seeded: true }) as LearnState & LearnActions,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ decks: s.decks, docs: s.docs, log: s.log, seeded: s.seeded, syncedFor: s.syncedFor }),
      onRehydrateStorage: () => (state) => state?.seedIfNeeded(),
    },
  ),
);
