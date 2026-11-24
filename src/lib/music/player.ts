/**
 * Music player abstraction used by the Relax "Âm nhạc" block and the Pomodoro bridge.
 * MockPlayer is the preview (no Spotify app configured); SpotifyPlayer uses the Web Playback SDK.
 */

export type MusicCover = { kind: "gradient"; from: string; to: string } | { kind: "image"; url: string };

export type MusicTrack = {
  title: string;
  artist: string;
  durationMs: number;
  cover: MusicCover;
};

export type MusicPlaylist = { id: string; name: string; uri?: string };

export type MusicStatus = "disconnected" | "connecting" | "ready" | "error";

export type MusicState = {
  status: MusicStatus;
  /** Shown to the user when status is "error" (e.g. Premium required). */
  error: string | null;
  track: MusicTrack | null;
  playing: boolean;
  /** Position at `positionAt` (epoch ms); the UI interpolates while playing. */
  positionMs: number;
  positionAt: number;
  playlists: MusicPlaylist[];
  playlistId: string | null;
};

export const DISCONNECTED_STATE: MusicState = {
  status: "disconnected",
  error: null,
  track: null,
  playing: false,
  positionMs: 0,
  positionAt: 0,
  playlists: [],
  playlistId: null,
};

export interface MusicPlayer {
  /** Human label for the source (e.g. "Spotify", "Bản xem trước"). */
  readonly kind: "mock" | "spotify";
  getState(): MusicState;
  subscribe(listener: (state: MusicState) => void): () => void;
  /** Start a session (Spotify: redirect to the login flow). */
  connect(): Promise<void>;
  /** Silently resume an existing session after page load (no-op for the preview). */
  restore(): Promise<void>;
  disconnect(): Promise<void>;
  play(): Promise<void>;
  pause(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  /** 0–100 */
  setVolume(volume: number): Promise<void>;
  playPlaylist(id: string): Promise<void>;
}

/** Current position, interpolated while playing. */
export function currentPositionMs(s: MusicState, now: number): number {
  if (!s.track) return 0;
  const pos = s.playing ? s.positionMs + (now - s.positionAt) : s.positionMs;
  return Math.max(0, Math.min(s.track.durationMs, pos));
}
