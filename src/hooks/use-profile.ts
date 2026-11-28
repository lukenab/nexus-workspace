"use client";

import { useMemo, useSyncExternalStore } from "react";
import { PROFILE } from "@/config/options";
import { LAST_USER_EVENT, LAST_USER_KEY, parseLastUser, profileOf, readLastUserRaw } from "@/lib/last-user";

const subscribe = (onChange: () => void) => {
  const onStorage = (e: StorageEvent) => (e.key === null || e.key === LAST_USER_KEY) && onChange();
  window.addEventListener("storage", onStorage);
  window.addEventListener(LAST_USER_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LAST_USER_EVENT, onChange);
  };
};

/** Who is signed in, as the avatar menu and Cài đặt show them: the name and first letter from the Google account (remembered at sign-in). */
export function useProfile(): { name: string; initial: string; provider: string } {
  const raw = useSyncExternalStore(subscribe, readLastUserRaw, () => null);
  return useMemo(() => ({ ...profileOf(parseLastUser(raw), PROFILE), provider: PROFILE.provider }), [raw]);
}
