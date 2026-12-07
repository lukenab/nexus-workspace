"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { DAY_COPY } from "@/config/day-summary";
import { ICONS } from "@/config/icons";
import { SharesSection } from "@/components/shell/shares-section";
import { Button } from "@/components/ui/button";
import { NOTICE_COPY, NOTICE_GROUPS } from "@/config/notifications";
import type { Bell } from "@/hooks/use-notices";
import type { Incoming } from "@/lib/shares-api";
import type { DaySummary } from "@/lib/day-summary";
import type { Notice } from "@/lib/notifications";
import { REMIND_SNOOZE_MIN } from "@/lib/reminders";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/stores/notifications-store";
import { usePlan } from "@/stores/plan-store";
import { useStreak } from "@/stores/streak-store";
import { useUi } from "@/stores/ui-store";

const RING = 2 * Math.PI * 24;

/** The score of the day as a small ring with the number in it. */
function ScoreRing({ score }: { score: number | null }) {
  return (
    <div className="relative grid size-[58px] shrink-0 place-items-center" role="img" aria-label={score === null ? DAY_COPY.noScore : `${DAY_COPY.scoreLabel}: ${score} trên 100`}>
      <svg viewBox="0 0 56 56" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r="24" fill="none" strokeWidth="6" className="stroke-track" />
        {score !== null && <circle cx="28" cy="28" r="24" fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - score / 100)} className="stroke-accent" />}
      </svg>
      <span className="text-lg leading-none font-extrabold tabular-nums">{score === null ? "–" : score}</span>
    </div>
  );
}

/** "Hôm nay": a short card with the headline and the numbers of the day, and the way to the whole page. */
function TodayCard({ summary, onLeave }: { summary: DaySummary; onLeave: () => void }) {
  const parts = summary.parts.filter((p) => p.value !== null);
  return (
    <section aria-label={NOTICE_COPY.today} className="mx-3 rounded-card border border-card-line bg-card p-3.5">
      <div className="flex items-center gap-3.5">
        <ScoreRing score={summary.score} />
        <div className="min-w-0">
          <h3 className="m-0 text-xs font-extrabold tracking-[.04em] text-muted uppercase">
            {NOTICE_COPY.today}
          </h3>
          <p className={cn("mt-0.5 mb-0 leading-snug", summary.empty ? "text-[13.5px] font-medium text-muted" : "text-[14.5px] font-bold")}>{summary.empty ? DAY_COPY.empty : summary.headline}</p>
        </div>
      </div>
      {parts.length > 0 && (
        <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-x-3 gap-y-1 p-0 text-[13px] leading-snug text-muted">
          {parts.map((p) => (
            <li key={p.id} className="min-w-0 tabular-nums">
              {p.detail}
            </li>
          ))}
        </ul>
      )}
      <Link href="/review" onClick={onLeave} className="mt-3 inline-flex min-h-9 items-center gap-1 rounded-full text-[13.5px] font-bold text-accent no-underline hover:underline dark:text-focus">
        {NOTICE_COPY.review}
        <Icon d={ICONS.chevronRight} size={15} strokeWidth={2.2} />
      </Link>
    </section>
  );
}

const iconOf = (group: Notice["group"]) => NOTICE_GROUPS.find((g) => g.id === group)!.icon;

