"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { HabitEditor } from "@/components/habits/habit-editor";
import { MonthHeatmap } from "@/components/habits/month-heatmap";
import { Button } from "@/components/ui/button";
import { HABIT_MESSAGES } from "@/config/habits";
import { bestStreak, currentStreak, rate30 } from "@/lib/habits";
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
      {/* The content keeps a comfortable width (left aligned) instead of stretching across a wide panel. */}
      <div className="max-w-[900px]">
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
        {/* Wide: the numbers (and the edit panel) on the left, the calendar on the right. Narrow: one column. */}
        <div className="grid items-start gap-x-8 gap-y-5 min-[900px]:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid grid-cols-3 gap-2.5">
              {stats.map((s) => (
                <div key={s.label} className="rounded-2xl border border-card-line bg-card px-3.5 py-3">
                  <div className="text-xs text-muted">{s.label}</div>
                  <div className="mt-0.5 text-xl font-extrabold tabular-nums">{s.value}</div>
                </div>
              ))}
            </div>
            {editing && <HabitEditor key={habit.id} habit={habit} />}
          </div>
          <div className="min-w-0">
            <MonthHeatmap key={habit.id} habit={habit} todayKey={todayKey} />
          </div>
        </div>
      </div>
    </section>
  );
}
