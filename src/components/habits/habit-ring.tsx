import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { HABIT_MESSAGES } from "@/config/habits";
import { isDone, valueOn } from "@/lib/habits";
import type { Habit } from "@/types/habits";

/** Circumference of the r = 20 ring. */
const CIRCUMFERENCE = 125.66;

type Props = { habit: Habit; dayKey: string; onToggle: () => void };

/**
 * The round tick button of a habit card (48px). The ring fills with the progress of a counted habit; a tick
 * habit is an empty ring that fills with the habit's color (and a tick pops in) once done. The color arrives
 * as --hc from the card.
 */
export function HabitRing({ habit, dayKey, onToggle }: Props) {
  const done = isDone(habit, dayKey);
  const counted = habit.target > 0;
  const value = valueOn(habit, dayKey);
  const fraction = done ? 1 : counted ? Math.min(1, value / habit.target) : 0;
  const name = habit.name || HABIT_MESSAGES.untitled;

  return (
    <button
      type="button"
      data-done={done}
      aria-pressed={done}
      aria-label={`${done ? "Bỏ hoàn thành" : "Hoàn thành"}: ${name}`}
      onClick={onToggle}
      className="group/ring relative z-[1] grid size-12 shrink-0 place-items-center rounded-full border-0 bg-transparent p-0"
    >
      <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" className="absolute inset-0">
        <circle
          cx="24"
          cy="24"
          r="20"
          strokeWidth="3.5"
          className="fill-transparent stroke-track transition-[fill] duration-300 group-data-[done=true]/ring:fill-(--hc) motion-reduce:transition-none"
        />
        <circle
          cx="24"
          cy="24"
          r="20"
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          // The share of the ring is data, not UI state.
          strokeDasharray={`${(fraction * CIRCUMFERENCE).toFixed(1)} ${CIRCUMFERENCE}`}
          transform="rotate(-90 24 24)"
          className="stroke-(--hc) transition-[stroke-dasharray] duration-[450ms] motion-reduce:transition-none"
        />
      </svg>
      {done && <Icon d={ICONS.check} size={22} strokeWidth={3} className="hb-pop relative text-white" />}
      {counted && !done && (
        <span aria-hidden="true" className="relative text-sm font-extrabold">
          {value}
        </span>
      )}
    </button>
  );
}
