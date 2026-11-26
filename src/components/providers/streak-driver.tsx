"use client";

import { useEffect, useState } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { databaseOn } from "@/lib/db-flag";
import { useStreak } from "@/stores/streak-store";

/**
 * Keeps the streak up to date: runs the rollover when the app opens (after the saved streak is
 * restored) and again every minute, which is enough to notice that the 04:00 day boundary passed. With a server it waits until
 * the server's streak has been taken over (at most 10 seconds), so a browser that was closed for days never counts from an old copy.
 */
export function StreakDriver() {
  const hydrated = usePersistedHydrated();
  const minute = useNowMinute();
  const remote = useStreak((s) => s.remote);
  // the server may be down: after a while the local copy carries on by itself
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), 10_000);
    return () => clearTimeout(timer);
  }, []);
  const ready = hydrated && (remote || waited || !databaseOn());

  useEffect(() => {
    if (ready && minute) useStreak.getState().rollover();
  }, [ready, minute]);

  return null;
}
