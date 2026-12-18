"use client";

import { useMemo } from "react";
import { Icon } from "@/components/icon";
import { MenuSelect } from "@/components/ui/menu-select";
import { PLAN_ICONS } from "@/config/plan";
import { useNowMinute } from "@/hooks/use-now";
import { chooseFocusTask, targetOf } from "@/lib/focus-target";
import { focusCandidates } from "@/lib/focus-sessions";
import { dayKey } from "@/lib/streak";
import { useFocusTask } from "@/stores/focus-task-store";
import { usePlan } from "@/stores/plan-store";

/** "Đang làm": the task the Pomodoro counts its time for. Choosing while time is counting closes the stretch for the task it was. A small x lets go of the choice. */
export function FocusTaskPicker({ className }: { className?: string }) {
  const task = useFocusTask((s) => s.task);
  const tasks = usePlan((s) => s.tasks);
  const minute = useNowMinute();
  const options = useMemo(() => {
    const list = focusCandidates(tasks, minute ? dayKey(minute) : "").map((t) => ({ id: t.id, label: t.title.trim() || "Việc chưa đặt tên" }));
    // the one chosen stays in the list even when it was finished or put away since
    if (task && !list.some((o) => o.id === task.id)) list.unshift({ id: task.id, label: task.title });
    return list;
  }, [tasks, task, minute]);

  return (
    <div className={className}>
      <span className="mb-1 block text-[12.5px] font-semibold text-muted">Đang làm</span>
      {options.length === 0 ? (
        <p className="m-0 text-[13px] text-muted">Chưa có việc nào để chọn. Thêm việc ở Kế hoạch.</p>
      ) : (
        <div className="flex items-center gap-1.5">
          <MenuSelect
            label="Việc đang làm"
            value={task?.id ?? ""}
            options={options}
            placeholder="Chọn việc đang làm"
            onChange={(id) => {
              const t = tasks.find((x) => x.id === id);
              chooseFocusTask(t ? targetOf(t) : task);
            }}
            className="w-full min-w-0 flex-1"
          />
          {task && (
            <button
              type="button"
              aria-label="Bỏ chọn việc đang làm"
              title="Bỏ chọn việc"
              onClick={() => chooseFocusTask(null)}
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink"
            >
              <Icon d={PLAN_ICONS.close} size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
