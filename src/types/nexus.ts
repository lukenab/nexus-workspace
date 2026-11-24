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