function NoticeRow({ notice, unread, onOpen }: { notice: Notice; unread: boolean; onOpen: (n: Notice) => void }) {
  const body: ReactNode = (
    <>
      <span aria-hidden="true" className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", notice.tier === "action" ? "bg-[color-mix(in_srgb,var(--dot-overdue)_16%,transparent)] text-(--dot-overdue)" : "bg-track text-muted")}>
        <Icon d={iconOf(notice.group)} size={16} strokeWidth={1.9} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[13.5px] leading-snug", unread ? "font-extrabold" : "font-semibold")}>{notice.title}</span>
        {notice.body && <span className="mt-0.5 block text-[13px] leading-snug text-muted">{notice.body}</span>}
      </span>
      {unread && <span aria-label="Chưa đọc" role="img" className="mt-2 size-2 shrink-0 rounded-full bg-accent" />}
    </>
  );
  const cls = "flex w-full items-start gap-3 rounded-[12px] px-2.5 py-2.5 text-left text-ink no-underline";
  if (notice.href && notice.reminder) {
    // a reminder of a task: open it, tick it, or put it off for ten minutes (up to three times)
    const { taskId, canSnooze } = notice.reminder;
    return (
      <div className="rounded-[12px] hover:bg-hover">
        <Link href={notice.href} onClick={() => onOpen(notice)} className={cn(cls, "pb-1.5")}>
          {body}
        </Link>
        <div className="flex flex-wrap gap-2 pr-2.5 pb-2.5 pl-[3.75rem]">
          <Button
            size="sm"
            className="px-3"
            onClick={() => {
              usePlan.getState().setStatus(taskId, "done");
              useNotifications.getState().markRead([notice.id]);
              useUi.getState().notify(NOTICE_COPY.taskTicked);
            }}
          >
            {NOTICE_COPY.taskDone}
          </Button>
          {canSnooze && (
            <Button
              size="sm"
              className="px-3"
              onClick={() => {
                const until = Date.now() + REMIND_SNOOZE_MIN * 60_000;
                useNotifications.getState().snooze(notice.id, until);
                const d = new Date(until);
                useUi.getState().notify(NOTICE_COPY.snoozed(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`));
              }}
            >
              {NOTICE_COPY.snooze(REMIND_SNOOZE_MIN)}
            </Button>
          )}
        </div>
      </div>
    );
  }
  if (notice.href) {
    return (
      <Link href={notice.href} onClick={() => onOpen(notice)} className={cn(cls, "hover:bg-hover")}>
        {body}
      </Link>
    );
  }
  // a notice that goes nowhere is read with a click on it (the number on the bell goes down), and the panel stays open
  return (
    <button type="button" onClick={() => onOpen(notice)} className={cn(cls, "cursor-pointer border-0 bg-transparent font-[inherit] hover:bg-hover")}>
      {body}
    </button>
  );
}

/** The content of the bell: the sum-up of today, then what needs doing, then the rest. */
export function NotificationsPanel({ bell, shares = [], onLeave }: { bell: Bell; shares?: Incoming[]; onLeave: () => void }) {
  const read = bell.read;
  const markRead = useNotifications((s) => s.markRead);
  const actions = bell.notices.filter((n) => n.tier === "action");
  const infos = bell.notices.filter((n) => n.tier === "info");

  const open = (n: Notice) => {
    markRead([n.id]);
    if (n.act === "restoreStreak") useStreak.getState().openBreakDialog();
    if (n.href || n.act) onLeave();
  };

  const section = (heading: string, items: Notice[]) =>
    items.length > 0 && (
      <section aria-label={heading} className="px-2">
        <h3 className="m-0 px-2.5 pt-2 pb-1 text-xs font-extrabold tracking-[.04em] text-muted uppercase">{heading}</h3>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {items.map((n) => (
            <li key={n.id}>
              <NoticeRow notice={n} unread={!(n.id in read)} onOpen={open} />
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <section aria-labelledby="nx-bell-h" className="flex flex-col gap-2 pb-3">
      <header className="flex items-center justify-between gap-2 px-[18px] pt-4">
        <h2 id="nx-bell-h" className="m-0 flex items-center gap-2 text-base font-extrabold">
          {NOTICE_COPY.title}
          {bell.unreadAll + shares.length > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-extrabold text-accent-ink tabular-nums">{bell.unreadAll + shares.length} mới</span>}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={bell.unreadAll === 0}
            onClick={() => markRead(bell.notices.map((n) => n.id))}
            className="min-h-9 cursor-pointer rounded-full border-0 bg-transparent px-2.5 text-[13px] font-bold text-accent hover:bg-hover disabled:cursor-default disabled:opacity-50 dark:text-focus"
          >
            {NOTICE_COPY.markAll}
          </button>
          <Link
            href="/settings"
            onClick={() => {
              useUi.getState().setSettingsTab("notify");
              onLeave();
            }}
            aria-label={NOTICE_COPY.settings}
            title={NOTICE_COPY.settings}
            className="grid size-9 place-items-center rounded-full text-muted no-underline hover:bg-hover hover:text-ink"
          >
            <Icon d="M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6" size={18} />
          </Link>
        </div>
      </header>

      <SharesSection shares={shares} onLeave={onLeave} />

      {bell.summary && <TodayCard summary={bell.summary} onLeave={onLeave} />}

      {section(NOTICE_COPY.actionHeading, actions)}
      {section(NOTICE_COPY.infoHeading, infos)}
      {bell.notices.length === 0 && shares.length === 0 && <p className="m-0 px-[18px] py-3 text-sm text-muted">{NOTICE_COPY.empty}</p>}
    </section>
  );
}
