import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { MUSIC_MESSAGES } from "@/config/music";
import { getMusicPlayer } from "@/lib/music";
import { DISCONNECTED_STATE, type MusicState } from "@/lib/music/player";
import { STORAGE_KEYS } from "@/lib/storage";
import { useUi } from "@/stores/ui-store";

type MusicStoreState = {
  /** Mirror of the active MusicPlayer's state. */
  player: MusicState;
  /** Persisted preferences. */
  volume: number;
  /** Music was paused by a Pomodoro break (so the next focus may resume it). */
  pausedByPomo: boolean;
};

type MusicActions = {
  connect: () => Promise<void>;
  /** Resume an existing Spotify session after hydration (no-op for the preview). */
  restore: () => Promise<void>;
  disconnect: () => Promise<void>;
  togglePlay: () => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  setVolume: (v: number) => void;
  playPlaylist: (id: string) => Promise<void>;
  loadQueue: (playlistId: string) => Promise<void>;
  loadMoreQueue: (playlistId: string) => Promise<void>;
  playTrack: (playlistId: string, trackId: string) => Promise<void>;
  /** Pomodoro bridge (always on): pause on breaks, resume on focus if we paused it. */
  onPomodoroPhase: (isFocus: boolean, running: boolean) => void;
};

export const useMusic = create<MusicStoreState & MusicActions>()(
  persist(
    (set, get) => {
      const p = () => getMusicPlayer();
      // Keep the mirror in sync (client only).
      if (typeof window !== "undefined") p().subscribe((player) => set({ player }));

      return {
        player: DISCONNECTED_STATE,
        volume: 70,
        pausedByPomo: false,

        connect: async () => {
          await p().connect();
          await p().setVolume(get().volume);
          if (p().kind === "mock") useUi.getState().notify(MUSIC_MESSAGES.mockConnected);
        },
        restore: async () => {
          await p().setVolume(get().volume);
          await p().restore();
        },
        disconnect: async () => {
          set({ pausedByPomo: false });
          await p().disconnect();
        },
        togglePlay: async () => {
          set({ pausedByPomo: false });
          if (p().getState().playing) await p().pause();
          else await p().play();
        },
        next: () => p().next(),
        previous: () => p().previous(),
        setVolume: (volume) => {
          set({ volume });
          void p().setVolume(volume);
        },
        playPlaylist: (id) => p().playPlaylist(id),
        loadQueue: (playlistId) => p().loadQueue(playlistId),
        loadMoreQueue: (playlistId) => p().loadMoreQueue(playlistId),
        playTrack: async (playlistId, trackId) => {
          set({ pausedByPomo: false });
          await p().playTrack(playlistId, trackId);
        },
        onPomodoroPhase: (isFocus, running) => {
          const s = get();
          const player = p().getState();
          if (player.status !== "ready") return;
          if (!isFocus && player.playing) {
            set({ pausedByPomo: true });
            void p().pause();
          } else if (isFocus && s.pausedByPomo && running) {
            set({ pausedByPomo: false });
            void p().play();
          }
        },
      };
    },
    {
      name: STORAGE_KEYS.music,
      version: 2,
      // v1 also stored `autoPause`, which is no longer a choice.
      migrate: (persisted) => ({ volume: (persisted as { volume?: number } | null)?.volume ?? 70 }),
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ volume: s.volume }),
    },
  ),
);
