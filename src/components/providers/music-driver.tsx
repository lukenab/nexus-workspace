"use client";

import { useEffect } from "react";
import { MUSIC_MESSAGES } from "@/config/music";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useMusic } from "@/stores/music-store";
import { useUi } from "@/stores/ui-store";

const RESULT_MESSAGES: Record<string, string> = {
  connected: MUSIC_MESSAGES.connected,
  denied: MUSIC_MESSAGES.denied,
  error: MUSIC_MESSAGES.connectFailed,
  unconfigured: MUSIC_MESSAGES.unconfigured,
  forbidden: MUSIC_MESSAGES.forbidden,
};

/**
 * After hydration: reads the OAuth result (?spotify=…, set by /api/spotify/callback),
 * strips it from the URL, then resumes the Spotify session if one exists.
 */
export function MusicDriver() {
  const hydrated = usePersistedHydrated();

  useEffect(() => {
    if (!hydrated) return;
    const url = new URL(window.location.href);
    const result = url.searchParams.get("spotify");
    if (result) {
      url.searchParams.delete("spotify");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      useUi.getState().setMusicTab("spotify");
      const message = RESULT_MESSAGES[result];
      if (message) useUi.getState().notify(message);
    }
    void useMusic.getState().restore();
  }, [hydrated]);

  return null;
}
