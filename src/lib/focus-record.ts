import { MIN_SESSION_SEC } from "@/lib/focus-sessions";
import { useFocusSessions } from "@/stores/focus-sessions-store";
import { useFocusTask } from "@/stores/focus-task-store";

/**
 * A stretch of focus has ended (a pause, a reset, the end of a phase, the stopwatch stopped): it is kept as a session, for the task chosen now and as
 * the Pomodoro's or the stopwatch's. One shorter than `MIN_SESSION_SEC` is not kept (the minutes of the day still count it, stores/focus-store.ts).
 */
export function recordFocusSession(stretch: { startedAtMs: number; seconds: number; day: string }): void {
  const seconds = Math.round(stretch.seconds);
  if (seconds < MIN_SESSION_SEC) return;
  const { task, manual } = useFocusTask.getState();
  useFocusSessions.getState().add({
    id: crypto.randomUUID(),
    taskId: task?.id ?? null,
    title: (task?.title ?? "").slice(0, 200),
    subjectId: task?.subjectId ?? null,
    kind: manual ? "manual" : "pomodoro",
    startedAt: new Date(stretch.startedAtMs).toISOString(),
    seconds: Math.min(14_400, seconds),
    day: stretch.day,
  });
}
