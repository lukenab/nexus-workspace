"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { HabitEditor } from "@/components/habits/habit-editor";
import { MonthHeatmap } from "@/components/habits/month-heatmap";
import { Button } from "@/components/ui/button";
import { HABIT_MESSAGES } from "@/config/habits";
import { bestStreak, currentStreak, rate30 } from "@/lib/habits";
import { cn } from "@/lib/utils";
import { selectSelectedHabit, useHabits } from "@/stores/habits-store";

/** "Chi tiết": streak numbers, the month calendar and (with "Sửa") the edit panel of the selected habit. */
export function HabitDetail({ todayKey }: { todayKey: string }) {
  const habit = useHabits(selectSelectedHabit);
  const editing = useHabits((s) => s.editing);
  const setEditing = useHabits((s) => s.setEditing);
  const section = useRef<HTMLElement>(null);

  // Opening the editor (e.g. from "+ Thói quen mới" in the top bar) brings the panel into view.
  useEffect(() => {
    if (!editing) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [editing]);

  if (!habit) return null;
  const name = habit.name || HABIT_MESSAGES.untitled;
  const stats = [
    { label: "Chuỗi hiện tại", value: `${currentStreak(habit, todayKey)} ngày` },
    { label: "Dài nhất", value: `${bestStreak(habit, todayKey)} ngày` },
    { label: "30 ngày qua", value: `${rate30(habit, todayKey)}%` },
  ];

  return (
    <section ref={section} aria-labelledby="nx-h-hd" style={{ "--hc": habit.color } as CSSProperties} className="glass px-[22px] pt-[18px] pb-[22px]">
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden="true" className="size-3 shrink-0 rounded-full bg-(--hc)" />
          <h2 id="nx-h-hd" className="m-0 truncate text-xl font-extrabold">
            {name}
          </h2>
        </div>
        <Button variant="segment" aria-pressed={editing} onClick={() => setEditing(!editing)} className="px-[18px]">
          {editing ? "Xong" : "Sửa"}
        </Button>
      </div>
      {/* Wide: two equal halves, the numbers (and the edit panel) on the left and a calendar of a comfortable size, centered, on the right.
          Narrow: one column. The three number cards stretch to the calendar's height while the editor is closed. */}
      <div className="grid items-stretch gap-x-8 gap-y-5 min-[900px]:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <div className={cn("grid gap-2.5", !editing && "flex-1 min-[900px]:grid-rows-3")}>
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col justify-center gap-0.5 rounded-2xl border border-card-line bg-card px-5 py-3">
                <div className="text-sm text-muted">{s.label}</div>
                <div className="text-3xl font-extrabold tabular-nums">{s.value}</div>
              </div>
            ))}
          </div>
          {editing && <HabitEditor key={habit.id} habit={habit} />}
        </div>
        <div className="mx-auto w-full min-w-0 max-w-[420px]">
          <MonthHeatmap key={habit.id} habit={habit} todayKey={todayKey} />
        </div>
      </div>
    </section>
  );
}
