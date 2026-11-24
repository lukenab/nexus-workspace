import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/storage";
import type { MusicTab, SettingsTab, TimerTab } from "@/types/nexus";

const TOAST_MS = 3200;
const SCENIC_HINT_MS = 3000;

type Toast = { id: number; message: string };

type UiState = {
  /** Persisted. */
  collapsed: boolean;
  settingsTab: SettingsTab;
  /** Scenic mode (Relax only). */
  scenic: boolean;
  /** Sidebar revealed by hovering the left edge during scenic mode. */
  edge: boolean;
  /** Bottom motion panel revealed during scenic mode. */
  bottom: boolean;
  hint: boolean;
  toast: Toast | null;
  /** Relax tabs (session only). */
  musicTab: MusicTab;
  timerTab: TimerTab;
};

type UiActions = {
  toggleCollapsed: () => void;
  setSettingsTab: (tab: SettingsTab) => void;
  enterScenic: () => void;
  exitScenic: () => void;
  setEdge: (on: boolean) => void;
  setBottom: (on: boolean) => void;
  notify: (message: string, durationMs?: number) => void;
  setMusicTab: (tab: MusicTab) => void;
  setTimerTab: (tab: TimerTab) => void;
};

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let hintTimer: ReturnType<typeof setTimeout> | undefined;

export const useUi = create<UiState & UiActions>()(
  persist(
    (set) => ({
      collapsed: false,
      settingsTab: "ui",
      scenic: false,
      edge: false,
      bottom: false,
      hint: false,
      toast: null,
      musicTab: "spotify",
      timerTab: "pomo",

      toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
      setSettingsTab: (settingsTab) => set({ settingsTab }),
      enterScenic: () => {
        set({ scenic: true, edge: false, bottom: false, hint: true });
        clearTimeout(hintTimer);
        hintTimer = setTimeout(() => set({ hint: false }), SCENIC_HINT_MS);
      },
      exitScenic: () => {
        clearTimeout(hintTimer);
        set({ scenic: false, edge: false, bottom: false, hint: false });
      },
      setEdge: (edge) => set({ edge }),
      setBottom: (bottom) => set({ bottom }),
      notify: (message, durationMs = TOAST_MS) => {
        set({ toast: { id: Date.now(), message } });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => set({ toast: null }), durationMs);
      },
      setMusicTab: (musicTab) => set({ musicTab }),
      setTimerTab: (timerTab) => set({ timerTab }),
    }),
    {
      name: STORAGE_KEYS.ui,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ collapsed: s.collapsed }),
    },
  ),
);
