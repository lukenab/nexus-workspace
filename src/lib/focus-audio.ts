/**
 * The one audio element that plays the focus music (a file of this site, looped). The browser lets it play after a click, so it is
 * started from the button that starts the Pomodoro; later plays (the next focus phase) reuse the same element.
 */
type Listener = (playing: boolean) => void;

let audio: HTMLAudioElement | null = null;
let current = "";
const listeners = new Set<Listener>();

function element(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!audio) {
    audio = new Audio();
    audio.loop = true;
    audio.preload = "none";
    const tell = () => listeners.forEach((l) => l(!!audio && !audio.paused));
    audio.addEventListener("play", tell);
    audio.addEventListener("pause", tell);
  }
  return audio;
}

export const focusAudio = {
  /** Plays the file (from the start when it is another one). false when the browser would not play it (no click yet, file missing). */
  async play(src: string, volume: number): Promise<boolean> {
    const el = element();
    if (!el) return false;
    if (current !== src) {
      el.src = src;
      current = src;
    }
    el.volume = Math.max(0, Math.min(1, volume / 100));
    try {
      await el.play();
      return true;
    } catch {
      return false;
    }
  },
  pause() {
    audio?.pause();
  },
  setVolume(volume: number) {
    if (audio) audio.volume = Math.max(0, Math.min(1, volume / 100));
  },
  isPlaying: () => !!audio && !audio.paused,
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
