"use client";

import { HabitDetail } from "@/components/habits/habit-detail";
import { TodaySection } from "@/components/habits/today-section";
import { WeekTable } from "@/components/habits/week-table";
import { HABIT_MESSAGES } from "@/config/habits";
import { useHabitsView } from "@/hooks/use-habits-view";

/** Thói quen: today's habits, the week table and the details of the selected habit. */
export function HabitsPage() {
  const { habits, todayKey } = useHabitsView();
  if (!todayKey) return null;

  if (habits.length === 0) {
    return (
      <section className="glass px-6 py-10 text-center">
        <p className="m-0 text-[15px] leading-normal text-muted">{HABIT_MESSAGES.none}</p>
      </section>
    );
  }

  return (
    <div className="flex min-w-0 flex-wrap items-start gap-4">
      <TodaySection habits={habits} todayKey={todayKey} />
      <WeekTable habits={habits} todayKey={todayKey} />
      <HabitDetail todayKey={todayKey} />
    </div>
  );
}
