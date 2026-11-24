import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/storage";
import type { SettingsTab } from "@/types/nexus";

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
};

type UiActions = {
  toggleCollapsed: () => void;
  setSettingsTab: (tab: SettingsTab) => void;
  enterScenic: () => void;
  exitScenic: () => void;
  setEdge: (on: boolean) => void;
  setBottom: (on: boolean) => void;
  notify: (message: string) => void;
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
      notify: (message) => {
        set({ toast: { id: Date.now(), message } });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => set({ toast: null }), TOAST_MS);
      },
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
