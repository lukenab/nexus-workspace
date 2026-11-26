export type Habit = {
  id: string;
  name: string;
  /** One of HABIT_COLORS. */
  color: string;
  /** Days it applies on, 0 = T2 … 6 = CN. At least one. */
  days: number[];
  /** 0 = tick once a day; > 0 = a count per day (e.g. 8 glasses). */
  target: number;
  /** Only used when target > 0, e.g. "ly". */
  unit: string;
  /** 'YYYY-MM-DD' → recorded value (a tick is 1). */
  log: Record<string, number>;
  /** Put away (see lib/archive.ts): hidden from every page and from search until restored. ISO time. */
  archivedAt?: string | null;
  /** "Xóa vĩnh viễn": hidden at once, wiped for good after 24 hours so that "Hoàn tác" has time. ISO time. */
  deletedAt?: string | null;
};
