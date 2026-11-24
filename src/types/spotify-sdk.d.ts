/** Minimal typings for the Spotify Web Playback SDK (https://sdk.scdn.co/spotify-player.js). */

declare namespace Spotify {
  interface Image {
    url: string;
    height?: number | null;
    width?: number | null;
  }

  interface Track {
    uri: string;
    id: string | null;
    name: string;
    duration_ms: number;
    artists: { name: string; uri: string }[];
    album: { name: string; uri: string; images: Image[] };
  }

  interface PlaybackState {
    context: { uri: string | null; metadata: unknown };
    paused: boolean;
    position: number;
    duration: number;
    timestamp: number;
    track_window: { current_track: Track | null; previous_tracks: Track[]; next_tracks: Track[] };
  }

  interface WebPlaybackInstance {
    device_id: string;
  }

  interface Error {
    message: string;
  }

  type ErrorType = "initialization_error" | "authentication_error" | "account_error" | "playback_error";

  interface PlayerInit {
    name: string;
    getOAuthToken: (cb: (token: string) => void) => void;
    volume?: number;
  }

  class Player {
    constructor(options: PlayerInit);
    connect(): Promise<boolean>;
    disconnect(): void;
    addListener(event: "ready" | "not_ready", cb: (instance: WebPlaybackInstance) => void): boolean;
    addListener(event: "player_state_changed", cb: (state: PlaybackState | null) => void): boolean;
    addListener(event: ErrorType, cb: (error: Error) => void): boolean;
    addListener(event: "autoplay_failed", cb: () => void): boolean;
    getCurrentState(): Promise<PlaybackState | null>;
    setVolume(volume: number): Promise<void>;
    pause(): Promise<void>;
    resume(): Promise<void>;
    togglePlay(): Promise<void>;
    nextTrack(): Promise<void>;
    previousTrack(): Promise<void>;
    seek(positionMs: number): Promise<void>;
    activateElement(): Promise<void>;
  }
}

interface Window {
  Spotify?: typeof Spotify;
  onSpotifyWebPlaybackSDKReady?: () => void;
}
