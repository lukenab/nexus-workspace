import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/storage";
import type { MotionLevel, ThemeMode } from "@/types/nexus";

export type SettingsState = {
  themeMode: ThemeMode;
  /** Shared scene motion level 0–4. */
  level: MotionLevel;
  /** Work pages cap motion at "Nhẹ" (2). */
  calmAtWork: boolean;
  /** Let the scene move on a phone (off by default: it stutters and drains the battery). Desktops ignore it. */
  mobileMotion: boolean;
  /** Scene overlay opacity 0–0.7. */
  veil: number;
  /** Scene blur in px 0–12. */
  blur: number;
  remindAt: string;
  remindBefore: number;
  chime: boolean;
};

type SettingsActions = {
  set: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void;
};

export const DEFAULT_SETTINGS: SettingsState = {
  themeMode: "light",
  level: 3,
  calmAtWork: true,
  mobileMotion: false,
  veil: 0.1,
  blur: 0,
  remindAt: "07:00",
  remindBefore: 15,
  chime: true,
};

export const useSettings = create<SettingsState & SettingsActions>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Pick<SettingsState, typeof key>),
    }),
    {
      name: STORAGE_KEYS.settings,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s): SettingsState => ({
        themeMode: s.themeMode,
        level: s.level,
        calmAtWork: s.calmAtWork,
        mobileMotion: s.mobileMotion,
        veil: s.veil,
        blur: s.blur,
        remindAt: s.remindAt,
        remindBefore: s.remindBefore,
        chime: s.chime,
      }),
      merge: (persisted, current) => {
        // `sounds` (the four ambient sliders of the preview) was dropped: an old saved copy is ignored
        const { sounds: _sounds, ...p } = (persisted ?? {}) as Partial<SettingsState> & { sounds?: unknown };
        void _sounds;
        return { ...current, ...p };
      },
    },
  ),
);
