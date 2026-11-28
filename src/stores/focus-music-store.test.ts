import { beforeEach, describe, expect, it, vi } from "vitest";

const audio = vi.hoisted(() => ({ play: vi.fn(async () => true), pause: vi.fn(), setVolume: vi.fn(), isPlaying: vi.fn(() => false), subscribe: vi.fn(() => () => {}) }));
const music = vi.hoisted(() => ({
  state: { player: { status: "disconnected", playing: false }, togglePlay: vi.fn(async () => {}), onPomodoroPhase: vi.fn() } as Record<string, unknown> & { player: { status: string; playing: boolean } },
}));
vi.mock("@/lib/focus-audio", () => ({ focusAudio: audio }));
vi.mock("@/stores/music-store", () => ({ useMusic: { getState: () => music.state } }));
vi.mock("@/config/focus-music", () => ({
  FOCUS_SPOTIFY: "spotify",
  FOCUS_TRACKS: [
    { id: "mua", title: "Mưa", src: "/music/mua.mp3" },
    { id: "piano", title: "Piano", src: "/music/piano.mp3" },
  ],
}));

import { trackOf, useFocusMusic } from "@/stores/focus-music-store";

beforeEach(() => {
  vi.clearAllMocks();
  audio.isPlaying.mockReturnValue(false);
  audio.play.mockResolvedValue(true);
  music.state.player = { status: "disconnected", playing: false };
  useFocusMusic.setState({ source: null, autoPlay: true, volume: 60, playing: false });
});

describe("the focus music follows the Pomodoro", () => {
  it("plays the chosen file when a focus phase starts and pauses it when the phase stops", () => {
    useFocusMusic.getState().setSource("mua");
    useFocusMusic.getState().onPomodoro(true);
    expect(audio.play).toHaveBeenCalledWith("/music/mua.mp3", 60);
    useFocusMusic.getState().onPomodoro(false);
    expect(audio.pause).toHaveBeenCalledTimes(1);
  });

  it("does nothing until a track is chosen, or when playing by itself is switched off", () => {
    useFocusMusic.getState().onPomodoro(true);
    expect(audio.play).not.toHaveBeenCalled();
    useFocusMusic.setState({ source: "mua", autoPlay: false });
    useFocusMusic.getState().onPomodoro(true);
    useFocusMusic.getState().onPomodoro(false);
    expect(audio.play).not.toHaveBeenCalled();
    expect(audio.pause).not.toHaveBeenCalled();
  });

  it("ignores a saved choice that is not a track any more", () => {
    useFocusMusic.setState({ source: "da-xoa" });
    useFocusMusic.getState().onPomodoro(true);
    expect(audio.play).not.toHaveBeenCalled();
    expect(trackOf("da-xoa")).toBeUndefined();
    expect(trackOf("piano")?.src).toBe("/music/piano.mp3");
  });

  it("with Spotify as the source: starts it when it is connected and silent, and hands the stop to the music store", () => {
    useFocusMusic.setState({ source: "spotify" });
    useFocusMusic.getState().onPomodoro(true); // not connected: nothing to start
    expect(music.state.togglePlay).not.toHaveBeenCalled();
    music.state.player = { status: "ready", playing: false };
    useFocusMusic.getState().onPomodoro(true);
    expect(music.state.togglePlay).toHaveBeenCalledTimes(1);
    music.state.player = { status: "ready", playing: true };
    useFocusMusic.getState().onPomodoro(true); // already playing: left alone
    expect(music.state.togglePlay).toHaveBeenCalledTimes(1);
    useFocusMusic.getState().onPomodoro(false);
    expect(music.state.onPomodoroPhase).toHaveBeenCalledWith(false, false);
    expect(audio.play).not.toHaveBeenCalled();
  });
});

describe("choosing and trying it", () => {
  it("changing the track while one plays carries on with the new one; changing to Spotify stops the file", () => {
    useFocusMusic.setState({ source: "mua" });
    audio.isPlaying.mockReturnValue(true);
    useFocusMusic.getState().setSource("piano");
    expect(audio.play).toHaveBeenCalledWith("/music/piano.mp3", 60);
    useFocusMusic.getState().setSource("spotify");
    expect(audio.pause).toHaveBeenCalledTimes(1);
  });

  it("changing the track while nothing plays does not start it", () => {
    useFocusMusic.getState().setSource("piano");
    expect(audio.play).not.toHaveBeenCalled();
  });

  it("Nghe thử plays, then stops, and says when the browser refused", async () => {
    useFocusMusic.setState({ source: "mua" });
    expect(await useFocusMusic.getState().toggle()).toBe(true);
    expect(audio.play).toHaveBeenCalledTimes(1);
    audio.isPlaying.mockReturnValue(true);
    expect(await useFocusMusic.getState().toggle()).toBe(true);
    expect(audio.pause).toHaveBeenCalledTimes(1);
    audio.isPlaying.mockReturnValue(false);
    audio.play.mockResolvedValue(false);
    expect(await useFocusMusic.getState().toggle()).toBe(false);
  });

  it("Nghe thử with Spotify goes through the Spotify player, and says no when it is not connected", async () => {
    useFocusMusic.setState({ source: "spotify" });
    expect(await useFocusMusic.getState().toggle()).toBe(false);
    music.state.player = { status: "ready", playing: false };
    expect(await useFocusMusic.getState().toggle()).toBe(true);
    expect(music.state.togglePlay).toHaveBeenCalledTimes(1);
  });

  it("the volume goes to the player and is kept", () => {
    useFocusMusic.getState().setVolume(35);
    expect(audio.setVolume).toHaveBeenCalledWith(35);
    expect(useFocusMusic.getState().volume).toBe(35);
  });
});
