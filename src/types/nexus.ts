export type PageId =
  | "today"
  | "plan"
  | "note"
  | "habit"
  | "learn"
  | "gym"
  | "relax"
  | "archive"
  | "settings";

export type NavItem = {
  id: PageId;
  href: `/${PageId}`;
  label: string;
  icon: string;
  /** Starts a second group in the sidebar ("Lưu trữ"). */
  groupStart?: boolean;
};

export type TaskGroup = "over" | "today" | "soon";
export type TagName = "Thiết kế" | "Dự án" | "Gym" | "Tiếng Anh" | "Thói quen" | "Học tập";
export type Task = {
  id: string;
  g: TaskGroup;
  when: string;
  title: string;
  tag: TagName;
  done: boolean;
  star: boolean;
};

export type Habit = { name: string; now: number; max: number };

export type SoundId = "rain" | "river" | "street" | "lofi";
export type SoundState = { on: boolean; vol: number };

export type SettingsTab = "ui" | "remind" | "account";
/** auto = dark from 18:00 to 06:00 */
export type ThemeMode = "light" | "dark" | "auto";
export type ResolvedTheme = "light" | "dark";
export type MotionLevel = 0 | 1 | 2 | 3 | 4;

/* ===== Kế hoạch ===== */
/** A course name: one of the defaults (SWD392…) or one the user added ("+ Môn mới…"). */
export type CourseCode = string;
/** '' = Cá nhân */
export type Course = CourseCode | "";
export type PlanStatus = "todo" | "doing" | "done";
export type PlanPriority = "high" | "mid" | "low";
export type PlanFilter = "all" | "open" | "late";
export type SubTask = { t: string; done: boolean };
/** date 'YYYY-MM-DD' ('' = no date), time 'HH:MM' ('' = no time). links = ids of notes (single source of truth for task ↔ note links). */
export type PlanTask = {
  id: string;
  title: string;
  course: Course;
  status: PlanStatus;
  prio: PlanPriority;
  date: string;
  time: string;
  note: string;
  /** Starred ("quan trọng"): shown with a filled star in Hôm nay. */
  star: boolean;
  subs: SubTask[];
  links: string[];
};
/** One free-text field: put the author in it too ("… — Dwayne Johnson"). */
export type Quote = { text: string };

/* ===== Ghi chú ===== */
export type NoteBlock = { k: "h" | "p" | "quote" | "code"; text: string } | { k: "check"; items: SubTask[] };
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
};
export type NoteTemplateId = "blank" | "lesson" | "meet";

/* ===== Relax: Pomodoro ===== */
export type PomodoroPhase = "focus" | "short";
/** Minutes per phase: focus and (short) break. */
export type PomodoroConfig = { focus: number; short: number };
export type PomodoroPreset = "50" | "25" | "custom";
export type MusicTab = "spotify" | "ambient";
