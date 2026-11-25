import { HABIT_MESSAGES, HABIT_UNDO_MS } from "@/config/habits";
import { dayLabel, isDone, valueOn } from "@/lib/habits";
import { useHabits } from "@/stores/habits-store";
import { useUi } from "@/stores/ui-store";

/**
 * Notices for editing a day of the week table. Every one carries "Hoàn tác", which writes the previous
 * value back with the same `setLog`. Only the latest notice exists (the toast is one slot), so only the
 * latest change can be undone.
 */

function announce(message: string, habitId: string, dayKey: string, prev: number) {
  useUi.getState().notify(message, HABIT_UNDO_MS, {
    label: HABIT_MESSAGES.undo,
    run: () => useHabits.getState().setLog(habitId, dayKey, prev),
  });
}

/** Ticks or unticks a day of a tick-once habit and announces it. */
export function tickDay(habitId: string, dayKey: string) {
  const habit = useHabits.getState().habits.find((h) => h.id === habitId);
  if (!habit) return;
  const prev = valueOn(habit, dayKey);
  const wasDone = isDone(habit, dayKey);
  const toastBefore = useUi.getState().toast?.id;
  useHabits.getState().toggleDay(habitId, dayKey);

  const name = habit.name || HABIT_MESSAGES.untitled;
  const label = dayLabel(dayKey);
  const mine = wasDone ? HABIT_MESSAGES.unmarked(label, name) : HABIT_MESSAGES.marked(label, name);
  // Finishing today can raise the streak, which has its own message: keep that text and add the undo button to it.
  const current = useUi.getState().toast;
  announce(current && current.id !== toastBefore ? current.message : mine, habitId, dayKey, prev);
}

/** After the count dialog closes: announces the new value if it differs from what it was on open. */
export function announceCountChange(habitId: string, dayKey: string, openedWith: number) {
  const habit = useHabits.getState().habits.find((h) => h.id === habitId);
  if (!habit) return;
  const value = valueOn(habit, dayKey);
  if (value === openedWith) return;
  const name = habit.name || HABIT_MESSAGES.untitled;
  announce(HABIT_MESSAGES.updated(dayLabel(dayKey), name, `${value}/${habit.target}`), habitId, dayKey, openedWith);
}
