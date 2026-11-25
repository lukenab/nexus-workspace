import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { FOCUS_CONTROLS_MS } from "@/config/pomodoro";
import { STORAGE_KEYS } from "@/lib/storage";
import type { MusicTab, PlanColumnId, SettingsTab } from "@/types/nexus";

const TOAST_MS = 3200;
const SCENIC_HINT_MS = 3000;

/** An optional button inside the toast (e.g. "Hoàn tác"); it runs once and closes the toast. */
export type ToastAction = { label: string; run: () => void };
type Toast = { id: number; message: string; action?: ToastAction };

type UiState = {
  /** Persisted. */
  collapsed: boolean;
  /** Persisted: widths (px) the user dragged the plan table columns to; missing = default. */
  planCols: Partial<Record<PlanColumnId, number>>;
  settingsTab: SettingsTab;
  /** Scenic mode (Relax only). */
  scenic: boolean;
  /** Sidebar revealed by hovering the left edge during scenic mode. */
  edge: boolean;
  /** Bottom motion panel revealed during scenic mode. */
  bottom: boolean;
  hint: boolean;
  /** Big clock (Relax only, SPEC 6 "focus view"). Session only. */
  focusView: boolean;
  /** Set when the user leaves the big clock: no auto-entry until the next Bắt đầu/Tiếp tục. */
  focusSnooze: boolean;
  /** Epoch ms of the last Bắt đầu/Tiếp tục press (0 = none this session). */
  focusStartAt: number;
  /** Big-clock controls are visible (hide FOCUS_CONTROLS_MS after the last pointer activity). */
  focusCtrl: boolean;
  toast: Toast | null;
  /** Relax tabs (session only). */
  musicTab: MusicTab;
};

type UiActions = {
  toggleCollapsed: () => void;
  setPlanCol: (id: PlanColumnId, px: number) => void;
  resetPlanCol: (id: PlanColumnId) => void;
  setSettingsTab: (tab: SettingsTab) => void;
  enterScenic: () => void;
  exitScenic: () => void;
  setEdge: (on: boolean) => void;
  setBottom: (on: boolean) => void;
  /** Open the big clock; `controls` shows the controls right away. */
  enterFocus: (controls?: boolean) => void;
  /** User leaves the big clock: no auto-entry until the next start. */
  exitFocus: () => void;
  /** Page change or reset: close the big clock without snoozing. */
  leaveFocus: () => void;
  /** Pomodoro was started/resumed: restart the 10 s countdown and lift the snooze. */
  markFocusStart: () => void;
  /** Reveal the controls and (re)arm their auto-hide. */
  showFocusCtrl: () => void;
  notify: (message: string, durationMs?: number, action?: ToastAction) => void;
  dismissToast: () => void;
  setMusicTab: (tab: MusicTab) => void;
};

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let hintTimer: ReturnType<typeof setTimeout> | undefined;
let ctrlTimer: ReturnType<typeof setTimeout> | undefined;

export const useUi = create<UiState & UiActions>()(
  persist(
    (set, get) => ({
      collapsed: false,
      planCols: {},
      settingsTab: "ui",
      scenic: false,
      edge: false,
      bottom: false,
      hint: false,
      focusView: false,
      focusSnooze: false,
      focusStartAt: 0,
      focusCtrl: false,
      toast: null,
      musicTab: "spotify",

      toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
      setPlanCol: (id, px) => set((s) => ({ planCols: { ...s.planCols, [id]: px } })),
      resetPlanCol: (id) =>
        set((s) => {
          const rest = { ...s.planCols };
          delete rest[id];
          return { planCols: rest };
        }),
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
      enterFocus: (controls = false) => {
        clearTimeout(hintTimer);
        set({ focusView: true, focusSnooze: false, scenic: false, edge: false, bottom: false, hint: false });
        if (controls) get().showFocusCtrl();
        else set({ focusCtrl: false });
      },
      exitFocus: () => {
        clearTimeout(ctrlTimer);
        set({ focusView: false, focusSnooze: true, focusCtrl: false });
      },
      leaveFocus: () => {
        clearTimeout(ctrlTimer);
        set({ focusView: false, focusSnooze: false, focusCtrl: false });
      },
      markFocusStart: () => set({ focusStartAt: Date.now(), focusSnooze: false }),
      showFocusCtrl: () => {
        set({ focusCtrl: true });
        clearTimeout(ctrlTimer);
        ctrlTimer = setTimeout(() => set({ focusCtrl: false }), FOCUS_CONTROLS_MS);
      },
      setEdge: (edge) => set({ edge }),
      setBottom: (bottom) => set({ bottom }),
      notify: (message, durationMs = TOAST_MS, action) => {
        set({ toast: { id: Date.now(), message, action } });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => set({ toast: null }), durationMs);
      },
      dismissToast: () => {
        clearTimeout(toastTimer);
        set({ toast: null });
      },
      setMusicTab: (musicTab) => set({ musicTab }),
    }),
    {
      name: STORAGE_KEYS.ui,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ collapsed: s.collapsed, planCols: s.planCols }),
    },
  ),
);
