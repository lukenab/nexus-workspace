"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchImageUrls } from "@/lib/learn-api";

const PER_CALL = 100;
/** A signed address lasts five minutes: ask again a little before. */
const REFRESH_MS = 4 * 60_000;

/**
 * Addresses to show the pictures of questions, by picture id: one call for all of the ids given (so a study session or a deck editor asks once, not once per
 * question) and again every four minutes while it is open. Ids without an address (not ready, or not the person's) are missing from the result. Empty without a database.
 */
export function useItemImageUrls(ids: string[]): Record<string, string> {
  const hydrated = usePersistedHydrated();
  const list = [...new Set(ids)].sort();
  const enabled = hydrated && databaseOn() && list.length > 0;
  const query = useQuery({
    queryKey: ["item-images", list.join(",")],
    queryFn: async () => {
      const out: Record<string, string> = {};
      for (let i = 0; i < list.length; i += PER_CALL) Object.assign(out, await fetchImageUrls(list.slice(i, i + PER_CALL)));
      return out;
    },
    enabled,
    retry: 1,
    staleTime: REFRESH_MS,
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
  });
  return enabled ? (query.data ?? {}) : {};
}
