"use client";

import { FocusTaskPicker } from "@/components/relax/focus-task-picker";
import { PomodoroTimer } from "@/components/relax/pomodoro-timer";
import { RelaxPanel } from "@/components/relax/relax-panel";
import { Stopwatch } from "@/components/relax/stopwatch";

/** "Pomodoro" panel: the task being worked on, one timer, and the stopwatch for what does not fit it. */
export function TimerPanel() {
  return (
    <RelaxPanel aria-labelledby="nx-h-tm">
      <h2 id="nx-h-tm" className="m-0 text-lg font-extrabold">
        Pomodoro
      </h2>
      <FocusTaskPicker />
      <PomodoroTimer />
      <Stopwatch />
    </RelaxPanel>
  );
}
