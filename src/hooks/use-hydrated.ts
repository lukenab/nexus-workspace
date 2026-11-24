"use client";

import { useSyncExternalStore } from "react";
import { useSettings } from "@/stores/settings-store";
import { useUi } from "@/stores/ui-store";

const subscribe = (onChange: () => void) => {
  const a = useSettings.persist.onFinishHydration(onChange);
  const b = useUi.persist.onFinishHydration(onChange);
  return () => {
    a();
    b();
  };
};
const getSnapshot = () => useSettings.persist.hasHydrated() && useUi.persist.hasHydrated();
const getServerSnapshot = () => false;

/** True once persisted stores have been restored from localStorage. */
export function usePersistedHydrated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
