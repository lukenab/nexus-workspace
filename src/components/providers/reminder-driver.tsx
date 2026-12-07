"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNowMinute } from "@/hooks/use-now";
import { useReminderSettings } from "@/hooks/use-reminder-settings";
import { live } from "@/lib/archive";
import { playChime } from "@/lib/chime";
import { toYmd } from "@/lib/plan-date";
import { digestNow, interruptText, REMIND_OS_PER_DAY, toInterrupt, toldAt } from "@/lib/reminders";
import { useNotifications } from "@/stores/notifications-store";
import { usePlan } from "@/stores/plan-store";
import { useSettings } from "@/stores/settings-store";
import { useUi } from "@/stores/ui-store";

const OPEN = "Mở";

/**
 * Tells the person about reminders of tasks as they come (lib/reminders.ts has the rules): once each, together when several are due at about the same time, never in the quiet
 * hours, and what was missed while nobody was looking in one line. A toast (with a sound when "Âm báo" is on), and a notice of the system when the person allowed it and is
 * looking at something else, at most a few a day. The bell shows the reminders either way. It also tells the morning summary (how many tasks are due today) once a day.
 * What it has told is written down before it is told, so another run of the same minute (or a second tab) does not tell it again.
 */
export function ReminderDriver() {
  const hydrated = usePersistedHydrated();
  const minute = useNowMinute();
  const tasks = usePlan((s) => s.tasks);
  const settings = useReminderSettings();
  const chime = useSettings((s) => s.chime);
  const desktop = useSettings((s) => s.desktopNotify);
  const router = useRouter();

  useEffect(() => {
    if (!hydrated || !minute) return;
    const store = useNotifications.getState();
    const ui = useUi.getState();
    const open = live(tasks);
    const day = toYmd(minute);
    const now = minute.getTime();
    const { live: fresh, missed } = toInterrupt(open, minute, settings, { fired: store.fired, snoozedUntil: store.snoozedUntil, snoozes: store.snoozes });
    // the summary only when nothing else is being told in this minute (it stays in the bell all day, and is tried again the next minute inside its hour)
    const digest =
      fresh.length === 0 && missed.length === 0
        ? digestNow(
            minute,
            settings,
            { today: open.filter((t) => t.status !== "done" && t.date === day).length, overdue: open.filter((t) => t.status !== "done" && t.date !== "" && t.date < day).length },
            `digest:${day}` in store.fired,
          )
        : null;
    if (fresh.length === 0 && missed.length === 0 && !digest) return;

    // written down first
    store.markFired({ ...toldAt(fresh, now), ...toldAt(missed, now), ...(digest ? { [`digest:${day}`]: now } : {}) }, now);

    const away = document.visibilityState !== "visible" || !document.hasFocus();
    const system = (title: string, body: string, href: string) => {
      if (!desktop || !away || typeof Notification === "undefined" || Notification.permission !== "granted") return;
      if (useNotifications.getState().countOs(day) > REMIND_OS_PER_DAY) return;
      try {
        const n = new Notification(title, { body, tag: "nexus-reminder", icon: "/icon-app.svg" });
        n.onclick = () => {
          window.focus();
          router.push(href);
          n.close();
        };
      } catch {
        /* the system refused: the toast and the bell are there */
      }
    };

    if (fresh.length > 0) {
      const text = interruptText(fresh, minute);
      const href = fresh.length === 1 ? `/plan?task=${encodeURIComponent(fresh[0].taskId)}` : "/today";
      ui.notify(text.body ? `${text.title}: ${text.body}` : text.title, 9000, { label: OPEN, run: () => router.push(href) });
      if (chime) void playChime();
      system(text.title, text.body, href);
    } else if (missed.length > 0) {
      // told in one line, without a sound (they are over): the bell has each of them
      ui.notify(`Bạn bỏ lỡ ${missed.length} lời nhắc: ${missed.slice(0, 2).map((r) => `“${r.title || "Việc chưa đặt tên"}”`).join(", ")}${missed.length > 2 ? "…" : ""}`, 9000, { label: "Xem", run: () => router.push("/today") });
    } else if (digest) {
      ui.notify(`${digest.title}: ${digest.body}`, 9000, { label: OPEN, run: () => router.push("/today") });
      system(digest.title, digest.body, "/today");
    }
  }, [hydrated, minute, tasks, settings, chime, desktop, router]);

  return null;
}
