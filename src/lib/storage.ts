/**
 * The version of the saved settings (stores/settings-store.ts, also read by the boot script). 2: Sài Gòn became the default scene again, so the scene saved by an older copy (Hồ Gươm, which was the default
 * and was saved with the rest whether the person chose it or not) is put back to the default once: from this version on a saved scene is the one the person chose.
 */
export const SETTINGS_VERSION = 2;

/** localStorage keys used by the persisted Zustand stores (also read by the boot script). */
export const STORAGE_KEYS = {
  settings: "nexus-settings",
  ui: "nexus-ui",
  plan: "nexus-plan",
  notes: "nexus-notes",
  pomodoro: "nexus-pomodoro",
  music: "nexus-music",
  focusMusic: "nexus-focus-music",
  streak: "nexus-streak",
  habits: "nexus-habits",
  learn: "nexus-learn",
  subjects: "nexus-subjects",
  planOptions: "nexus-plan-options",
  focus: "nexus-focus",
  focusSessions: "nexus-focus-sessions",
  focusTask: "nexus-focus-task",
  notifications: "nexus-notifications",
  quizOptions: "nexus-quiz-options",
} as const;

/** Where a person stopped in a round of multiple choice on a deck: the key is this prefix and the deck's id (lib/quiz-progress.ts). */
export const QUIZ_RUN_PREFIX = "nexus-quiz-run:";

/** Where a person stopped in a round of flashcards on a deck: this prefix and the deck's id (lib/quiz-progress.ts). */
export const FLASH_RUN_PREFIX = "nexus-flash-run:";

/** sessionStorage: set on /login before going to Google, consumed once by the app shell (see lib/motion.ts). */
export const ARRIVE_KEY = "nx-arrive";
