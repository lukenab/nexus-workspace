"use client";

import { useMemo } from "react";
import { MenuSelect } from "@/components/ui/menu-select";
import { useNowMinute } from "@/hooks/use-now";
import { chooseFocusTask, targetOf } from "@/lib/focus-target";
import { focusCandidates } from "@/lib/focus-sessions";
import { dayKey } from "@/lib/streak";
import { useFocusTask } from "@/stores/focus-task-store";
import { usePlan } from "@/stores/plan-store";

const NONE = "-";

/** "Đang làm": the task that the Pomodoro and the stopwatch count their time for. Choosing while time is counting closes the stretch for the task it was. */
export function FocusTaskPicker({ className }: { className?: string }) {
  const task = useFocusTask((s) => s.task);
  const tasks = usePlan((s) => s.tasks);
  const minute = useNowMinute();
  const options = useMemo(() => {
    const list = focusCandidates(tasks, minute ? dayKey(minute) : "").map((t) => ({ id: t.id, label: t.title.trim() || "Việc chưa đặt tên" }));
    // the one chosen stays in the list even when it was finished or put away since
    if (task && !list.some((o) => o.id === task.id)) list.unshift({ id: task.id, label: task.title });
    return [{ id: NONE, label: "Không gắn việc nào" }, ...list];
  }, [tasks, task, minute]);

  return (
    <div className={className}>
      <span className="mb-1 block text-[12.5px] font-semibold text-muted">Đang làm</span>
      <MenuSelect
        label="Việc đang làm"
        value={task?.id ?? NONE}
        options={options}
        onChange={(id) => {
          if (id === NONE) return chooseFocusTask(null);
          const t = tasks.find((x) => x.id === id);
          chooseFocusTask(t ? targetOf(t) : task);
        }}
        className="w-full"
      />
    </div>
  );
}
