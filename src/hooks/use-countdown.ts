"use client";

import { useEffect, useState } from "react";

const secondsUntil = (endAt: number) => Math.max(0, Math.ceil((endAt - Date.now()) / 1000));

/**
 * Seconds left until `endAt` (ticks every second). Calls `onDone` once it reaches zero.
 * `initial` is shown until the first tick (e.g. the chosen duration).
 */
export function useCountdown(endAt: number | null, initial: number, onDone: () => void): number {
  // Clock reads happen only in effects (never during render/prerender).
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (endAt === null) return;
    const tick = () => {
      const left = secondsUntil(endAt);
      setRemaining(left);
      if (left === 0) onDone();
    };
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      setRemaining(0);
    };
  }, [endAt, onDone]);

  return endAt === null ? 0 : remaining || initial;
}
