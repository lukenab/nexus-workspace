"use client";

import { PlanTable } from "@/components/plan-table/plan-table";
import { PlanToolbar } from "@/components/plan-table/plan-toolbar";
import { QuoteEditor } from "@/components/plan-table/quote-editor";
import { TaskDialog } from "@/components/plan-table/task-dialog";
import { usePlanView } from "@/hooks/use-plan-view";
import { useUrlParam } from "@/hooks/use-url-param";
import { usePlan } from "@/stores/plan-store";

/** "Kế hoạch": one flat, Notion-like task table. The open task lives in `?task=`. */
export function PlanBoard() {
  const { now, visible, counts } = usePlanView();
  const addTask = usePlan((s) => s.addTask);
  const [taskId, openTask, closeTask, swapTask] = useUrlParam("task");

  return (
    <section
      aria-labelledby="nx-h-pl"
      className="glass-dense flex max-h-[calc(100dvh-150px)] min-h-0 flex-col compact:max-h-none"
    >
      <div className="px-[22px] pt-4 pb-2.5">
        <h2 id="nx-h-pl" className="m-0 text-xl font-extrabold">
          Tất cả việc
        </h2>
        <QuoteEditor />
      </div>
      <PlanToolbar counts={counts} onNewTask={() => openTask(addTask())} />
      <PlanTable tasks={visible} now={now} onOpen={openTask} />
      <TaskDialog taskId={taskId} now={now} onClose={closeTask} onSwitch={swapTask} />
    </section>
  );
}
