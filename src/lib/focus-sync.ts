/** Whole minutes of focus per day ('YYYY-MM-DD' of the habit day → minutes). */
export type Minutes = Record<string, number>;

export const minutesFromRows = (rows: { day: string; minutes: number }[]): Minutes => Object.fromEntries(rows.map((r) => [r.day, r.minutes]));

/** The days the browser holds differently from `known` (what the server was last known to have). A day the browser dropped is not a change. */
export function diffMinutes(known: Minutes, current: Minutes): { day: string; minutes: number }[] {
  return Object.entries(current)
    .filter(([day, m]) => (known[day] ?? 0) !== m)
    .map(([day, minutes]) => ({ day, minutes }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * The browser meets the server again after a while. The minutes are counters, so two browsers that each focused for a while add up:
 * for each day the result is the server's number plus what this browser added since `base`. Without a base the server wins, and a day
 * only this browser has is kept.
 */
export function mergeMinutes(base: Minutes, local: Minutes, server: Minutes): Minutes {
  const hasBase = Object.keys(base).length > 0;
  const out: Minutes = { ...server };
  for (const [day, mine] of Object.entries(local)) {
    if (!hasBase) {
      if (!(day in out)) out[day] = mine;
      continue;
    }
    const delta = mine - (base[day] ?? 0);
    if (delta !== 0) out[day] = Math.min(1440, Math.max(0, (server[day] ?? 0) + delta));
  }
  for (const day of Object.keys(out)) if (out[day] <= 0) delete out[day];
  return out;
}
