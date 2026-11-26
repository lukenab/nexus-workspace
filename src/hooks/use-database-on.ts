"use client";

import { useSyncExternalStore } from "react";
import { databaseOn } from "@/lib/db-flag";

const never = () => () => undefined;

/** True when this deployment has a database. False on the server render, so the first paint matches and the real answer follows. */
export function useDatabaseOn(): boolean {
  return useSyncExternalStore(never, databaseOn, () => false);
}
