import { MockPlayer } from "@/lib/music/mock-player";
import type { MusicPlayer } from "@/lib/music/player";
import { SpotifyPlayer } from "@/lib/music/spotify-player";
import { useUi } from "@/stores/ui-store";

let player: MusicPlayer | null = null;

/**
 * True when the server has a Spotify app configured. The root layout renders
 * <html data-spotify="on"> from the env; it carries no secret, only the flag.
 */
export function spotifyEnabled(): boolean {
  return typeof document !== "undefined" && document.documentElement.dataset.spotify === "on";
}

/** The app-wide music player (client only): Spotify when configured, otherwise the preview. */
export function getMusicPlayer(): MusicPlayer {
  player ??= spotifyEnabled() ? new SpotifyPlayer((m) => useUi.getState().notify(m)) : new MockPlayer();
  return player;
}
