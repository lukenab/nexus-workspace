"use client";

import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { purgeExpired } from "@/stores/archive-actions";

/** Once the saved data is restored: wipes for good what was deleted from Lưu trữ more than 24 hours ago. */
export function useArchivePurge() {
  const hydrated = usePersistedHydrated();
  useEffect(() => {
    if (hydrated) purgeExpired();
  }, [hydrated]);
}
