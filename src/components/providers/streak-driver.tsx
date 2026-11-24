"use client";

import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { useStreak } from "@/stores/streak-store";

/**
 * Keeps the streak up to date: runs the rollover when the app opens (after the saved streak is
 * restored) and again every minute, which is enough to notice that the 04:00 day boundary passed.
 */
export function StreakDriver() {
  const hydrated = usePersistedHydrated();
  const minute = useNowMinute();

  useEffect(() => {
    if (hydrated && minute) useStreak.getState().rollover();
  }, [hydrated, minute]);

  return null;
}
