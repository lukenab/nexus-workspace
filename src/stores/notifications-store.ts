import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { NOTICE_READ_KEEP_MS, type NoticeGroup } from "@/config/notifications";
import { STORAGE_KEYS } from "@/lib/storage";

type State = {
  /** Persisted: id of a notice → when it was read (ms). A notice is made again from the data each time, so only this is kept. */
  read: Record<string, number>;
  /** Persisted: the groups the person switched off. */
  off: NoticeGroup[];
};

type Actions = {
  markRead: (ids: string[], now?: number) => void;
  setGroup: (group: NoticeGroup, on: boolean) => void;
};

/** What the bell remembers in this browser: which notices were read and which groups are off. Not synced (a notice follows the day, not the person). */
export const useNotifications = create<State & Actions>()(
  persist(
    (set) => ({
      read: {},
      off: [],
      markRead: (ids, now = Date.now()) =>
        set((s) => {
          const fresh = ids.filter((id) => !(id in s.read));
          if (!fresh.length) return {};
          // old marks are dropped here: the notices they belonged to were about days that are over
          const kept = Object.fromEntries(Object.entries(s.read).filter(([, at]) => now - at < NOTICE_READ_KEEP_MS));
          return { read: { ...kept, ...Object.fromEntries(fresh.map((id) => [id, now])) } };
        }),
      setGroup: (group, on) => set((s) => ({ off: on ? s.off.filter((g) => g !== group) : s.off.includes(group) ? s.off : [...s.off, group] })),
    }),
    {
      name: STORAGE_KEYS.notifications,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ read: s.read, off: s.off }),
    },
  ),
);
