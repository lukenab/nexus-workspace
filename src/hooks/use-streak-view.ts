"use client";

import { useMemo } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { isLitToday, weekCells } from "@/lib/streak";
import { useStreak } from "@/stores/streak-store";

/**
 * What the top bar and popover show. `ready` is false until the saved streak is restored and the
 * visitor's clock is known (no flash of a wrong number, no server/client mismatch).
 */
export function useStreakView() {
  const hydrated = usePersistedHydrated();
  const now = useNowMinute();
  const state = useStreak();
  const ready = hydrated && now !== null;
  const lit = ready && isLitToday(state, now);
  const cells = useMemo(() => (ready ? weekCells(state, now) : []), [ready, state, now]);
  return { ready, count: state.count, lit, broken: state.pending !== null, cells };
}
