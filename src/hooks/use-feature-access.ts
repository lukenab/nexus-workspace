"use client";

import { useQuery } from "@tanstack/react-query";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchMe } from "@/lib/tasks-api";

/**
 * Has the owner allowed this person to use Gmail? `undefined` until it is known (nothing should be asked of the server meanwhile).
 * Without a server there are no accounts to tell apart, so it is open (the preview); if the answer cannot be had it is open too,
 * because the server refuses whoever is not allowed anyway.
 */
export function useFeatureAccess(): { gmail: boolean | undefined } {
  const hydrated = usePersistedHydrated();
  const on = hydrated && databaseOn();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled: on, staleTime: 5 * 60_000, retry: 1 });
  if (!hydrated) return { gmail: undefined };
  if (!on) return { gmail: true };
  if (me.data) return { gmail: me.data.access?.gmail !== false };
  return { gmail: me.isError ? true : undefined };
}
