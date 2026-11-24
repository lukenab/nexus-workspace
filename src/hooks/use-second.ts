"use client";

import { useSyncExternalStore } from "react";
import { subscribeSecond } from "@/lib/ticker";

const noop = () => () => {};
const getSecond = () => Math.floor(Date.now() / 1000) * 1000;
const getServer = () => 0;

/**
 * Re-renders every second while `active` (shared ticker), returning the current
 * second as epoch ms. Returns 0 during SSR/hydration.
 */
export function useSecond(active: boolean): number {
  return useSyncExternalStore(active ? subscribeSecond : noop, getSecond, getServer);
}
