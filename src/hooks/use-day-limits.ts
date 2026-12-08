"use client";

import { useMemo } from "react";
import type { DayLimits } from "@/lib/learn";
import { useSettings } from "@/stores/settings-store";

/** The limits of a day of Học tập (Cài đặt → Học tập) as `planDay` takes them; the same object while nothing changed. */
export function useDayLimits(): DayLimits {
  const newPerDay = useSettings((s) => s.learnNew);
  const reviewPerDay = useSettings((s) => s.learnReview);
  return useMemo(() => ({ newPerDay, reviewPerDay }), [newPerDay, reviewPerDay]);
}
