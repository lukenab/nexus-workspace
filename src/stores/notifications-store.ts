import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { NOTICE_READ_KEEP_MS, type NoticeGroup } from "@/config/notifications";
import { STORAGE_KEYS } from "@/lib/storage";

type State = {
  /** Persisted: id of a notice → when it was read (ms). A notice is made again from the data each time, so only this is kept. */
  read: Record<string, number>;
  /** Persisted: the groups the person switched off. */
  off: NoticeGroup[];
  /** Persisted: reminder id (or the morning summary of a day) → when it interrupted (ms), so it is told once (lib/reminders.ts). */
  fired: Record<string, number>;
  /** Persisted: reminder id → when it comes back after "Nhắc lại sau" (ms), and how many times it was put off. */
  snoozedUntil: Record<string, number>;
  snoozes: Record<string, number>;
  /** Persisted: how many notices of the system were shown on this day ('YYYY-MM-DD'), for the daily cap. */
  os: { day: string; n: number };
};

type Actions = {
  markRead: (ids: string[], now?: number) => void;
  setGroup: (group: NoticeGroup, on: boolean) => void;
  /** Remembers that these interrupted (id → when), so they are not told again. */
  markFired: (told: Record<string, number>, now?: number) => void;
  /** Puts a reminder off until a time (ms); counts it. */
  snooze: (id: string, until: number, now?: number) => void;
  /** Counts one notice of the system on a day and answers how many that day has now. */
  countOs: (day: string) => number;
};

/** What is kept about reminders is dropped once its time is older than this (the reminders it was about are over). */
const recent = (map: Record<string, number>, now: number) => Object.fromEntries(Object.entries(map).filter(([, at]) => now - at < NOTICE_READ_KEEP_MS));

/** What the bell remembers in this browser: which notices were read and which groups are off. Not synced (a notice follows the day, not the person). */
export const useNotifications = create<State & Actions>()(
  persist(
    (set) => ({
      read: {},
      off: [],
      fired: {},
      snoozedUntil: {},
      snoozes: {},
      os: { day: "", n: 0 },
      markRead: (ids, now = Date.now()) =>
        set((s) => {
          const fresh = ids.filter((id) => !(id in s.read));
          if (!fresh.length) return {};
          // old marks are dropped here: the notices they belonged to were about days that are over
          const kept = Object.fromEntries(Object.entries(s.read).filter(([, at]) => now - at < NOTICE_READ_KEEP_MS));
          return { read: { ...kept, ...Object.fromEntries(fresh.map((id) => [id, now])) } };
        }),
      setGroup: (group, on) => set((s) => ({ off: on ? s.off.filter((g) => g !== group) : s.off.includes(group) ? s.off : [...s.off, group] })),
      markFired: (told, now = Date.now()) => set((s) => ({ fired: { ...recent(s.fired, now), ...told } })),
      snooze: (id, until, now = Date.now()) =>
        set((s) => {
          const snoozedUntil = { ...recent(s.snoozedUntil, now), [id]: until };
          return { snoozedUntil, snoozes: { ...Object.fromEntries(Object.entries(s.snoozes).filter(([k]) => k in snoozedUntil)), [id]: (s.snoozes[id] ?? 0) + 1 } };
        }),
      countOs: (day) => {
        let n = 0;
        set((s) => {
          n = (s.os.day === day ? s.os.n : 0) + 1;
          return { os: { day, n } };
        });
        return n;
      },
    }),
    {
      name: STORAGE_KEYS.notifications,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ read: s.read, off: s.off, fired: s.fired, snoozedUntil: s.snoozedUntil, snoozes: s.snoozes, os: s.os }),
      merge: (persisted, current) => ({ ...current, ...(persisted as Partial<State>) }),
    },
  ),
);
