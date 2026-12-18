"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { TIMER_ICONS } from "@/config/pomodoro";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { usePomodoroView } from "@/hooks/use-pomodoro-view";
import { useStopwatchSeconds } from "@/components/relax/stopwatch";
import { formatClock } from "@/lib/focus-sessions";
import { stopStopwatch } from "@/lib/focus-target";
import { useFocusTask } from "@/stores/focus-task-store";
import { usePomodoro } from "@/stores/pomodoro-store";
import { useUi } from "@/stores/ui-store";

/** Top-bar Pomodoro chip (every page, once the timer has been started). SPEC 6.4. */
export function PomodoroChip() {
  const hydrated = usePersistedHydrated();
  const { p, time, phaseLabel, playLabel } = usePomodoroView();
  const toggle = usePomodoro((s) => s.toggle);
  const router = useRouter();
  const task = useFocusTask((s) => s.task);
  const stopwatch = useStopwatchSeconds();

  if (!hydrated) return null;
  if (stopwatch.running) {
    return (
      <div data-phase="focus" className="inline-flex items-center rounded-pill border border-card-line bg-card">
        <button
          type="button"
          aria-label={`Bấm giờ ${formatClock(stopwatch.seconds)}${task ? `, ${task.title}` : ""}. Mở hẹn giờ`}
          title="Mở bấm giờ ở Relax"
          onClick={() => router.push("/relax")}
          className="flex min-h-11 min-w-0 items-center gap-2 border-0 bg-transparent pr-1 pl-3.5 text-sm font-bold text-ink"
        >
          <span aria-hidden="true" className="size-[9px] shrink-0 rounded-full bg-(--phase)" />
          <span className="tabular-nums">{formatClock(stopwatch.seconds)}</span>
          <span className="hidden max-w-[16ch] truncate font-semibold text-muted lg:inline">{task ? task.title : "Bấm giờ"}</span>
        </button>
        <button type="button" aria-label="Dừng bấm giờ" onClick={stopStopwatch} className="mr-0.5 grid size-10 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-hover">
          <Icon d={TIMER_ICONS.pause} size={16} strokeWidth={2} />
        </button>
      </div>
    );
  }
  if (!p.started) return null;

  return (
    <div data-phase={p.phase} className="inline-flex items-center rounded-pill border border-card-line bg-card">
      <button
        type="button"
        aria-label={`${phaseLabel}, còn ${time}. Mở hẹn giờ`}
        title="Mở hẹn giờ ở Relax"
        onClick={() => {
          // Running: Relax opens on the big clock (AppShell does the same on arrival).
          if (p.running) useUi.getState().enterFocus();
          router.push("/relax");
        }}
        className="flex min-h-11 items-center gap-2 border-0 bg-transparent pr-1 pl-3.5 text-sm font-bold text-ink"
      >
        <span aria-hidden="true" className="size-[9px] rounded-full bg-(--phase)" />
        <span className="tabular-nums">{time}</span>
        <span className="font-semibold text-muted">{phaseLabel}</span>
        {task && p.phase === "focus" && <span className="hidden max-w-[16ch] truncate font-semibold text-muted lg:inline">· {task.title}</span>}
      </button>
      <button
        type="button"
        aria-label={playLabel}
        onClick={toggle}
        className="mr-0.5 grid size-10 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-hover"
      >
        <Icon d={p.running ? TIMER_ICONS.pause : TIMER_ICONS.play} size={16} strokeWidth={2} />
      </button>
    </div>
  );
}
