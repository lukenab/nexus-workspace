import { useFocusLog } from "@/stores/focus-store";
import { useFocusTask } from "@/stores/focus-task-store";
import { usePomodoro } from "@/stores/pomodoro-store";
import type { FocusTarget, PlanTask } from "@/types/nexus";

/** What a task is called in the record of focus: its id, title and subject as they are now. */
export const targetOf = (task: Pick<PlanTask, "id" | "title" | "subjectId">): FocusTarget => ({ id: task.id, title: task.title.trim() || "Việc chưa đặt tên", subjectId: task.subjectId });

/**
 * Chooses the task the timer and the stopwatch work on. When time is being counted the stretch so far is closed for the task it was and a new one opens for
 * this one, so each task gets exactly its own minutes.
 */
export function chooseFocusTask(task: FocusTarget | null): void {
  const log = useFocusLog.getState();
  const now = Date.now();
  const counting = log.openSince !== null;
  if (counting) log.stop(now);
  useFocusTask.getState().setTask(task);
  if (counting) log.start(now);
}

/** True while the stopwatch (not the Pomodoro) is counting. */
export const stopwatchRunning = (openSince: number | null, manual: boolean): boolean => manual && openSince !== null;

/** Starts the stopwatch (on `task`, or on the one chosen). The Pomodoro, if it runs, is paused first: only one thing counts at a time. */
export function startStopwatch(task?: FocusTarget | null): void {
  const pomodoro = usePomodoro.getState();
  if (pomodoro.running) pomodoro.toggle();
  if (task !== undefined) useFocusTask.getState().setTask(task);
  const { manual } = useFocusTask.getState();
  const log = useFocusLog.getState();
  if (manual && log.openSince !== null) return;
  useFocusTask.getState().setManual(true);
  log.start(Date.now());
}

/** Stops the stopwatch: what it counted is kept as a session of the task. */
export function stopStopwatch(): void {
  const log = useFocusLog.getState();
  if (useFocusTask.getState().manual) log.stop(Date.now());
  useFocusTask.getState().setManual(false);
}

/** Starts the Pomodoro on `task` (the stopwatch, if it runs, is stopped first). A Pomodoro that already runs on it is left as it is. */
export function startPomodoroOn(task: FocusTarget | null): void {
  stopStopwatch();
  chooseFocusTask(task);
  const pomodoro = usePomodoro.getState();
  if (!pomodoro.running) pomodoro.toggle();
}
