/**
 * Short two-note bell synthesized with Web Audio (no asset needed).
 * Replace with a provided sound file later (e.g. new Audio("/sounds/chime.mp3")); keep the
 * return value: a promise that resolves when the sound has finished (or at once if it cannot play).
 */
let ctx: AudioContext | null = null;

/** Time from the first note to the end of the last one. */
const CHIME_MS = 1450;

export function playChime(): Promise<void> {
  if (typeof window === "undefined" || !("AudioContext" in window)) return Promise.resolve();
  try {
    ctx ??= new AudioContext();
    const t0 = ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = t0 + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.2);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(start);
      osc.stop(start + 1.25);
    });
    return new Promise((resolve) => setTimeout(resolve, CHIME_MS));
  } catch {
    // Audio may be blocked until the user interacts with the page.
    return Promise.resolve();
  }
}
