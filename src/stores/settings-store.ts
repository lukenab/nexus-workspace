import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/storage";
import { DEFAULT_SCENE, sceneOf } from "@/config/scenes";
import type { MotionLevel, SceneName, ThemeMode } from "@/types/nexus";

export type SettingsState = {
  themeMode: ThemeMode;
  /** The scene behind the app: Sài Gòn or Hồ Gươm (config/scenes.ts). Also kept in a cookie so the server puts the right one in the page. */
  scene: SceneName;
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
  /** The hour of the morning summary, and of a reminder for a task with only a date: 'HH:MM'. */
  remindAt: string;
  /** Minutes before the time of a task that does not say otherwise (0 = at the time). */
  remindBefore: number;
  chime: boolean;
  /** Remind about tasks at their time (the bell, a toast and a sound; see lib/reminders.ts). */
  remindOn: boolean;
  /** Also a notice of the system (the browser's), when the person has allowed it; asked for only when this is switched on. */
  desktopNotify: boolean;
  /** No sound, toast or notice of the system between these hours (the bell still shows everything). */
  quietOn: boolean;
  quietFrom: string;
  quietTo: string;
  /** One notice in the morning, at `remindAt`, with how many tasks are due today. */
  digestOn: boolean;
  /** Học tập: the most new items, and the most items to review, one day takes in (0 = no limit). See `planDay` in lib/learn.ts. */
  learnNew: number;
  learnReview: number;
};

type SettingsActions = {
  set: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void;
};

export const DEFAULT_SETTINGS: SettingsState = {
  themeMode: "light",
  scene: DEFAULT_SCENE,
  level: 3,
  calmAtWork: true,
  mobileMotion: false,
  veil: 0.1,
  blur: 0,
  remindAt: "07:00",
  remindBefore: 15,
  chime: true,
  remindOn: true,
  desktopNotify: false,
  quietOn: true,
  quietFrom: "22:00",
  quietTo: "07:00",
  digestOn: true,
  learnNew: 20,
  learnReview: 100,
};

/** What of the settings is saved in the browser: all of it (`SettingsState`, no actions). */
export const pickSettings = (s: SettingsState): SettingsState => ({
  themeMode: s.themeMode,
  scene: s.scene,
  level: s.level,
  calmAtWork: s.calmAtWork,
  mobileMotion: s.mobileMotion,
  veil: s.veil,
  blur: s.blur,
  remindAt: s.remindAt,
  remindBefore: s.remindBefore,
  chime: s.chime,
  remindOn: s.remindOn,
  desktopNotify: s.desktopNotify,
  quietOn: s.quietOn,
  quietFrom: s.quietFrom,
  quietTo: s.quietTo,
  digestOn: s.digestOn,
  learnNew: s.learnNew,
  learnReview: s.learnReview,
});

/**
 * What a saved copy of the settings contributes when the app starts (the rest keeps its default): `sounds` (the four ambient sliders of the preview, dropped) is ignored,
 * and a `scene` that is missing (a copy saved before there were two scenes) or is not a scene is Sài Gòn.
 */
export function mergeSettings(persisted: unknown): Partial<SettingsState> {
  const { sounds: _sounds, ...p } = (persisted ?? {}) as Partial<SettingsState> & { sounds?: unknown };
  void _sounds;
  return { ...p, scene: sceneOf(p.scene) };
}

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
      partialize: (s): SettingsState => pickSettings(s),
      merge: (persisted, current) => ({ ...current, ...mergeSettings(persisted) }),
    },
  ),
);
