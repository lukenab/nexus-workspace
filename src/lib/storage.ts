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

/** sessionStorage: set on /login before going to Google, consumed once by the app shell (see lib/motion.ts). */
export const ARRIVE_KEY = "nx-arrive";
