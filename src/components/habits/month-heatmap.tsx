"use client";

import { useState, type CSSProperties } from "react";
import { NavButton } from "@/components/habits/nav-button";
import { HABIT_MESSAGES, monthLabel } from "@/config/habits";
import { WEEKDAY_LETTERS } from "@/config/streak";
import { applies, isDone, monthDoneCount, monthGrid, parts, valueOn } from "@/lib/habits";
import { cn } from "@/lib/utils";
import type { Habit } from "@/types/habits";

type DayState = "done" | "partial" | "missed" | "none";

function dayState(h: Habit, key: string, todayKey: string): DayState {
  if (key > todayKey || !applies(h, key)) return "none";
  if (isDone(h, key)) return "done";
  return valueOn(h, key) > 0 ? "partial" : "missed";
}

/**
 * Calendar of one month for the selected habit. The grid is one picture for a screen reader (a summary
 * label); the cells inside are decoration. Cannot go past the current month.
 */
export function MonthHeatmap({ habit, todayKey }: { habit: Habit; todayKey: string }) {
  const [offset, setOffset] = useState(0);
  const grid = monthGrid(todayKey, offset);
  const doneCount = monthDoneCount(habit, grid, todayKey);
  const name = habit.name || HABIT_MESSAGES.untitled;

  return (
    <div style={{ "--hc": habit.color } as CSSProperties}>
      <div className="-mt-1.5 mb-1.5 flex items-center justify-between">
        <span className="text-sm font-bold">{monthLabel(grid.month, grid.year)}</span>
        <div className="flex items-center">
          <NavButton direction="prev" label="Tháng trước" onClick={() => setOffset((o) => o - 1)} />
          <NavButton direction="next" label="Tháng sau" disabled={offset >= 0} onClick={() => setOffset((o) => Math.min(0, o + 1))} />
        </div>
      </div>
      <div role="img" aria-label={`Lịch tháng ${grid.month}: ${doneCount} ngày hoàn thành. ${name}`} className="grid grid-cols-7 gap-1.5">
        {WEEKDAY_LETTERS.map((letter) => (
          <div key={letter} aria-hidden="true" className="text-center text-xs text-muted">
            {letter}
          </div>
        ))}
        {Array.from({ length: grid.lead }, (_, i) => (
          <div key={`blank-${i}`} aria-hidden="true" />
        ))}
        {grid.keys.map((key) => {
          const state = dayState(habit, key, todayKey);
          return (
            <div
              key={key}
              aria-hidden="true"
              data-state={state}
              className={cn(
                "grid aspect-square place-items-center rounded-xl border-2 text-[13px] font-semibold tabular-nums",
                key === todayKey ? "border-ink" : "border-transparent",
                state === "done" && "bg-(--hc) text-white",
                state === "partial" && "bg-[color-mix(in_srgb,var(--hc)_33%,transparent)] text-ink",
                state === "missed" && "bg-ink/7 text-ink",
                state === "none" && "text-muted",
              )}
            >
              {parts(key).day}
            </div>
          );
        })}
      </div>
    </div>
  );
}
