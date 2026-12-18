"use client";

import { useSyncExternalStore } from "react";
import { useFocusLog } from "@/stores/focus-store";
import { useFocusSessions } from "@/stores/focus-sessions-store";
import { useFocusTask } from "@/stores/focus-task-store";
import { useFocusMusic } from "@/stores/focus-music-store";
import { useHabits } from "@/stores/habits-store";
import { useLearn } from "@/stores/learn-store";
import { useMusic } from "@/stores/music-store";
import { useNotifications } from "@/stores/notifications-store";
import { useNotes } from "@/stores/notes-store";
import { usePlanOptions } from "@/stores/plan-options-store";
import { usePlan } from "@/stores/plan-store";
import { usePomodoro } from "@/stores/pomodoro-store";
import { useSettings } from "@/stores/settings-store";
import { useStreak } from "@/stores/streak-store";
import { useSubjects } from "@/stores/subjects-store";
import { useUi } from "@/stores/ui-store";

/** Every store persisted to localStorage (rehydrated together by AppStateSync). */
export const PERSISTED_STORES = [useSettings, useUi, usePlan, useNotes, usePomodoro, useMusic, useFocusMusic, useStreak, useHabits, useLearn, useSubjects, usePlanOptions, useFocusLog, useFocusSessions, useFocusTask, useNotifications] as const;

const subscribe = (onChange: () => void) => {
  const unsubs = PERSISTED_STORES.map((s) => s.persist.onFinishHydration(onChange));
  return () => unsubs.forEach((u) => u());
};
const getSnapshot = () => PERSISTED_STORES.every((s) => s.persist.hasHydrated());
const getServerSnapshot = () => false;

/** True once persisted stores have been restored from localStorage. */
export function usePersistedHydrated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
