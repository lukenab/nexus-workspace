"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DAY_FOCUS_GOAL_MIN } from "@/config/day-summary";
import { RESTORES_PER_MONTH } from "@/config/streak";
import { useDayLimits } from "@/hooks/use-day-limits";
import { useDaySummary } from "@/hooks/use-day-summary";
import { useHabitsToday } from "@/hooks/use-habits-view";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useReminderSettings } from "@/hooks/use-reminder-settings";
import { useNowMinute } from "@/hooks/use-now";
import { useReviewData } from "@/hooks/use-review";
import { live } from "@/lib/archive";
import { dueToday, learnDay } from "@/lib/learn";
import { buildNotices, unreadActions, unreadAll, visibleNotices, type Notice } from "@/lib/notifications";
import { activeReminders } from "@/lib/reminders";
import { buildReview, periodOf, reviewSentence, shiftAnchor } from "@/lib/review";
import { addDays } from "@/lib/streak";
import { anyUnsynced } from "@/lib/unsynced";
import { useFocusLog } from "@/stores/focus-store";
import { useGmail } from "@/stores/gmail-store";
import { useLearn } from "@/stores/learn-store";
import { useNotifications } from "@/stores/notifications-store";
import { usePlan } from "@/stores/plan-store";
import { useStreak } from "@/stores/streak-store";
import type { DaySummary } from "@/lib/day-summary";

export type Bell = {
  notices: Notice[];
  read: Record<string, number>;
  /** Unread notices that need doing something: the red dot. */
  unreadActions: number;
  unreadAll: number;
  /** The sum-up of today for the card at the top of the panel. */
  summary: DaySummary | null;
};

/**
 * Everything the bell shows, worked out from the stores the app already has (see lib/notifications.ts). null until the saved data is
 * restored and the clock is known. Unsynced changes are only reported once they stay unsent for two minutes in a row (the sync engine
 * itself waits a moment before sending, which is not a problem).
 */
export function useBell(): Bell | null {
  const data = useReviewData();
  const allTasks = usePlan((s) => s.tasks);
  const streakCount = useStreak((s) => s.count);
  const lastCountedDay = useStreak((s) => s.lastCountedDay);
  const pending = useStreak((s) => s.pending !== null);
  const restoreMonth = useStreak((s) => s.restoreMonth);
  const restoreUsed = useStreak((s) => s.restoreUsed);
  const habits = useHabitsToday();
  const decks = useLearn((s) => s.decks);
  const learnLog = useLearn((s) => s.log);
  const limits = useDayLimits();
  const docs = useLearn((s) => s.docs);
  const minutes = useFocusLog((s) => s.minutes);
  const gmailLive = useGmail((s) => s.live);
  const gmailConnected = useGmail((s) => s.connected);
  const gmailWaiting = useGmail((s) => s.inbox.length);
  const read = useNotifications((s) => s.read);
  const off = useNotifications((s) => s.off);
  const snoozedUntil = useNotifications((s) => s.snoozedUntil);
  const snoozes = useNotifications((s) => s.snoozes);
  const remindSettings = useReminderSettings();
  const minute = useNowMinute();
  const hydrated = usePersistedHydrated();
  const summary = useDaySummary();

  const [unsynced, setUnsynced] = useState(false);
  const was = useRef(false);
  useEffect(() => {
    if (!minute) return;
    const now = anyUnsynced();
    setUnsynced(now && was.current);
    was.current = now;
  }, [minute]);

  return useMemo(() => {
    if (!hydrated || !minute || !data || !habits) return null;
    const { input, subjects } = data;
    const today = input.today;
    const month = today.slice(0, 7);

    const yesterdayKey = addDays(today, -1);
    const yesterdayReview = buildReview(input, periodOf("day", yesterdayKey, today), subjects);
    const yesterday = yesterdayReview.totals.activeDays > 0 ? reviewSentence(yesterdayReview, "hôm qua") : null;

    // The week's sum-up is offered on Sunday evening (this week) and Monday morning (the week that just ended).
    let week: { key: string; from: string; sentence: string; ofLastWeek: boolean } | null = null;
    if (minute.getDay() === 0 || minute.getDay() === 1) {
      const ofLastWeek = minute.getDay() === 1;
      const period = periodOf("week", ofLastWeek ? shiftAnchor("week", today, -1) : today, today);
      const r = buildReview(input, period, subjects);
      if (r.totals.activeDays > 0) week = { key: period.from, from: period.from, sentence: reviewSentence(r, ofLastWeek ? "tuần trước" : "tuần này"), ofLastWeek };
    }

    const todayDay = learnDay(minute);
    const openTasks = live(allTasks);
    const all = buildNotices({
      now: minute,
      today,
      tasks: openTasks,
      reminders: activeReminders(openTasks, minute, remindSettings, { snoozedUntil, snoozes }),
      streak: { count: streakCount, lastCountedDay, pending, restoresLeft: RESTORES_PER_MONTH - (restoreMonth === month ? restoreUsed : 0) },
      habits,
      dueCards: dueToday(live(decks), learnLog, todayDay, limits),
      focusMinutes: minutes[today] ?? 0,
      focusGoal: DAY_FOCUS_GOAL_MIN,
      summaries: { yesterday, yesterdayKey, week },
      system: { unsynced, gmailWaiting: gmailLive && gmailConnected ? gmailWaiting : 0, storageBytes: docs.reduce((n, d) => n + (d.size ?? 0), 0) },
    });
    const notices = visibleNotices(all, off);
    return { notices, read, unreadActions: unreadActions(notices, read), unreadAll: unreadAll(notices, read), summary };
  }, [hydrated, minute, data, allTasks, streakCount, lastCountedDay, pending, restoreMonth, restoreUsed, habits, decks, learnLog, limits, docs, minutes, gmailLive, gmailConnected, gmailWaiting, read, off, unsynced, summary, remindSettings, snoozedUntil, snoozes]);
}
