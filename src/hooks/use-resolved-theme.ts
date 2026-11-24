"use client";

import { useNowMinute } from "@/hooks/use-now";
import { resolveTheme } from "@/lib/theme";
import { useSettings } from "@/stores/settings-store";
import type { ResolvedTheme } from "@/types/nexus";

/** Light/dark actually in effect; re-evaluated every minute for "Tự động". */
export function useResolvedTheme(): ResolvedTheme {
  const mode = useSettings((s) => s.themeMode);
  const now = useNowMinute();
  if (mode !== "auto") return mode;
  return now ? resolveTheme(mode, now) : "light";
}
