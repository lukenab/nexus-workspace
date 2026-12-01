"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SAMPLE_COPY } from "@/config/sample";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { clearSampleRemote, fetchSample } from "@/lib/sample-api";
import { useUi } from "@/stores/ui-store";

/** What the sync reads from the server and the sample data touches: asked again after it is deleted so every screen drops it. */
const AFFECTED = ["tasks", "notes", "habits", "decks"] as const;

/**
 * Whether this person still has sample data, and the way to delete it. `has` is null until it is known (and always null without a
 * database, where there are no samples to delete). After deleting, the lists the sample data was in are fetched again, and the sync
 * brings the deletion into this browser's copy the way it would a deletion made on another device.
 */
export function useSampleData() {
  const hydrated = usePersistedHydrated();
  const client = useQueryClient();
  const enabled = hydrated && databaseOn();
  const query = useQuery({ queryKey: ["sample"], queryFn: fetchSample, enabled, retry: false, staleTime: 5 * 60_000, refetchOnWindowFocus: true });
  const clear = useMutation({
    mutationFn: clearSampleRemote,
    onSuccess: () => {
      client.setQueryData(["sample"], false);
      for (const key of AFFECTED) void client.invalidateQueries({ queryKey: [key] });
      useUi.getState().notify(SAMPLE_COPY.done);
    },
    onError: () => useUi.getState().notify(SAMPLE_COPY.failed),
  });
  return { has: enabled ? (query.data ?? null) : null, clearing: clear.isPending, clear: () => clear.mutateAsync().then(() => true, () => false) };
}
