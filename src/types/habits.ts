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
  /** Kept for later (archiving); not used yet. */
  archivedAt?: string;
};
