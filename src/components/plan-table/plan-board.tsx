"use client";

import { useEffect, useMemo, useState } from "react";
import { PlanTable } from "@/components/plan-table/plan-table";
import { PlanToolbar } from "@/components/plan-table/plan-toolbar";
import { SelectionBar } from "@/components/plan-table/selection-bar";
import { QuoteEditor } from "@/components/plan-table/quote-editor";
import { TaskDialog } from "@/components/plan-table/task-dialog";
import { usePlanView } from "@/hooks/use-plan-view";
import { useUrlParam } from "@/hooks/use-url-param";
import { SELECTION_COPY } from "@/config/plan";
import { archiveManyWithUndo, deleteManyWithUndo } from "@/stores/archive-actions";
import { useUi } from "@/stores/ui-store";
import { usePlan } from "@/stores/plan-store";

/** "Kế hoạch": one flat, Notion-like task table. The open task lives in `?task=`. */
export function PlanBoard() {
  const { now, visible, counts } = usePlanView();
  const addTask = usePlan((s) => s.addTask);
  const [taskId, openTask, closeTask, swapTask] = useUrlParam("task");

  // The rows that are selected (the ones the bar under the table acts on). Only rows that are still on the screen stay selected.
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set());
  const selected = useMemo(() => new Set([...chosen].filter((id) => visible.some((t) => t.id === id))), [chosen, visible]);
  const toggleSelected = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const selectAll = (on: boolean) => setChosen(on ? new Set(visible.map((t) => t.id)) : new Set());
  const clear = () => setChosen(new Set());
  useEffect(() => {
    if (selected.size === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || (e.target as HTMLElement | null)?.closest("[role=dialog], [role=menu]")) return;
      setChosen(new Set());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected.size]);
  const ids = () => [...selected];
  const markDone = () => {
    const { tasks, setStatus } = usePlan.getState();
    const todo = ids().filter((id) => tasks.find((t) => t.id === id)?.status !== "done");
    todo.forEach((id) => setStatus(id, "done"));
    useUi.getState().notify(SELECTION_COPY.doneMany(todo.length || selected.size));
    clear();
  };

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
      <PlanTable tasks={visible} now={now} onOpen={openTask} selected={selected} onToggleSelected={toggleSelected} onSelectAll={selectAll} />
      {selected.size > 0 && (
        <SelectionBar
          count={selected.size}
          onDone={markDone}
          onArchive={() => (archiveManyWithUndo("task", ids()), clear())}
          onRemove={() => (deleteManyWithUndo("task", ids()), clear())}
          onClear={clear}
        />
      )}
      <TaskDialog taskId={taskId} now={now} onClose={closeTask} onSwitch={swapTask} />
    </section>
  );
}
