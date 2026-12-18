"use client";

import { FocusTaskPicker } from "@/components/relax/focus-task-picker";
import { PomodoroTimer } from "@/components/relax/pomodoro-timer";
import { RelaxPanel } from "@/components/relax/relax-panel";

/** "Pomodoro" panel: the task being worked on, and the timer. */
export function TimerPanel() {
  return (
    <RelaxPanel aria-labelledby="nx-h-tm">
      <h2 id="nx-h-tm" className="m-0 text-lg font-extrabold">
        Pomodoro
      </h2>
      <FocusTaskPicker />
      <PomodoroTimer />
    </RelaxPanel>
  );
}
