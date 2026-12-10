"use client";

import type { CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { HABIT_MESSAGES, MAX_LEVEL_BUTTONS } from "@/config/habits";
import { ICONS } from "@/config/icons";
import { amountOf, dayLabel, stepOf, totalTarget, valueOn } from "@/lib/habits";
import { cn } from "@/lib/utils";
import { useHabits } from "@/stores/habits-store";

type Props = {
  open: boolean;
  habitId: string;
  dayKey: string;
  /** Closing (Xong, Esc or the dark backdrop) applies what is there; the parent announces a change. */
  onOpenChange: (open: boolean) => void;
};

const ROUND = "grid size-12 place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover disabled:pointer-events-none disabled:opacity-35";

/**
 * Enter how much of a counted habit was done on a day of the week table. Each − / + is saved as it is
 * pressed (there is no "Lưu"); the value is kept between 0 and twice the target.
 */
export function CountDialog({ open, habitId, dayKey, onOpenChange }: Props) {
  const habit = useHabits((s) => s.habits.find((h) => h.id === habitId));
  const stepValue = useHabits((s) => s.stepValue);
  const setLog = useHabits((s) => s.setLog);
  if (!habit) return null;

  const value = valueOn(habit, dayKey);
  const max = habit.target * 2;
  const name = habit.name || HABIT_MESSAGES.untitled;
  const step = stepOf(habit);
  const unit = habit.unit ? ` ${habit.unit}` : "";
  // a habit with a step (500 ml a tap) also has a button for each level it can be set to at once: 500 ml, 1000 ml…
  const levels = step > 1 && habit.target <= MAX_LEVEL_BUTTONS ? Array.from({ length: habit.target }, (_, i) => i + 1) : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby="nx-hc-sub" className="w-[min(380px,calc(100%-48px))] p-6">
        <DialogTitle className="m-0 flex items-center gap-2.5 text-lg font-extrabold">
          <span aria-hidden="true" style={{ "--hc": habit.color } as CSSProperties} className="size-3 shrink-0 rounded-full bg-(--hc)" />
          <span className="min-w-0 truncate">{name}</span>
        </DialogTitle>
        <p id="nx-hc-sub" className="m-0 mt-1 text-sm text-muted">
          {dayLabel(dayKey)} · mục tiêu {totalTarget(habit)}
          {unit}
        </p>

        <div className="my-6 flex items-center justify-center gap-5">
          <button type="button" aria-label={step > 1 ? `Bớt ${step}${unit}` : "Giảm một"} disabled={value <= 0} onClick={() => stepValue(habit.id, dayKey, -1)} className={ROUND}>
            <Icon d={ICONS.minus} size={20} strokeWidth={2.2} />
          </button>
          <output aria-live="polite" className={cn("min-w-24 text-center text-5xl leading-none font-extrabold tabular-nums")}>
            {amountOf(habit, value)}
          </output>
          <button type="button" aria-label={step > 1 ? `Thêm ${step}${unit}` : "Tăng một"} disabled={value >= max} onClick={() => stepValue(habit.id, dayKey, 1)} className={ROUND}>
            <Icon d={ICONS.plus} size={20} strokeWidth={2.2} />
          </button>
        </div>

        {levels.length > 0 && (
          <div role="group" aria-label={HABIT_MESSAGES.levels} className="mb-3 flex flex-wrap justify-center gap-2">
            {levels.map((k) => (
              <Button key={k} variant="segment" aria-pressed={value === k} onClick={() => setLog(habit.id, dayKey, value === k ? 0 : k)} className="text-[13px] font-bold tabular-nums">
                {k * step}
              </Button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => setLog(habit.id, dayKey, habit.target)}>Đủ mục tiêu ({totalTarget(habit)})</Button>
          <Button onClick={() => setLog(habit.id, dayKey, 0)}>Xóa</Button>
        </div>
        <DialogClose className={cn(buttonVariants({ variant: "primary" }), "mt-5 w-full")}>Xong</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
