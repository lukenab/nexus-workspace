"use client";

import { HabitsPanel } from "@/components/plan/habits-panel";
import { RemindersPanel } from "@/components/plan/reminders-panel";
import { TimelinePanel } from "@/components/plan/timeline-panel";
import { TaskDialog } from "@/components/plan-table/task-dialog";
import { useTodayView } from "@/hooks/use-today-view";
import { useUrlParam } from "@/hooks/use-url-param";

/**
 * "Hôm nay": a view of the plan. Reminders and the timeline read the plan store, so ticking, starring
 * or editing here changes the same tasks as Kế hoạch. A task opens in the shared dialog (`?task=`).
 */
export function TodayBoard() {
  const view = useTodayView();
  const [taskId, openTask, closeTask, swapTask] = useUrlParam("task");

  return (
    <>
      <div className="flex flex-wrap items-start gap-4">
        <RemindersPanel view={view} onOpen={openTask} />
        <div className="flex min-w-0 flex-[1.6_1_440px] flex-col gap-4">
          <TimelinePanel view={view} onOpen={openTask} />
          <HabitsPanel />
        </div>
      </div>
      <TaskDialog taskId={taskId} now={view.now} onClose={closeTask} onSwitch={swapTask} />
    </>
  );
}
