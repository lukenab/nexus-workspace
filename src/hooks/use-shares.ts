"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchShares, type Incoming } from "@/lib/shares-api";

/** Whether this person can send a deck or a note to somebody: everybody can, as long as there is a server to keep it (without a database there is nobody to send to). */
export function useCanShare(): boolean {
  const hydrated = usePersistedHydrated();
  return hydrated && databaseOn();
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
