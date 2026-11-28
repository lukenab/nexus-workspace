import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/storage";
import type { MotionLevel, SoundId, SoundState, ThemeMode } from "@/types/nexus";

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
  sounds: Record<SoundId, SoundState>;
};

type SettingsActions = {
  set: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void;
  setSound: (id: SoundId, patch: Partial<SoundState>) => void;
};

export const DEFAULT_SETTINGS: SettingsState = {
  themeMode: "light",
  level: 4,
  calmAtWork: true,
  mobileMotion: false,
  veil: 0.1,
  blur: 0,
  remindAt: "07:00",
  remindBefore: 15,
  chime: true,
  sounds: {
    rain: { on: false, vol: 60 },
    river: { on: false, vol: 50 },
    street: { on: false, vol: 40 },
    lofi: { on: false, vol: 50 },
  },
};

export const useSettings = create<SettingsState & SettingsActions>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Pick<SettingsState, typeof key>),
      setSound: (id, patch) => set((s) => ({ sounds: { ...s.sounds, [id]: { ...s.sounds[id], ...patch } } })),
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
        sounds: s.sounds,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SettingsState>;
        return { ...current, ...p, sounds: { ...current.sounds, ...p.sounds } };
      },
    },
  ),
);
