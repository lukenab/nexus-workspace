export type PageId =
  | "today"
  | "plan"
  | "note"
  | "habit"
  | "learn"
  | "review"
  | "relax"
  | "archive"
  | "settings"
  | "admin";

export type NavItem = {
  id: PageId;
  href: `/${PageId}`;
  label: string;
  icon: string;
  /** Starts a second group in the sidebar ("Lưu trữ"). */
  groupStart?: boolean;
  /** Shown only to the owner of the project (Quản trị). */
  ownerOnly?: boolean;
};

export type TaskGroup = "over" | "today" | "soon";


export type SettingsTab = "ui" | "remind" | "learn" | "notify" | "account";
/** auto = dark from 18:00 to 06:00 */
export type ThemeMode = "light" | "dark" | "auto";
export type ResolvedTheme = "light" | "dark";
export type MotionLevel = 0 | 1 | 2 | 3 | 4;

/** The scene behind the app (Cài đặt → Giao diện → Cảnh nền); each has a day and a night version. See config/scenes.ts. */
export type SceneName = "saigon" | "saigon-tidy" | "hoguom";

/* ===== Kế hoạch ===== */
export type PlanStatus = "todo" | "doing" | "done";
export type PlanPriority = "high" | "mid" | "low";
export type PlanFilter = "all" | "open" | "late";
/** Resizable columns of the plan table (the leading chevron + tick column is fixed). */
export type PlanColumnId = "title" | "course" | "status" | "prio" | "when" | "note";
export type SubTask = { t: string; done: boolean };
/** date 'YYYY-MM-DD' ('' = no date), time 'HH:MM' ('' = no time). links = ids of notes (single source of truth for task ↔ note links). */
export type PlanTask = {
  id: string;
  title: string;
  /** Id of the subject (see types/subjects.ts); null = Cá nhân. */
  subjectId: string | null;
  /** What the task counts as. With `statusKey` this is the group of the status the person made. */
  status: PlanStatus;
  prio: PlanPriority;
  /** The status or priority the person made (see types/plan-options.ts) when the task uses one; null/absent = the built-in. */
  statusKey?: string | null;
  prioKey?: string | null;
  date: string;
  time: string;
  /** When to remind about the task, in minutes before its time: absent or null = the person's default (Cài đặt → Nhắc việc), -1 = never for this task, 0 = at the time, 1440 = a day before. */
  remind?: number | null;
  /** How long the person expects the task to take, in minutes; absent or null = not said. */
  estimate?: number | null;
  note: string;
  /** Starred ("quan trọng"): shown with a filled star in Hôm nay. */
  star: boolean;
  subs: SubTask[];
  links: string[];
  /** When the task became Xong (ISO time); null/absent while it is not, and for tasks finished before this was recorded. */
  doneAt?: string | null;
  /** Put away (see lib/archive.ts): hidden from every page and from search until restored. ISO time. */
  archivedAt?: string | null;
  /** "Xóa vĩnh viễn": hidden at once, wiped for good after 24 hours so that "Hoàn tác" has time. ISO time. */
  deletedAt?: string | null;
};
/** One free-text field: put the author in it too ("… — Dwayne Johnson"). */
export type Quote = { text: string };

/* ===== Ghi chú ===== */
/** How a block of text is shown: the whole block at once (bold, italic, underline, a color from the palette, left/center/right/justify, a frame). */
export type BlockFormat = { b?: boolean; i?: boolean; u?: boolean; c?: string; a?: "left" | "center" | "right" | "justify"; /** The frame the block stands in: a tinted background with a bar at its left (blocks next to each other in the same frame are one frame). */ f?: FrameColor };
/** The colors of a frame around text. */
export type FrameColor = "gray" | "blue" | "green" | "yellow" | "red" | "purple";
/** Part of a text formatted on its own: characters `s` up to (not including) `e`, bold / italic / underline / a color from the palette. Marks never overlap (lib/note-marks.ts). */
export type TextMark = { s: number; e: number; b?: true; i?: true; u?: true; c?: string; /** highlight: the color behind the text */ h?: string; /** font size in pixels */ z?: number };
/** How the items of a list are marked: a round, hollow or square bullet; `1.`, `1)`, `a.`, `A.`, `i.` or `I.`. */
export type ListStyle = "disc" | "circle" | "square" | "decimal" | "paren" | "lower" | "upper" | "lroman" | "uroman";
export type NoteBlock =
  | ({ k: "h" | "p" | "quote"; text: string; marks?: TextMark[] } & BlockFormat)
  /** `lang` is the small label of the frame ("json", "text"…), what the person typed there. */
  | { k: "code"; text: string; lang?: string }
  /**
   * A checklist, or (with `list`) a list of plain items with a bullet or a number each, which has no boxes to tick (`done` stays false); `start` is the number the first item has
   * (1 when left out). Older versions of the app show it as a checklist.
   */
  | { k: "check"; items: SubTask[]; list?: ListStyle; start?: number }
  /** `widths` are the widths of the columns in pixels once one was dragged; without them the columns share the width of the note. */
  | { k: "table"; rows: string[][]; widths?: number[]; /** formatting of the text of each cell: `marks[row][col]`, as for a paragraph */ marks?: TextMark[][][] };
export type NoteCategory = { id: string; name: string; color: string };
export type Note = {
  id: string;
  cat: string;
  title: string;
  edited: string;
  pinned: boolean;
  /** Text of the "Viết tiếp…" box. */
  draft: string;
  blocks: NoteBlock[];
  /** Where the note came from: "gmail" for an email saved from the mailbox (shown as a small label). */
  src?: "gmail";
  /** Put away (see lib/archive.ts): hidden from every page and from search until restored. ISO time. */
  archivedAt?: string | null;
  /** "Xóa vĩnh viễn": hidden at once, wiped for good after 24 hours so that "Hoàn tác" has time. ISO time. */
  deletedAt?: string | null;
};
export type NoteTemplateId = "blank" | "lesson" | "meet";

/* ===== Relax: Pomodoro ===== */
/** One stretch of focus (Pomodoro or the stopwatch of a task), as the browser and the server hold it. `title` and `subjectId` are the task's as they were. */
export type FocusSession = {
  id: string;
  taskId: string | null;
  title: string;
  subjectId: string | null;
  kind: "pomodoro" | "manual";
  /** ISO time it began. */
  startedAt: string;
  seconds: number;
  /** The habit day it belongs to (it starts at 04:00). */
  day: string;
};
/** What the timer and the stopwatch are working on: the task the person chose (its title is kept as it was). */
export type FocusTarget = { id: string; title: string; subjectId: string | null };
export type PomodoroPhase = "focus" | "short";
/** Minutes per phase: focus and (short) break. */
export type PomodoroConfig = { focus: number; short: number };
export type PomodoroPreset = "50" | "25" | "custom";
export type MusicTab = "spotify" | "focus";
