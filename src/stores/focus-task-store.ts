import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/storage";
import type { FocusTarget } from "@/types/nexus";

type State = {
  /** The task the timer and the stopwatch are working on; null = nothing in particular. */
  task: FocusTarget | null;
  /** The stopwatch is the one counting (not the Pomodoro): what the stretch is recorded as. */
  manual: boolean;
};

type Actions = {
  /** Only sets it. Choosing a task while time is counting goes through `chooseFocusTask` (lib/focus-target.ts), which closes the stretch before. */
  setTask: (task: FocusTarget | null) => void;
  setManual: (manual: boolean) => void;
};

export const useFocusTask = create<State & Actions>()(
  persist(
    (set) => ({
      task: null,
      manual: false,
      setTask: (task) => set({ task }),
      setManual: (manual) => set({ manual }),
    }),
    {
      name: STORAGE_KEYS.focusTask,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ task: s.task, manual: s.manual }),
    },
  ),
);
