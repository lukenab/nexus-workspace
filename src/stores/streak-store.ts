import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STREAK_MESSAGES, STREAK_TOAST_MS } from "@/config/streak";
import { STORAGE_KEYS } from "@/lib/storage";
import {
  INITIAL_STREAK,
  recordTaskDone,
  restoreStreak,
  rolloverStreak,
  unrecordTask,
  type StreakEvent,
  type StreakResult,
  type StreakState,
} from "@/lib/streak";
import { useUi } from "@/stores/ui-store";

type StreakStore = StreakState & {
  /** Persisted: who the streak above was last synced with (users.id), so another person on this browser never inherits it. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with this streak; changes are sent to it (lib/streak-sync-run.ts). */
  remote: boolean;
  /** The "Chuỗi đã đứt" dialog. Not persisted: it opens again each time the web app is opened while pending. */
  breakDialogOpen: boolean;
};

type StreakActions = {
  /** The server's streak becomes this browser's, and from now on changes are sent to the server too. */
  replaceFromServer: (state: StreakState, userId: string) => void;
  /** A task became "Xong" (tick box or status menu). */
  recordTaskDone: (taskId: string) => void;
  /** A task is no longer "Xong". Never takes back a day that was already counted. */
  unrecordTask: (taskId: string) => void;
  /** Runs on app open and whenever the day changes (see StreakDriver). */
  rollover: () => void;
  /** Restores the missed days of the pending break. */
  restore: () => void;
  /** From the popover's "Khôi phục" button. */
  openBreakDialog: () => void;
  closeBreakDialog: () => void;
};

/** The dialog is offered once per page load (and when a break is found while the app is open). */
let dialogOffered = false;

/** The fields that are saved. */
const pick = (s: StreakState): StreakState => ({
  count: s.count,
  best: s.best,
  lastCountedDay: s.lastCountedDay,
  day: s.day,
  todayTaskIds: s.todayTaskIds,
  history: s.history,
  restoreMonth: s.restoreMonth,
  restoreUsed: s.restoreUsed,
  pending: s.pending,
});

export const useStreak = create<StreakStore & StreakActions>()(
  persist(
    (set, get) => {
      /** Applies a result: new state, toasts, and the dialog. */
      const apply = ({ state, events }: StreakResult) => {
        const has = (t: StreakEvent["type"]) => events.some((e) => e.type === t);
        let breakDialogOpen = get().breakDialogOpen;
        if (!state.pending) breakDialogOpen = false;
        else if (has("pending") || !dialogOffered) {
          breakDialogOpen = true;
          dialogOffered = true;
        }
        set({ ...state, breakDialogOpen });

        const notify = (message: string) => useUi.getState().notify(message, STREAK_TOAST_MS);
        for (const e of events) {
          if (e.type === "broken") notify(STREAK_MESSAGES.broken);
          // A restore that also counts today announces the restore only.
          else if (e.type === "restored") notify(STREAK_MESSAGES.restored(e.prev));
          else if (e.type === "counted" && !has("restored")) {
            notify(e.milestone ? STREAK_MESSAGES.milestone(e.count) : STREAK_MESSAGES.counted(e.count));
          }
        }
      };

      return {
        ...INITIAL_STREAK,
        syncedFor: null,
        remote: false,
        breakDialogOpen: false,

        replaceFromServer: (state, userId) => set({ ...pick(state), syncedFor: userId, remote: true }),

        recordTaskDone: (taskId) => apply(recordTaskDone(pick(get()), taskId, new Date())),
        unrecordTask: (taskId) => set(unrecordTask(pick(get()), taskId)),
        rollover: () => apply(rolloverStreak(pick(get()), new Date())),
        restore: () => apply(restoreStreak(pick(get()), new Date())),
        openBreakDialog: () => set({ breakDialogOpen: true }),
        closeBreakDialog: () => set({ breakDialogOpen: false }),
      };
    },
    {
      name: STORAGE_KEYS.streak,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      migrate: (persisted) => persisted as StreakState,
      partialize: (s) => ({ ...pick(s), syncedFor: s.syncedFor }),
    },
  ),
);
