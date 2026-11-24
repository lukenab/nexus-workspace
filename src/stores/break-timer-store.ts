import { create } from "zustand";

type BreakTimerState = {
  /** Epoch ms when the break ends; null when idle or done. */
  endAt: number | null;
  /** Length of the running break in seconds. */
  duration: number;
  done: boolean;
  /** Raw text of the "Tùy chỉnh" input. */
  customMin: string;
  start: (minutes: number) => void;
  stop: () => void;
  finish: () => void;
  reset: () => void;
  setCustomMin: (value: string) => void;
};

export const useBreakTimer = create<BreakTimerState>()((set) => ({
  endAt: null,
  duration: 0,
  done: false,
  customMin: "20",
  start: (minutes) => set({ endAt: Date.now() + minutes * 60_000, duration: minutes * 60, done: false }),
  stop: () => set({ endAt: null }),
  finish: () => set({ endAt: null, done: true }),
  reset: () => set({ endAt: null, done: false }),
  setCustomMin: (customMin) => set({ customMin }),
}));
