import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { accountOf, type AccountSettings } from "@/lib/settings-sync";
import { SETTINGS_VERSION, STORAGE_KEYS } from "@/lib/storage";
import { DEFAULT_SCENE, sceneOf } from "@/config/scenes";
import type { MotionLevel, SceneName, ThemeMode } from "@/types/nexus";

export type SettingsState = {
  themeMode: ThemeMode;
  /** The scene behind the app: Sài Gòn, Sài Gòn (bản mới) or Hồ Gươm (config/scenes.ts). Also kept in a cookie so the server puts the right one in the page. */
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

/** Where the settings stand with the server (lib/settings-sync-run.ts). */
type SettingsSync = {
  /** Persisted: who the settings of the account (lib/settings-sync.ts) were last synced with (users.id), so another person on this browser never inherits them. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with these settings; changes are sent to it. */
  remote: boolean;
};

type SettingsActions = {
  set: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void;
  /** The server's settings become this browser's (the ones it does not have are the defaults, never what another person left here), and from now on changes are sent to it too. The settings of the device are not touched. */
  replaceFromServer: (account: Partial<AccountSettings>, userId: string) => void;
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

/** The settings of the account as they are for a person who never changed one. */
export const DEFAULT_ACCOUNT: AccountSettings = accountOf(DEFAULT_SETTINGS);

/** The settings of the account a person has once the server's are taken: the server's, and the defaults for what it does not have. */
export const accountFromServer = (server: Partial<AccountSettings>): AccountSettings => accountOf({ ...DEFAULT_ACCOUNT, ...server, scene: sceneOf(server.scene) });

/** What of the settings is saved in the browser: all of it (`SettingsState`), and who the account part was last synced with. */
export const pickSettings = (s: SettingsState & Pick<SettingsSync, "syncedFor">): SettingsState & Pick<SettingsSync, "syncedFor"> => ({
  syncedFor: s.syncedFor,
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
 * and a `scene` that is missing (a copy saved before there were scenes to choose) or is not a scene is the default (Sài Gòn). `syncedFor` is a user id or nothing.
 */
export function mergeSettings(persisted: unknown): Partial<SettingsState> & { syncedFor: string | null } {
  const { sounds: _sounds, syncedFor, ...p } = (persisted ?? {}) as Partial<SettingsState> & { sounds?: unknown; syncedFor?: unknown };
  void _sounds;
  return { ...p, scene: sceneOf(p.scene), syncedFor: typeof syncedFor === "string" ? syncedFor : null };
}

/**
 * A copy saved before version 2 carries the scene that was the default then (Hồ Gươm), whether the person chose it or not: it goes back to the default, once. From version 2 a saved scene is a chosen one.
 */
export function migrateSettings(persisted: unknown, version: number): unknown {
  return version < 2 && persisted && typeof persisted === "object" ? { ...persisted, scene: DEFAULT_SCENE } : persisted;
}

export const useSettings = create<SettingsState & SettingsSync & SettingsActions>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      syncedFor: null,
      remote: false,
      set: (key, value) => set({ [key]: value } as Pick<SettingsState, typeof key>),
      replaceFromServer: (account, userId) => set({ ...accountFromServer(account), syncedFor: userId, remote: true }),
    }),
    {
      name: STORAGE_KEYS.settings,
      version: SETTINGS_VERSION,
      migrate: (persisted, version) => migrateSettings(persisted, version) as SettingsState & SettingsSync & SettingsActions,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => pickSettings(s),
      merge: (persisted, current) => ({ ...current, ...mergeSettings(persisted) }),
    },
  ),
);
