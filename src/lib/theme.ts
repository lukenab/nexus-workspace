import type { ResolvedTheme, ThemeMode } from "@/types/nexus";

/** "Tự động": dark from 18:00 until 06:00. */
export const NIGHT_FROM_HOUR = 18;
export const NIGHT_UNTIL_HOUR = 6;

export const isNightHour = (hour: number) => hour >= NIGHT_FROM_HOUR || hour < NIGHT_UNTIL_HOUR;

export const resolveTheme = (mode: ThemeMode, now: Date): ResolvedTheme =>
  mode === "dark" || (mode === "auto" && isNightHour(now.getHours())) ? "dark" : "light";
