"use client";

import { LiveDate } from "@/components/live-date";
import { AvatarMenu } from "@/components/shell/avatar-menu";
import { NotificationsButton } from "@/components/shell/notifications-button";
import { PomodoroChip } from "@/components/shell/pomodoro-chip";
import { StreakButton } from "@/components/shell/streak-button";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { Button } from "@/components/ui/button";
import { ADMIN_COPY } from "@/config/admin";
import { ARCHIVE_COPY } from "@/config/archive";
import { FEEDBACK_COPY } from "@/config/feedback";
import { NAV_BY_ID } from "@/config/navigation";
import { useArchivedCount } from "@/hooks/use-archive-view";
import { useCurrentPage } from "@/hooks/use-current-page";
import { useHabitsToday } from "@/hooks/use-habits-view";
import { useTodayView } from "@/hooks/use-today-view";
import { useHabits } from "@/stores/habits-store";

export function Topbar() {
  const page = useCurrentPage();
  const { now, left } = useTodayView();
  const startNewHabit = useHabits((s) => s.startNewHabit);
  const habitsToday = useHabitsToday();
  // Tasks are only created in Kế hoạch ("+ Việc mới"). On Ghi chú the top bar has no add button: "+ Ghi chú mới" sits in the
  // note list itself. On Thói quen the one action is "+ Thói quen mới" (a new habit, with its edit panel open).
  const isHabit = page === "habit";
  // Lưu trữ has no add button either; its line says how many items are put away.
  const isArchive = page === "archive";
  const archived = useArchivedCount();
  const isReview = page === "review";
  const isAdmin = page === "admin";
  const isFeedback = page === "feedback";

  return (
    <header className="glass relative z-[5] flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-[22px] py-4">
      <div>
        <h1 className="m-0 text-[30px] leading-tight font-extrabold tracking-[-0.02em]">{NAV_BY_ID[page].label}</h1>
        <p className="mt-0.5 text-sm text-muted">
          <LiveDate format="longDate" /> ·{" "}
          {isReview ? (
            "Việc, thói quen, ôn tập và tập trung của bạn"
          ) : isAdmin ? (
            ADMIN_COPY.subtitle
          ) : isFeedback ? (
            FEEDBACK_COPY.pageSubtitle
          ) : isArchive ? (
            <span className="tabular-nums">{archived === null ? "…" : ARCHIVE_COPY.count(archived)}</span>
          ) : isHabit ? (
            <>
              <span className="tabular-nums">{habitsToday ? `${habitsToday.done}/${habitsToday.total}` : "…"}</span> thói quen hôm nay
            </>
          ) : (
            <>
              <span className="tabular-nums">{now ? left : "…"}</span> việc còn lại hôm nay
            </>
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {isHabit && (
          <Button
            variant="primary"
            onClick={startNewHabit}
          >
            + Thói quen mới
          </Button>
        )}
        <PomodoroChip />
        <StreakButton />
        <NotificationsButton />
        <ThemeToggle />
        <AvatarMenu />
      </div>
    </header>
  );
}
