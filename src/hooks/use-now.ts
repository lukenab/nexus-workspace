"use client";

import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

const subscribeMinute = (onChange: () => void) => {
  let timer: ReturnType<typeof setTimeout>;
  const schedule = () => {
    timer = setTimeout(() => {
      onChange();
      schedule();
    }, MINUTE - (Date.now() % MINUTE) + 50);
  };
  schedule();
  const onVisible = () => document.visibilityState === "visible" && onChange();
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
};

const getMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;
const getServerMinute = () => null;

/**
 * Current time rounded to the minute, ticking on each minute boundary.
 * Returns null during SSR and hydration (the server cannot know the visitor's clock).
 */
export function useNowMinute(): Date | null {
  const ms = useSyncExternalStore(subscribeMinute, getMinute, getServerMinute);
  return ms === null ? null : new Date(ms);
}
