"use client";

import { useMemo } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { useSubjectList } from "@/hooks/use-subjects";
import { live } from "@/lib/archive";
import { learnDay } from "@/lib/learn";
import { useLearn } from "@/stores/learn-store";

/**
 * What the Học tập page works with. `today` is null until the saved data is restored and the visitor's clock is
 * known, so nothing flashes before the real data arrives. `subjects` are the subjects that are not archived (the ones
 * offered by the filter); `byId` also finds archived ones, for the decks and documents that still use them.
 */
export function useLearnView() {
  const allDecks = useLearn((s) => s.decks);
  const decks = useMemo(() => live(allDecks), [allDecks]);
  const docs = useLearn((s) => s.docs);
  const log = useLearn((s) => s.log);
  const { active, byId } = useSubjectList();
  const minute = useNowMinute();
  const hydrated = usePersistedHydrated();
  const today = hydrated && minute ? learnDay(new Date(minute)) : null;
  return { today, decks, docs, log, subjects: active, byId };
}
