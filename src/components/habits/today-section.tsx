"use client";

import type { CSSProperties } from "react";
import { HabitRing } from "@/components/habits/habit-ring";
import { Icon } from "@/components/icon";
import { HABIT_MESSAGES } from "@/config/habits";
import { ICONS } from "@/config/icons";
import { applies, isDone, progressLabel, scheduleLabel, stepOf } from "@/lib/habits";
import { useHabits } from "@/stores/habits-store";
import type { Habit } from "@/types/habits";

/** The line under a habit's name: schedule, progress of a counted habit, or "Hoàn thành". Never colored by the habit. */
function subtitle(h: Habit, dayKey: string): string {
  if (isDone(h, dayKey)) return HABIT_MESSAGES.done;
  return h.target > 0 && (h.log[dayKey] ?? 0) > 0 ? progressLabel(h, dayKey) : scheduleLabel(h);
}

/** "Giảm X" / "Tăng X"; with a step, what a tap changes: "Thêm 500 ml · Uống 2 lít nước". */
function stepLabel(up: boolean, h: Habit, name: string): string {
  const step = stepOf(h);
  if (step === 1) return up ? `Tăng ${name}` : `Giảm ${name}`;
  const amount = `${step}${h.unit ? ` ${h.unit}` : ""}`;
  return up ? HABIT_MESSAGES.stepUp(name, amount) : HABIT_MESSAGES.stepDown(name, amount);
}

function StepButton({ label, d, onClick }: { label: string; d: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-hover"
    >
      <Icon d={d} size={18} strokeWidth={2.2} />
    </button>
  );
}

function HabitCard({ habit, dayKey }: { habit: Habit; dayKey: string }) {
  const toggleDay = useHabits((s) => s.toggleDay);
  const stepValue = useHabits((s) => s.stepValue);
  const select = useHabits((s) => s.select);
  const done = isDone(habit, dayKey);
  const name = habit.name || HABIT_MESSAGES.untitled;

  return (
    <div
      data-done={done}
      // The habit's color is data: it reaches the classes below as --hc.
      style={{ "--hc": habit.color } as CSSProperties}
      className="relative flex items-center gap-2.5 rounded-[18px] border border-card-line bg-card px-3 py-2.5 transition-colors duration-300 data-[done=false]:hover:border-ink/25 data-[done=false]:hover:bg-ink/5 data-[done=true]:border-[color-mix(in_srgb,var(--hc)_53%,transparent)] data-[done=true]:bg-[color-mix(in_srgb,var(--hc)_11%,transparent)] dark:data-[done=true]:bg-[color-mix(in_srgb,var(--hc)_18%,transparent)] motion-reduce:transition-none"
    >
      <HabitRing habit={habit} dayKey={dayKey} onToggle={() => toggleDay(habit.id, dayKey)} />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => select(habit.id)}
          aria-label={`Xem chi tiết ${name}`}
          className="block min-h-7 max-w-full cursor-pointer border-0 bg-transparent p-0 text-left text-sm leading-snug font-bold text-ink after:absolute after:inset-0 after:rounded-[18px] after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-(--focus)"
        >
          {name}
        </button>
        <div className="text-[13px] text-muted">{subtitle(habit, dayKey)}</div>
      </div>
      {habit.target > 0 && (
        <div className="relative z-[1] flex items-center">
          <StepButton label={stepLabel(false, habit, name)} d={ICONS.minus} onClick={() => stepValue(habit.id, dayKey, -1)} />
          <StepButton label={stepLabel(true, habit, name)} d={ICONS.plus} onClick={() => stepValue(habit.id, dayKey, 1)} />
        </div>
      )}
    </div>
  );
}

/** "Hôm nay": the habits scheduled today as round tick buttons, with how many are done. */
export function TodaySection({ habits, todayKey }: { habits: Habit[]; todayKey: string }) {
  const today = habits.filter((h) => applies(h, todayKey));
  const done = today.filter((h) => isDone(h, todayKey)).length;

  return (
    <section aria-labelledby="nx-h-ht" className="glass min-w-0 basis-full px-[22px] pt-[18px] pb-[22px]">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="nx-h-ht" className="m-0 text-xl font-extrabold">
          Hôm nay
        </h2>
        {today.length > 0 && (
          <span className="text-sm font-bold text-muted tabular-nums" aria-label={`${done} trên ${today.length} thói quen đã xong`}>
            {done}/{today.length}
          </span>
        )}
      </div>
      {today.length === 0 ? (
        <p className="m-0 text-sm text-muted">{HABIT_MESSAGES.noneToday}</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
          {today.map((h) => (
            <HabitCard key={h.id} habit={h} dayKey={todayKey} />
          ))}
        </div>
      )}
    </section>
  );
}
