"use client";

import { ARCHIVE_COPY } from "@/config/archive";
import { PLAN_MESSAGES } from "@/config/plan";
import { archiveWithUndo } from "@/stores/archive-actions";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { PlanTask } from "@/types/nexus";

/** How long the "Hoàn tác" toast stays after a delete. */
const UNDO_MS = 6000;

/**
 * Left of the bottom of the task dialog: "Lưu trữ" (puts the task away, closes the dialog, notice with Hoàn tác) and
 * "Xóa việc" (deletes it, notice with Hoàn tác, no question first). Everything else in the dialog saves as you type.
 */
export function TaskFooter({ task, onClose }: { task: PlanTask; onClose: () => void }) {
  const notify = useUi((s) => s.notify);

  const archive = () => {
    if (archiveWithUndo("task", task.id)) onClose();
  };
  const remove = () => {
    const { removeTask, restoreTask } = usePlan.getState();
    const removed = removeTask(task.id);
    onClose();
    if (removed) notify(PLAN_MESSAGES.deleted, UNDO_MS, { label: PLAN_MESSAGES.undo, run: () => restoreTask(removed) });
  };

  return (
    <div className="-mb-2 flex flex-wrap items-center gap-1 border-t border-card-line pt-3">
      <button type="button" className="lr-ghost -ml-3.5" onClick={archive}>
        {ARCHIVE_COPY.action}
      </button>
      <button type="button" className="lr-ghost !text-danger" onClick={remove}>
        Xóa việc
      </button>
    </div>
  );
}
