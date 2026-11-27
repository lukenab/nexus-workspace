"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchPlanOptions } from "@/lib/plan-options-api";
import { applyServerPlanOptions, setPlanOptionsResyncHandler, startPlanOptionsSync } from "@/lib/plan-options-sync-run";
import { fetchMe } from "@/lib/tasks-api";

/**
 * Keeps the statuses and priorities the person added in step with the server (lib/plan-options-sync-run.ts). They point to nothing
 * (a task points to them, not the other way round), so they start as soon as the person is known. Where the server cannot be reached
 * nothing happens and the app carries on with its local copy.
 */
export function usePlanOptionsSync() {
  const hydrated = usePersistedHydrated();
  const enabled = hydrated && databaseOn();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  const options = useQuery({ queryKey: ["plan-options"], queryFn: fetchPlanOptions, enabled: enabled && !!me.data, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (!enabled) return;
    startPlanOptionsSync();
    setPlanOptionsResyncHandler(() => void client.invalidateQueries({ queryKey: ["plan-options"] }));
    return () => setPlanOptionsResyncHandler(null);
  }, [enabled, client]);

  useEffect(() => {
    if (enabled && me.data && options.data) void applyServerPlanOptions({ userId: me.data.userId, options: options.data });
  }, [enabled, me.data, options.data]);
}
