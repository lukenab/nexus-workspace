"use client";

import { LiveDate } from "@/components/live-date";
import { AvatarMenu } from "@/components/shell/avatar-menu";
import { PomodoroChip } from "@/components/shell/pomodoro-chip";
import { StreakButton } from "@/components/shell/streak-button";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { Button } from "@/components/ui/button";
import { NAV_BY_ID } from "@/config/navigation";
import { useCurrentPage } from "@/hooks/use-current-page";
import { useHabitsToday } from "@/hooks/use-habits-view";
import { useTodayView } from "@/hooks/use-today-view";
import { useHabits } from "@/stores/habits-store";
import { useNotes } from "@/stores/notes-store";

export function Topbar() {
  const page = useCurrentPage();
  const { now, left } = useTodayView();
  const openNewNote = useNotes((s) => s.openNewNote);
  const addHabit = useHabits((s) => s.addHabit);
  const setHabitEditing = useHabits((s) => s.setEditing);
  const habitsToday = useHabitsToday();
  // Tasks are only created in Kế hoạch ("+ Việc mới"); here the one action is "+ Ghi chú mới" on Ghi chú.
  const isNotes = page === "note";
  // Habits are added the same way: the one action on Thói quen is "+ Thói quen mới" (a new habit, with its edit panel open).
  const isHabit = page === "habit";

  return (
    <header className="glass relative z-[5] flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-[22px] py-4">
      <div>
        <h1 className="m-0 text-[30px] leading-tight font-extrabold tracking-[-0.02em]">{NAV_BY_ID[page].label}</h1>
        <p className="mt-0.5 text-sm text-muted">
          <LiveDate format="longDate" /> ·{" "}
          {isHabit ? (
            <>
              <span className="tabular-nums">{habitsToday ? `${habitsToday.done}/${habitsToday.total}` : "…"}</span> thói quen hôm nay
            </>
          ) : (
            <>
              <span className="tabular-nums">{now ? left : "…"}</span> việc hôm nay còn lại
            </>
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {isHabit && (
          <Button
            variant="primary"
            onClick={() => {
              addHabit();
              setHabitEditing(true);
            }}
          >
            + Thói quen mới
          </Button>
        )}
        {isNotes && (
          <Button variant="primary" onClick={openNewNote}>
            + Ghi chú mới
          </Button>
        )}
        <PomodoroChip />
        <StreakButton />
        <ThemeToggle />
        <AvatarMenu />
      </div>
    </header>
  );
}
