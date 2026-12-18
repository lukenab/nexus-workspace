import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { mergeSessions } from "@/lib/focus-sessions";
import { dayKey } from "@/lib/streak";
import { STORAGE_KEYS } from "@/lib/storage";
import type { FocusSession } from "@/types/nexus";

type State = {
  /** Persisted: the stretches of focus of the last days, oldest first. */
  sessions: FocusSession[];
  /** Persisted: ids not yet sent to the server (sent once, and kept here until it says yes). */
  unsent: string[];
  /** Persisted: ids deleted here that the server still holds. */
  unsentDeletes: string[];
  /** Persisted: who the sessions above were last synced with (users.id), so another person on this browser never inherits them. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with these sessions; changes are sent to it (lib/focus-sessions-sync-run.ts). */
  remote: boolean;
};

type Actions = {
  add: (session: FocusSession) => void;
  /** Deletes one (a stopwatch left running by mistake). */
  remove: (id: string) => void;
  /** The server's sessions join this browser's (the ones not sent yet stay); from now on changes are sent to the server too. */
  replaceFromServer: (server: FocusSession[], userId: string) => void;
  markSent: (ids: string[]) => void;
  markDeleted: (ids: string[]) => void;
};

export const useFocusSessions = create<State & Actions>()(
  persist(
    (set, get) => ({
      sessions: [],
      unsent: [],
      unsentDeletes: [],
      syncedFor: null,
      remote: false,

      add: (session) => set((s) => ({ sessions: mergeSessions(s.sessions, [session], dayKey(new Date())), unsent: [...s.unsent, session.id] })),
      remove: (id) =>
        set((s) => {
          const wasUnsent = s.unsent.includes(id);
          return { sessions: s.sessions.filter((x) => x.id !== id), unsent: s.unsent.filter((x) => x !== id), unsentDeletes: wasUnsent ? s.unsentDeletes : [...s.unsentDeletes, id] };
        }),
      replaceFromServer: (server, userId) => {
        const s = get();
        const sameUser = s.syncedFor === userId || s.syncedFor === null;
        // somebody else's stretches never join this person's: they are dropped, the server's are taken
        const mine = sameUser ? s.sessions : [];
        const unsent = sameUser ? s.unsent : [];
        const deletes = sameUser ? s.unsentDeletes : [];
        const gone = new Set(deletes);
        // what the server holds, plus what this browser has not sent yet (a stretch it holds that is neither is one deleted somewhere else)
        const waiting = mine.filter((x) => unsent.includes(x.id));
        set({ sessions: mergeSessions(waiting, server, dayKey(new Date()), undefined, gone), unsent: waiting.map((x) => x.id), unsentDeletes: deletes, syncedFor: userId, remote: true });
      },
      markSent: (ids) => set((s) => ({ unsent: s.unsent.filter((id) => !ids.includes(id)) })),
      markDeleted: (ids) => set((s) => ({ unsentDeletes: s.unsentDeletes.filter((id) => !ids.includes(id)) })),
    }),
    {
      name: STORAGE_KEYS.focusSessions,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ sessions: s.sessions, unsent: s.unsent, unsentDeletes: s.unsentDeletes, syncedFor: s.syncedFor }),
    },
  ),
);
