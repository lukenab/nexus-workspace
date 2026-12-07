"use client";

import { useMemo } from "react";
import type { ReminderSettings } from "@/lib/reminders";
import { useSettings } from "@/stores/settings-store";

/** The settings of reminders (Cài đặt → Nhắc việc) as the rules of lib/reminders.ts take them; the same object while nothing changed. */
export function useReminderSettings(): ReminderSettings {
  const on = useSettings((s) => s.remindOn);
  const before = useSettings((s) => s.remindBefore);
  const at = useSettings((s) => s.remindAt);
  const quietOn = useSettings((s) => s.quietOn);
  const quietFrom = useSettings((s) => s.quietFrom);
  const quietTo = useSettings((s) => s.quietTo);
  const digestOn = useSettings((s) => s.digestOn);
  return useMemo(() => ({ on, before, at, quietOn, quietFrom, quietTo, digestOn }), [on, before, at, quietOn, quietFrom, quietTo, digestOn]);
}
