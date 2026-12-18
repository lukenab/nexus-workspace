"use client";

import { useEffect } from "react";
import { PERSISTED_STORES, usePersistedHydrated } from "@/hooks/use-hydrated";
import { useArchivePurge } from "@/hooks/use-archive-purge";
import { useResolvedTheme } from "@/hooks/use-resolved-theme";
import { useLearnSync } from "@/hooks/use-learn-sync";
import { usePlanOptionsSync } from "@/hooks/use-plan-options-sync";
import { useNotesSync } from "@/hooks/use-notes-sync";
import { useFocusSessionsSync } from "@/hooks/use-focus-sessions-sync";
import { useFocusSync } from "@/hooks/use-focus-sync";
import { useHabitsSync } from "@/hooks/use-habits-sync";
import { useSettingsSync } from "@/hooks/use-settings-sync";
import { useStreakSync } from "@/hooks/use-streak-sync";
import { useSubjectMigration } from "@/hooks/use-subject-migration";
import { useSubjectsSync } from "@/hooks/use-subjects-sync";
import { useTasksSync } from "@/hooks/use-tasks-sync";
import { useSettings } from "@/stores/settings-store";
import { useUi } from "@/stores/ui-store";

/**
 * Restores persisted stores after hydration, then mirrors theme, sidebar and
 * scene veil/blur onto <html> (the boot script sets the same attributes pre-paint).
 */
export function AppStateSync() {
  const hydrated = usePersistedHydrated();
  useSubjectMigration();
  useSubjectsSync();
  useNotesSync();
  useTasksSync();
  useHabitsSync();
  usePlanOptionsSync();
  useSettingsSync();
  useFocusSync();
  useFocusSessionsSync();
  useLearnSync();
  useStreakSync();
  useArchivePurge();
  const theme = useResolvedTheme();
  const collapsed = useUi((s) => s.collapsed);
  const veil = useSettings((s) => s.veil);
  const blur = useSettings((s) => s.blur);

  useEffect(() => {
    PERSISTED_STORES.forEach((s) => void s.persist.rehydrate());
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  }, [hydrated, theme]);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.dataset.sidebar = collapsed ? "collapsed" : "expanded";
  }, [hydrated, collapsed]);

  useEffect(() => {
    if (!hydrated) return;
    const style = document.documentElement.style;
    style.setProperty("--veil", String(veil));
    style.setProperty("--scene-blur", `${blur}px`);
  }, [hydrated, veil, blur]);

  return null;
}
