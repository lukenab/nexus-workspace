import { MockPlayer } from "@/lib/music/mock-player";
import type { MusicPlayer } from "@/lib/music/player";

let player: MusicPlayer | null = null;

/** The app-wide music player (client only). Stage B swaps in SpotifyPlayer when configured. */
export function getMusicPlayer(): MusicPlayer {
  player ??= new MockPlayer();
  return player;
}
