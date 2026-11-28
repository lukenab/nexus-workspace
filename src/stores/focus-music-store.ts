import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { FOCUS_SPOTIFY, FOCUS_TRACKS } from "@/config/focus-music";
import { focusAudio } from "@/lib/focus-audio";
import { STORAGE_KEYS } from "@/lib/storage";
import { useMusic } from "@/stores/music-store";

type State = {
  /** The track id (config/focus-music.ts), "spotify", or null: nothing chosen yet. */
  source: string | null;
  /** Play it when a Pomodoro focus phase starts (and stop it at a break). */
  autoPlay: boolean;
  /** 0 to 100, for the tracks that are files (Spotify has its own). */
  volume: number;
};

type Actions = {
  setSource: (source: string | null) => void;
  setAutoPlay: (on: boolean) => void;
  setVolume: (volume: number) => void;
  /** The Pomodoro bridge: `active` is "a focus phase is running". Does nothing unless a source is chosen and autoPlay is on. */
  onPomodoro: (active: boolean) => void;
};

export const trackOf = (id: string | null) => FOCUS_TRACKS.find((t) => t.id === id);

export const useFocusMusic = create<State & Actions>()(
  persist(
    (set, get) => {
      const playOwn = async () => {
        const track = trackOf(get().source);
        return track ? focusAudio.play(track.src, get().volume) : false;
      };
      const playSpotify = async () => {
        const m = useMusic.getState();
        if (m.player.status === "ready" && !m.player.playing) await m.togglePlay();
      };

      return {
        source: null,
        autoPlay: true,
        volume: 60,

        setSource: (source) => {
          const wasPlaying = focusAudio.isPlaying();
          set({ source });
          if (wasPlaying) {
            // another track while one plays: carry on with the new one; leaving the files for Spotify or nothing: stop
            if (trackOf(source)) void playOwn();
            else focusAudio.pause();
          }
        },
        setAutoPlay: (autoPlay) => set({ autoPlay }),
        setVolume: (volume) => {
          set({ volume });
          focusAudio.setVolume(volume);
        },
        onPomodoro: (active) => {
          const { source, autoPlay } = get();
          if (!autoPlay || !source) return;
          if (source === FOCUS_SPOTIFY) {
            if (active) void playSpotify();
            else useMusic.getState().onPomodoroPhase(false, false);
            return;
          }
          if (active) void playOwn();
          else focusAudio.pause();
        },
      };
    },
    {
      name: STORAGE_KEYS.focusMusic,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration, like the other stores.
      skipHydration: true,
      partialize: (s) => ({ source: s.source, autoPlay: s.autoPlay, volume: s.volume }),
    },
  ),
);
