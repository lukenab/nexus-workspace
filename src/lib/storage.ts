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
  notifications: "nexus-notifications",
  quizOptions: "nexus-quiz-options",
} as const;

/** Where a person stopped in a round of multiple choice on a deck: the key is this prefix and the deck's id (lib/quiz-progress.ts). */
export const QUIZ_RUN_PREFIX = "nexus-quiz-run:";

/** Where a person stopped in a round of flashcards on a deck: this prefix and the deck's id (lib/quiz-progress.ts). */
export const FLASH_RUN_PREFIX = "nexus-flash-run:";

/** sessionStorage: set on /login before going to Google, consumed once by the app shell (see lib/motion.ts). */
export const ARRIVE_KEY = "nx-arrive";
