import { MUSIC_MESSAGES, SPOTIFY_PLAYER_NAME } from "@/config/music";
import {
  DISCONNECTED_STATE,
  type MusicPlayer,
  type MusicPlaylist,
  type MusicQueueItem,
  type MusicState,
} from "@/lib/music/player";

const SDK_URL = "https://sdk.scdn.co/spotify-player.js";
const API = "https://api.spotify.com/v1";
/** Page size of Web API lists (max 50). */
const PAGE = 50;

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

type RawTrack = {
  uri: string;
  name: string;
  type?: string;
  is_local?: boolean;
  duration_ms?: number;
  artists?: { name: string }[];
};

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
  private queues = new Map<string, { items: MusicQueueItem[]; total: number | null; rawCount?: number }>();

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
    this.queues.clear();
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

  /** First page of a playlist: GET /playlists/{id}/items (owned or collaborative playlists only). */
  async loadQueue(playlistId: string) {
    if (!this.ready()) return;
    const cached = this.queues.get(playlistId);
    if (cached) {
      return void this.set({
        queue: cached.items,
        queueFor: playlistId,
        queueTotal: cached.total,
        queueLoading: false,
        queueLoadingMore: false,
        queueError: null,
      });
    }
    this.set({ queue: [], queueFor: playlistId, queueTotal: null, queueLoading: true, queueLoadingMore: false, queueError: null });
    try {
      const res = await this.fetchTracks(playlistId, 0);
      if (this.state.queueFor !== playlistId) return; // user picked another playlist meanwhile
      if (res === "forbidden") return this.set({ queueLoading: false, queueError: MUSIC_MESSAGES.queueForbidden });
      if (res === "failed") return this.set({ queueLoading: false, queueError: MUSIC_MESSAGES.queueFailed });
      this.queues.set(playlistId, res);
      this.set({ queue: res.items, queueTotal: res.total, queueLoading: false, queueError: null });
    } catch {
      if (this.state.queueFor === playlistId) this.set({ queueLoading: false, queueError: MUSIC_MESSAGES.queueFailed });
    }
  }

  /** Next page (50 tracks) of the loaded playlist. */
  async loadMoreQueue(playlistId: string) {
    const cached = this.queues.get(playlistId);
    if (!this.ready() || !cached || this.state.queueFor !== playlistId || this.state.queueLoadingMore) return;
    if (cached.total !== null && cached.items.length >= cached.total) return;
    this.set({ queueLoadingMore: true });
    try {
      // Offsets count entries of the playlist, including skipped episodes/local files.
      const res = await this.fetchTracks(playlistId, cached.rawCount ?? cached.items.length);
      if (res === "forbidden" || res === "failed") {
        this.notify(MUSIC_MESSAGES.queueFailed);
        return;
      }
      const merged = { items: [...cached.items, ...res.items], total: res.total, rawCount: res.rawCount };
      this.queues.set(playlistId, merged);
      if (this.state.queueFor === playlistId) this.set({ queue: merged.items, queueTotal: merged.total });
    } catch {
      this.notify(MUSIC_MESSAGES.queueFailed);
    } finally {
      this.set({ queueLoadingMore: false });
    }
  }

  /** One page of GET /playlists/{id}/items; entries keep playlist order, the track is under `item`. */
  private async fetchTracks(playlistId: string, offset: number) {
    const res = await this.request(
      "GET",
      `/playlists/${encodeURIComponent(playlistId)}/items?limit=${PAGE}&offset=${offset}&additional_types=track`,
    );
    if (res.status === 403 || res.status === 404) return "forbidden" as const;
    if (!res.ok) return "failed" as const;
    type Entry = { item?: RawTrack | null; track?: RawTrack | null };
    const data = (await res.json()) as { items?: Entry[]; total?: number };
    const entries = data.items ?? [];
    const items: MusicQueueItem[] = entries
      .map((e) => e?.item ?? e?.track)
      .filter((t): t is RawTrack => !!t && t.type !== "episode" && !!t.uri && !t.is_local)
      .map((t) => ({
        id: t.uri,
        title: t.name,
        artist: (t.artists ?? []).map((a) => a.name).join(", "),
        durationMs: t.duration_ms ?? 0,
      }));
    return { items, total: typeof data.total === "number" ? data.total : null, rawCount: offset + entries.length };
  }

  async playTrack(playlistId: string, trackId: string) {
    if (!this.ready()) return;
    const playlist = this.state.playlists.find((p) => p.id === playlistId);
    if (!playlist?.uri) return;
    await this.sdk?.activateElement().catch(() => undefined);
    this.set({ playlistId });
    await this.api("PUT", `/me/player/play?device_id=${encodeURIComponent(this.deviceId!)}`, {
      context_uri: playlist.uri,
      offset: { uri: trackId },
    });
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
      trackId: t.uri,
      playing: !s.paused,
      positionMs: s.position,
      positionAt: Date.now(),
      playlistId: playlist?.id ?? (s.context.uri ? null : this.state.playlistId),
    });
  }

  /** GET /me/playlists, up to 4 pages of 50. Cover = smallest image of at least 64 px; count from `items.total`. */
  private async loadPlaylists() {
    type Raw = {
      id: string;
      name: string;
      uri: string;
      images?: { url: string; width?: number | null }[] | null;
      items?: { total?: number } | null;
      tracks?: { total?: number } | null; // pre-2026 name of `items`
    };
    try {
      const playlists: MusicPlaylist[] = [];
      for (let page = 0; page < 4; page++) {
        const res = await this.api("GET", `/me/playlists?limit=${PAGE}&offset=${page * PAGE}`);
        const data = (await res?.json()) as { items?: Raw[]; next?: string | null } | undefined;
        for (const p of (data?.items ?? []).filter(Boolean)) {
          const images = [...(p.images ?? [])].sort((x, y) => (x.width ?? 0) - (y.width ?? 0));
          const image = images.find((i) => (i.width ?? 64) >= 64) ?? images.at(-1);
          playlists.push({ id: p.id, name: p.name, uri: p.uri, cover: image?.url, total: p.items?.total ?? p.tracks?.total });
        }
        if (!data?.next) break;
      }
      this.set({ playlists });
    } catch {
      // Already reported by api().
    }
  }

  /** Raw Web API call with one retry after a 401 (fresh token). Network/auth failures are reported and rethrown. */
  private async request(method: string, path: string, body?: unknown, retried = false): Promise<Response> {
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
      return this.request(method, path, body, true);
    }
    return res;
  }

  /** Web API call that reports HTTP errors to the user; returns the response only when it succeeded. */
  private async api(method: string, path: string, body?: unknown): Promise<Response | undefined> {
    const res = await this.request(method, path, body);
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
