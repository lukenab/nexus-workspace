import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { recordFocusSession } from "@/lib/focus-record";
import { habitDayKey } from "@/lib/habits";
import { STORAGE_KEYS } from "@/lib/storage";

/** A focus session is never counted for longer than this (a timer left over from a closed tab must not add hours). */
const MAX_SESSION_SEC = 4 * 3600;

type State = {
  /** Persisted: whole minutes of focus per day (the day starts at 04:00 like the habits and the streak). */
  minutes: Record<string, number>;
  /** Persisted: seconds that did not make a whole minute yet. */
  carry: number;
  /** Persisted: when the running focus phase started (epoch ms); null while the timer is not in a focus phase. */
  openSince: number | null;
  /** Persisted: who the minutes above were last synced with (users.id), so another person on this browser never inherits them. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with these minutes; changes are sent to it (lib/focus-sync-run.ts). */
  remote: boolean;
};

type Actions = {
  /** The focus phase of the timer started or resumed. */
  start: (now: number) => void;
  /** The focus phase stopped (paused, reset, or ran out): its running time is added to the day it ended on. `boundMs` caps the end (a phase that ran out while the tab was closed ends at its own end, not when the tab came back). */
  stop: (now: number, boundMs?: number) => void;
  /** The server's minutes become this browser's, and from now on changes are sent to the server too. */
  replaceFromServer: (minutes: Record<string, number>, userId: string) => void;
};

export const useFocusLog = create<State & Actions>()(
  persist(
    (set, get) => ({
      minutes: {},
      carry: 0,
      openSince: null,
      syncedFor: null,
      remote: false,

      start: (now) => {
        if (get().openSince === null) set({ openSince: now });
      },
      stop: (now, boundMs) => {
        const { openSince, carry, minutes } = get();
        if (openSince === null) return;
        const end = boundMs === undefined ? now : Math.min(now, boundMs);
        const seconds = Math.min(MAX_SESSION_SEC, Math.max(0, (end - openSince) / 1000));
        const total = carry + seconds;
        const add = Math.floor(total / 60);
        // A session cut short by the cap belongs to the day its counted part ended on, not to the day the tab came back.
        const day = habitDayKey(new Date(openSince + seconds * 1000));
        recordFocusSession({ startedAtMs: openSince, seconds, day });
        set({ openSince: null, carry: total - add * 60, ...(add > 0 ? { minutes: { ...minutes, [day]: Math.min(1440, (minutes[day] ?? 0) + add) } } : {}) });
      },
      replaceFromServer: (minutes, userId) => set({ minutes, syncedFor: userId, remote: true }),
    }),
    {
      name: STORAGE_KEYS.focus,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ minutes: s.minutes, carry: s.carry, openSince: s.openSince, syncedFor: s.syncedFor }),
    },
  ),
);
