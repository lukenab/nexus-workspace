"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchShares, type Incoming } from "@/lib/shares-api";
import { fetchMe } from "@/lib/tasks-api";

/** Whether this person is the owner of the project (the one who may send): `/api/me`, shared with the sync under the same key. */
export function useIsOwner(): boolean {
  const hydrated = usePersistedHydrated();
  const enabled = hydrated && databaseOn();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  return enabled && me.data?.owner === true;
}

/** What was sent to this person and waits for an answer; asked again every minute and when the window gets the focus. Empty without a database. */
export function useIncomingShares(): Incoming[] {
  const hydrated = usePersistedHydrated();
  const enabled = hydrated && databaseOn();
  const query = useQuery({ queryKey: ["shares"], queryFn: () => fetchShares(), enabled, retry: false, staleTime: 30_000, refetchInterval: 60_000, refetchOnWindowFocus: true });
  return enabled ? (query.data?.incoming ?? []) : [];
}

/** Asks for the share lists again (after one was answered). */
export function useRefreshShares() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["shares"] });
}
