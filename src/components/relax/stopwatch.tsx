"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { TIMER_ICONS } from "@/config/pomodoro";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useSecond } from "@/hooks/use-second";
import { formatClock } from "@/lib/focus-sessions";
import { startStopwatch, stopStopwatch, stopwatchRunning } from "@/lib/focus-target";
import { useFocusLog } from "@/stores/focus-store";
import { useFocusTask } from "@/stores/focus-task-store";

/** Seconds the stopwatch has counted in the stretch that is open (0 when it is not running). */
export function useStopwatchSeconds(): { running: boolean; seconds: number } {
  const openSince = useFocusLog((s) => s.openSince);
  const manual = useFocusTask((s) => s.manual);
  const running = stopwatchRunning(openSince, manual);
  const now = useSecond(running);
  return { running, seconds: running && openSince !== null && now ? Math.max(0, Math.floor((now - openSince) / 1000)) : 0 };
}

/** "Bấm giờ": counts up for work that does not fit a Pomodoro; what it counts is kept as a session of the task chosen above. */
export function Stopwatch() {
  const hydrated = usePersistedHydrated();
  const { running, seconds } = useStopwatchSeconds();
  if (!hydrated) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-card-line pt-3">
      <div className="min-w-0">
        <h3 className="m-0 text-sm font-extrabold">Bấm giờ</h3>
        <p className="m-0 text-[12.5px] text-muted">Cho việc không hợp nhịp Pomodoro. Chỉ một đồng hồ chạy một lúc.</p>
      </div>
      <span role="timer" aria-live="off" className="ml-auto text-2xl tracking-[-0.02em] tabular-nums">
        {formatClock(seconds)}
      </span>
      <Button onClick={() => (running ? stopStopwatch() : startStopwatch())} variant={running ? "secondary" : "primary"} className="px-4">
        <Icon d={running ? TIMER_ICONS.pause : TIMER_ICONS.play} size={16} strokeWidth={2} />
        {running ? "Dừng" : "Bắt đầu"}
      </Button>
    </div>
  );
}
