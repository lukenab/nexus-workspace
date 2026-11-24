/** localStorage keys used by the persisted Zustand stores (also read by the boot script). */
export const STORAGE_KEYS = {
  settings: "nexus-settings",
  ui: "nexus-ui",
  plan: "nexus-plan",
  notes: "nexus-notes",
  pomodoro: "nexus-pomodoro",
  music: "nexus-music",
  streak: "nexus-streak",
} as const;
