"use client";

import { live } from "@/lib/archive";
import { useState, type CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { CountDialog } from "@/components/habits/count-dialog";
import { announceCountChange, tickDay } from "@/components/habits/habit-feedback";
import { NavButton } from "@/components/habits/nav-button";
import { HABIT_MESSAGES } from "@/config/habits";
import { ICONS } from "@/config/icons";
import { WEEKDAY_LETTERS } from "@/config/streak";
import { amountOf, applies, isDone, mondayOf, parts, scheduleLabel, totalTarget, valueOn, weekKeys, weekRangeLabel, weekStats } from "@/lib/habits";
import { cn } from "@/lib/utils";
import { useHabits } from "@/stores/habits-store";
import type { Habit } from "@/types/habits";

/**
 * Name | 7 days | done count. The days share the free width with the name (so nothing is left empty between them),
 * never narrower than a 44px touch target; the table needs at least 570px and scrolls inside its panel below that. The header row has the same 9 real cells, so the columns line up.
 */
const GRID = "grid grid-cols-[minmax(180px,2.2fr)_repeat(7,minmax(44px,1fr))_48px] items-center gap-x-1";

type CellState = "done" | "partial" | "empty" | "future" | "off";

function cellState(h: Habit, key: string, todayKey: string): CellState {
  if (!applies(h, key)) return "off";
  if (key > todayKey) return "future";
  if (isDone(h, key)) return "done";
  return valueOn(h, key) > 0 ? "partial" : "empty";
}

/** What a screen reader hears for a day cell, e.g. "T3 18/11, Đọc sách: đã xong". */
function cellLabel(h: Habit, key: string, index: number, state: CellState): string {
  const { day, month } = parts(key);
  const status = {
    done: "đã xong",
    partial: `đang làm ${amountOf(h, valueOn(h, key))}/${totalTarget(h)}`,
    empty: "chưa làm",
    future: "chưa tới",
    off: "không áp dụng",
  }[state];
  return `${WEEKDAY_LETTERS[index]} ${day}/${month}, ${h.name || HABIT_MESSAGES.untitled}: ${status}`;
}

type CountTarget = { open: boolean; habitId: string; dayKey: string; openedWith: number };

function DayCell({
  habit,
  dayKey,
  index,
  todayKey,
  onCount,
}: {
  habit: Habit;
  dayKey: string;
  index: number;
  todayKey: string;
  onCount: (habit: Habit, dayKey: string) => void;
}) {
  const counted = habit.target > 0;
  const state = cellState(habit, dayKey, todayKey);
  const inert = state === "off" || state === "future";

  return (
    <div role="cell" className="grid place-items-center">
      <button
        type="button"
        data-state={state}
        disabled={inert}
        // A tick habit flips on press; a counted one opens the dialog where the amount is typed.
        aria-pressed={inert || counted ? undefined : state === "done"}
        aria-haspopup={counted && !inert ? "dialog" : undefined}
        aria-label={cellLabel(habit, dayKey, index, state)}
        onClick={() => (counted ? onCount(habit, dayKey) : tickDay(habit.id, dayKey))}
        className="group/cell relative z-[1] grid size-11 place-items-center rounded-full border-0 bg-transparent p-0 enabled:hover:bg-hover"
      >
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-full border-2 border-ink/30 text-xs font-bold text-muted transition-[background-color,border-color] duration-[250ms] group-data-[state=done]/cell:border-(--hc) group-data-[state=done]/cell:bg-(--hc) group-data-[state=future]/cell:border-track group-data-[state=off]/cell:border-transparent group-data-[state=partial]/cell:border-(--hc) group-data-[state=partial]/cell:bg-[color-mix(in_srgb,var(--hc)_20%,transparent)] group-data-[state=partial]/cell:text-ink motion-reduce:transition-none"
        >
          {state === "done" && <Icon d={ICONS.check} size={14} strokeWidth={3.2} className="hb-pop text-white" />}
          {state === "partial" && valueOn(habit, dayKey)}
          {state === "off" && "–"}
        </span>
      </button>
    </div>
  );
}

function HabitRow({
  habit,
  todayKey,
  mondayKey,
  onCount,
}: {
  habit: Habit;
  todayKey: string;
  mondayKey: string;
  onCount: (habit: Habit, dayKey: string) => void;
}) {
  const select = useHabits((s) => s.select);
  const selected = useHabits((s) => (s.selectedId || live(s.habits)[0]?.id) === habit.id);
  const { done, total } = weekStats(habit, mondayKey, todayKey);
  const name = habit.name || HABIT_MESSAGES.untitled;

  return (
    <div
      role="row"
      data-selected={selected}
      style={{ "--hc": habit.color } as CSSProperties}
      className={cn(
        GRID,
        "relative min-h-16 rounded-xl border-t border-card-line py-1 transition-colors hover:bg-ink/5 data-[selected=true]:bg-accent/10 motion-reduce:transition-none",
      )}
    >
      <div role="rowheader" className="flex min-w-0 items-center gap-2.5 pl-1.5">
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-(--hc)" />
        {/* The button's ::after covers the whole row, so hovering or clicking anywhere on it (outside the day cells) selects the habit. */}
        <button
          type="button"
          onClick={() => select(habit.id)}
          aria-label={`Xem chi tiết ${name}`}
          aria-current={selected ? "true" : undefined}
          className="min-h-11 min-w-0 flex-1 cursor-pointer border-0 bg-transparent px-2 text-left text-ink after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-(--focus)"
        >
          <span className="line-clamp-2 block text-sm leading-snug font-bold break-words">{name}</span>
          <span className="block truncate text-xs text-muted">{scheduleLabel(habit)}</span>
          {/* Week progress at a glance; the exact count is the last column. */}
          <span aria-hidden="true" className="mt-1.5 block h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-track">
            {/* width is data, not UI state */}
            <span className="block h-full rounded-full bg-(--hc)" style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
          </span>
        </button>
      </div>
      {weekKeys(mondayKey).map((key, i) => (
        <DayCell key={key} habit={habit} dayKey={key} index={i} todayKey={todayKey} onCount={onCount} />
      ))}
      <div role="cell" className="pr-1.5 text-right text-sm font-extrabold tabular-nums">
        {done}/{total}
      </div>
    </div>
  );
}

/** "Bảng tuần": every habit by day for one week; tick or untick a day in place. Cannot go past this week. */
export function WeekTable({ habits, todayKey }: { habits: Habit[]; todayKey: string }) {
  const [offset, setOffset] = useState(0);
  // The count dialog stays mounted once used so it can animate out and give the focus back to its cell.
  const [count, setCount] = useState<CountTarget | null>(null);
  const mondayKey = mondayOf(todayKey, offset);

  const openCount = (habit: Habit, dayKey: string) => setCount({ open: true, habitId: habit.id, dayKey, openedWith: valueOn(habit, dayKey) });
  const changeCount = (open: boolean) => {
    if (open || !count) return;
    announceCountChange(count.habitId, count.dayKey, count.openedWith);
    setCount({ ...count, open: false });
  };

  return (
    <section aria-labelledby="nx-h-hw" className="glass min-w-0 flex-[1.7_1_620px] px-[22px] pt-[18px] pb-3.5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="nx-h-hw" className="m-0 text-xl font-extrabold">
          Bảng tuần
        </h2>
        <div className="flex items-center gap-0.5">
          <NavButton direction="prev" label="Tuần trước" onClick={() => setOffset((o) => o - 1)} />
          <span className="min-w-24 text-center text-sm font-bold">{offset === 0 ? "Tuần này" : weekRangeLabel(mondayKey)}</span>
          <NavButton direction="next" label="Tuần sau" disabled={offset >= 0} onClick={() => setOffset((o) => Math.min(0, o + 1))} />
        </div>
      </div>
      <div className="nx-scroll overflow-x-auto">
        <div role="table" aria-label="Thói quen theo tuần" className="min-w-[570px]">
          <div role="rowgroup">
            <div role="row" className={cn(GRID, "py-1")}>
              <div role="columnheader">
                <span className="sr-only">Thói quen</span>
              </div>
              {weekKeys(mondayKey).map((key, i) => {
                const today = key === todayKey;
                return (
                  <div
                    key={key}
                    role="columnheader"
                    className={cn("flex flex-col items-center gap-px text-xs leading-[15px]", today ? "font-extrabold text-accent" : "font-semibold text-muted")}
                  >
                    <span>{WEEKDAY_LETTERS[i]}</span>
                    <span>{parts(key).day}</span>
                  </div>
                );
              })}
              <div role="columnheader">
                <span className="sr-only">Số ngày hoàn thành</span>
              </div>
            </div>
          </div>
          <div role="rowgroup">
            {habits.map((h) => (
              <HabitRow key={h.id} habit={h} todayKey={todayKey} mondayKey={mondayKey} onCount={openCount} />
            ))}
          </div>
        </div>
      </div>
      {count && <CountDialog open={count.open} habitId={count.habitId} dayKey={count.dayKey} onOpenChange={changeCount} />}
    </section>
  );
}
