import { MOCK_PLAYLISTS, MOCK_TRACKS } from "@/config/music";
import { DISCONNECTED_STATE, type MusicPlayer, type MusicQueueItem, type MusicState } from "@/lib/music/player";

const trackId = (i: number) => `mock-t${i % MOCK_TRACKS.length}`;
const MOCK_QUEUE: MusicQueueItem[] = MOCK_TRACKS.map((t, i) => ({
  id: trackId(i),
  title: t.title,
  artist: t.artist,
  durationMs: t.durationMs,
}));

/**
 * Preview player: no audio, simulates a playlist of MOCK_TRACKS in time.
 * Track changes happen lazily (on read) when the position passes the track's end.
 */
export class MockPlayer implements MusicPlayer {
  readonly kind = "mock" as const;
  private state: MusicState = DISCONNECTED_STATE;
  private index = 0;
  private listeners = new Set<(s: MusicState) => void>();

  getState(): MusicState {
    this.rollOver();
    return this.state;
  }

  subscribe(listener: (s: MusicState) => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  async connect() {
    this.index = 0;
    this.set({
      ...DISCONNECTED_STATE,
      status: "ready",
      track: MOCK_TRACKS[0],
      trackId: trackId(0),
      positionAt: Date.now(),
      playlists: MOCK_PLAYLISTS,
      playlistId: MOCK_PLAYLISTS[0].id,
    });
  }

  async restore() {
    // The preview always starts disconnected.
  }

  async disconnect() {
    this.set(DISCONNECTED_STATE);
  }

  async play() {
    if (this.state.status !== "ready" || this.state.playing) return;
    this.set({ playing: true, positionAt: Date.now() });
  }

  async pause() {
    if (!this.state.playing) return;
    const now = Date.now();
    this.set({ playing: false, positionMs: this.state.positionMs + (now - this.state.positionAt), positionAt: now });
  }

  async next() {
    this.goTo(this.index + 1);
  }

  async previous() {
    // Like most players: restart the track if more than 3 s in, otherwise go back.
    const pos = this.state.playing ? this.state.positionMs + (Date.now() - this.state.positionAt) : this.state.positionMs;
    this.goTo(pos > 3000 ? this.index : Math.max(0, this.index - 1));
  }

  async setVolume() {
    // No audio in the preview.
  }

  async playPlaylist(id: string) {
    const i = MOCK_PLAYLISTS.findIndex((p) => p.id === id);
    if (i < 0) return;
    this.state = { ...this.state, playlistId: id };
    this.goTo(i);
  }

  async loadQueue(playlistId: string) {
    this.set({
      queue: MOCK_QUEUE,
      queueFor: playlistId,
      queueLoading: false,
      queueTotal: MOCK_QUEUE.length,
      queueLoadingMore: false,
      queueError: null,
    });
  }

  async loadMoreQueue() {
    // The preview playlists are never longer than one page.
  }

  async playTrack(playlistId: string, id: string) {
    const i = MOCK_QUEUE.findIndex((t) => t.id === id);
    if (i < 0) return;
    this.state = { ...this.state, playlistId };
    this.goTo(i);
    this.set({ playing: true });
  }

  private goTo(index: number) {
    this.index = index;
    this.set({
      track: MOCK_TRACKS[index % MOCK_TRACKS.length],
      trackId: trackId(index),
      positionMs: 0,
      positionAt: Date.now(),
    });
  }

  private rollOver() {
    const s = this.state;
    if (!s.playing || !s.track) return;
    let pos = s.positionMs + (Date.now() - s.positionAt);
    let changed = false;
    while (pos >= MOCK_TRACKS[this.index % MOCK_TRACKS.length].durationMs) {
      pos -= MOCK_TRACKS[this.index % MOCK_TRACKS.length].durationMs;
      this.index += 1;
      changed = true;
    }
    if (changed) {
      this.state = {
        ...s,
        track: MOCK_TRACKS[this.index % MOCK_TRACKS.length],
        trackId: trackId(this.index),
        positionMs: pos,
        positionAt: Date.now(),
      };
      this.emit();
    }
  }

  private set(patch: Partial<MusicState>) {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  private emit() {
    this.listeners.forEach((l) => l(this.state));
  }
}
