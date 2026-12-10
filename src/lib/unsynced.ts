import { hasUnsyncedFocus } from "@/lib/focus-sync-run";
import { hasUnsyncedHabits } from "@/lib/habits-sync-run";
import { hasUnsyncedLearn } from "@/lib/learn-sync-run";
import { hasUnsyncedNotes } from "@/lib/notes-sync-run";
import { hasUnsyncedPlanOptions } from "@/lib/plan-options-sync-run";
import { hasUnsyncedSettings } from "@/lib/settings-sync-run";
import { hasUnsyncedStreak } from "@/lib/streak-sync-run";
import { hasUnsyncedChanges } from "@/lib/tasks-sync-run";

/** Something changed in this browser that the server does not have yet (any list). False without a server. */
export const anyUnsynced = (): boolean =>
  hasUnsyncedChanges() || hasUnsyncedNotes() || hasUnsyncedHabits() || hasUnsyncedLearn() || hasUnsyncedStreak() || hasUnsyncedPlanOptions() || hasUnsyncedFocus() || hasUnsyncedSettings();
