import { MUSIC_MESSAGES, SPOTIFY_PLAYER_NAME } from "@/config/music";
import { DISCONNECTED_STATE, type MusicPlayer, type MusicPlaylist, type MusicState } from "@/lib/music/player";

const SDK_URL = "https://sdk.scdn.co/spotify-player.js";
const API = "https://api.spotify.com/v1";

let sdkPromise: Promise<void> | null = null;

/** Loads the Web Playback SDK once, only when a Spotify session exists. */
function loadSdk(): Promise<void> {
  if (window.Spotify) return Promise.resolve();
  sdkPromise ??= new Promise<void>((resolve, reject) => {
    window.onSpotifyWebPlaybackSDKReady = () => resolve();
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.onerror = () => {
      sdkPromise = null;
      script.remove();
      reject(new Error("sdk_load_failed"));
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

class NotConnected extends Error {}

/**
 * Real Spotify player: Web Playback SDK device "Nexus" + Web API for playlists and transfer.
 * Access tokens come from /api/spotify/token (refresh token stays in an httpOnly cookie).
 */
export class SpotifyPlayer implements MusicPlayer {
  readonly kind = "spotify" as const;
  private state: MusicState = DISCONNECTED_STATE;
  private listeners = new Set<(s: MusicState) => void>();
  private sdk: Spotify.Player | null = null;
  private deviceId: string | null = null;
  /** True once Spotify reports this device as the active one. */
  private active = false;
  private token: { value: string; exp: number } | null = null;
  private volume = 0.7;

  constructor(private notify: (message: string) => void) {}

  getState() {
    return this.state;
  }

  subscribe(listener: (s: MusicState) => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  /** Full-page redirect into the PKCE flow; we come back to /relax?spotify=… */
  async connect() {
    this.set({ status: "connecting", error: null });
    // A Route Handler, not a page: needs a full navigation so the browser follows the OAuth redirects.
    window.location.assign(new URL("/api/spotify/login", window.location.origin).href);
  }

  /** Resumes an existing session silently (called after hydration and after the OAuth callback). */
  async restore() {
    if (this.state.status !== "disconnected") return;
    try {
      await this.getToken();
    } catch {
      return; // Not connected (204) or offline: stay on the connect screen.
    }
    this.set({ status: "connecting", error: null });
    try {
      await loadSdk();
      this.createSdkPlayer();
    } catch {
      this.fail(MUSIC_MESSAGES.network);
    }
  }

  async disconnect() {
    this.sdk?.disconnect();
    this.sdk = null;
    this.deviceId = null;
    this.active = false;
    this.token = null;
    this.set(DISCONNECTED_STATE);
    await fetch("/api/spotify/logout", { method: "POST" }).catch(() => undefined);
  }

  async play() {
    if (!this.ready()) return;
    await this.sdk?.activateElement().catch(() => undefined);
    if (this.active) return void (await this.sdk?.resume());
    // Not the active device yet: start the chosen (or first) playlist here, else take over playback.
    const playlist = this.state.playlistId ?? this.state.playlists[0]?.id;
    if (playlist) return this.playPlaylist(playlist);
    await this.api("PUT", "/me/player", { device_ids: [this.deviceId], play: true });
  }

  async pause() {
    if (this.ready() && this.active) await this.sdk?.pause();
  }

  async next() {
    if (this.ready() && this.active) await this.sdk?.nextTrack();
  }

  async previous() {
    if (this.ready() && this.active) await this.sdk?.previousTrack();
  }

  async setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume / 100));
    await this.sdk?.setVolume(this.volume).catch(() => undefined);
  }

  async playPlaylist(id: string) {
    if (!this.ready()) return;
    const playlist = this.state.playlists.find((p) => p.id === id);
    if (!playlist?.uri) return;
    await this.sdk?.activateElement().catch(() => undefined);
    this.set({ playlistId: id });
    await this.api("PUT", `/me/player/play?device_id=${encodeURIComponent(this.deviceId!)}`, { context_uri: playlist.uri });
  }

  /* ---------- internals ---------- */

  private ready() {
    return this.state.status === "ready" && !!this.deviceId;
  }

  private createSdkPlayer() {
    const SDK = window.Spotify!;
    const player = new SDK.Player({
      name: SPOTIFY_PLAYER_NAME,
      volume: this.volume,
      getOAuthToken: (cb) => {
        this.getToken()
          .then(cb)
          .catch(() => this.fail(MUSIC_MESSAGES.expired));
      },
    });

    player.addListener("ready", ({ device_id }) => {
      this.deviceId = device_id;
      this.set({ status: "ready", error: null });
      void this.loadPlaylists();
    });
    player.addListener("not_ready", () => {
      this.deviceId = null;
      this.active = false;
      this.set({ status: "connecting", playing: false });
    });
    player.addListener("player_state_changed", (s) => this.onPlayback(s));
    player.addListener("account_error", () => this.fail(MUSIC_MESSAGES.needPremium));
    player.addListener("authentication_error", () => {
      this.token = null;
      this.fail(MUSIC_MESSAGES.expired);
    });
    player.addListener("initialization_error", () => this.fail(MUSIC_MESSAGES.unsupported));
    player.addListener("playback_error", () => this.notify(MUSIC_MESSAGES.playback));
    player.addListener("autoplay_failed", () => this.notify(MUSIC_MESSAGES.autoplay));

    this.sdk = player;
    void player.connect().then((ok) => {
      if (!ok) this.fail(MUSIC_MESSAGES.network);
    });
  }

  private onPlayback(s: Spotify.PlaybackState | null) {
    // null: playback moved to another device.
    if (!s || !s.track_window.current_track) {
      this.active = false;
      this.set({ playing: false });
      return;
    }
    this.active = true;
    const t = s.track_window.current_track;
    const image = [...t.album.images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0)).find((i) => (i.width ?? 300) >= 64);
    const playlist = this.state.playlists.find((p) => p.uri === s.context.uri);
    this.set({
      track: {
        title: t.name,
        artist: t.artists.map((a) => a.name).join(", "),
        durationMs: t.duration_ms,
        cover: image ? { kind: "image", url: image.url } : { kind: "gradient", from: "#1db954", to: "#191414" },
      },
      playing: !s.paused,
      positionMs: s.position,
      positionAt: Date.now(),
      playlistId: playlist?.id ?? (s.context.uri ? null : this.state.playlistId),
    });
  }

  private async loadPlaylists() {
    try {
      const res = await this.api("GET", "/me/playlists?limit=20");
      const data = (await res?.json()) as { items?: { id: string; name: string; uri: string }[] } | undefined;
      const playlists: MusicPlaylist[] = (data?.items ?? []).filter(Boolean).map((p) => ({ id: p.id, name: p.name, uri: p.uri }));
      this.set({ playlists });
    } catch {
      // Already reported by api().
    }
  }

  /** Web API call with one retry after a 401 (fresh token). */
  private async api(method: string, path: string, body?: unknown, retried = false): Promise<Response | undefined> {
    let res: Response;
    try {
      const token = await this.getToken();
      res = await fetch(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      if (e instanceof NotConnected) this.fail(MUSIC_MESSAGES.expired);
      else this.notify(MUSIC_MESSAGES.network);
      throw e;
    }
    if (res.status === 401 && !retried) {
      this.token = null;
      return this.api(method, path, body, true);
    }
    if (res.ok) return res;
    if (res.status === 403) this.notify(MUSIC_MESSAGES.needPremium);
    else if (res.status === 404) this.notify(MUSIC_MESSAGES.noDevice);
    else if (res.status === 429) this.notify(MUSIC_MESSAGES.rateLimited);
    else this.notify(MUSIC_MESSAGES.playback);
    return undefined;
  }

  private async getToken(): Promise<string> {
    if (this.token && this.token.exp - Date.now() > 60_000) return this.token.value;
    const res = await fetch("/api/spotify/token", { cache: "no-store" });
    if (res.status === 204 || res.status === 404) throw new NotConnected();
    if (!res.ok) throw new Error("token_failed");
    const { access_token, expires_in } = (await res.json()) as { access_token: string; expires_in: number };
    this.token = { value: access_token, exp: Date.now() + expires_in * 1000 };
    return access_token;
  }

  private fail(error: string) {
    this.set({ status: "error", error, playing: false });
  }

  private set(patch: Partial<MusicState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l(this.state));
  }
}
