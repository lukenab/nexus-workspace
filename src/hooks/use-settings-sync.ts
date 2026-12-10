"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { databaseOn } from "@/lib/db-flag";
import { fetchSettings } from "@/lib/settings-api";
import { applyServerSettings, setSettingsResyncHandler, startSettingsSync } from "@/lib/settings-sync-run";
import { fetchMe } from "@/lib/tasks-api";

/**
 * Keeps the settings of the account (the theme, the scene, the reminders…) in step with the server (lib/settings-sync-run.ts), so they follow the person to any device. They point to nothing, so they
 * start as soon as the person is known, and are asked for again when the window gets the focus (a change made on another device arrives). Where the server cannot be reached nothing happens and
 * the app carries on with the settings of this browser.
 */
export function useSettingsSync() {
  const hydrated = usePersistedHydrated();
  const enabled = hydrated && databaseOn();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  const settings = useQuery({ queryKey: ["settings"], queryFn: fetchSettings, enabled: enabled && !!me.data, refetchOnWindowFocus: true, retry: 1 });

  useEffect(() => {
    if (!enabled) return;
    startSettingsSync();
    setSettingsResyncHandler(() => void client.invalidateQueries({ queryKey: ["settings"] }));
    return () => setSettingsResyncHandler(null);
  }, [enabled, client]);

  useEffect(() => {
    if (enabled && me.data && settings.data) void applyServerSettings({ userId: me.data.userId, settings: settings.data });
  }, [enabled, me.data, settings.data]);
}
