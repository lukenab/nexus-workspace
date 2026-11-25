"use client";

import { usePathname } from "next/navigation";
import type { RefObject } from "react";
import { Icon } from "@/components/icon";
import { TaskRing } from "@/components/plan-table/task-ring";
import { DialogCloseButton } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ICONS } from "@/config/icons";
import { PLAN_MESSAGES } from "@/config/plan";
import { hrefWithParam } from "@/hooks/use-url-param";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { PlanTask } from "@/types/nexus";

/** How long the "Hoàn tác" toast stays after a delete. */
const UNDO_MS = 6000;

type Props = {
  task: PlanTask;
  titleRef: RefObject<HTMLInputElement | null>;
  onClose: () => void;
  /** Show another task in this dialog (used after duplicating). */
  onSwitch?: (id: string) => void;
};

/** Tick ring + title, then star, the ⋯ menu (duplicate, copy link, delete) and close. */
export function TaskHeader({ task, titleRef, onClose, onSwitch }: Props) {
  const pathname = usePathname();
  const { updateTask, toggleDone, toggleStar, duplicateTask, removeTask, restoreTask } = usePlan.getState();
  const notify = useUi((s) => s.notify);
  const done = task.status === "done";
  const name = task.title || "việc";

  const duplicate = () => {
    const id = duplicateTask(task.id);
    if (!id) return;
    notify(PLAN_MESSAGES.duplicated);
    onSwitch?.(id);
  };

  const copyLink = () => {
    const url = new URL(hrefWithParam(pathname, "task", task.id), window.location.origin).href;
    navigator.clipboard.writeText(url).then(
      () => notify(PLAN_MESSAGES.linkCopied),
      () => notify(PLAN_MESSAGES.linkFailed),
    );
  };

  // Deleting is one click away in the menu, so it is undoable instead of asking first.
  const remove = () => {
    const removed = removeTask(task.id);
    onClose();
    if (removed) notify(PLAN_MESSAGES.deleted, UNDO_MS, { label: PLAN_MESSAGES.undo, run: () => restoreTask(removed) });
  };

  const iconButton =
    "grid size-10 shrink-0 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-track";

  return (
    <div className="flex items-start gap-1.5">
      <TaskRing status={task.status} onToggle={() => toggleDone(task.id)} label={`${done ? "Bỏ hoàn thành" : "Hoàn thành"}: ${name}`} className="-ml-2.5" />
      <label htmlFor="nx-tm-title" className="sr-only">
        Tên việc
      </label>
      <input
        id="nx-tm-title"
        ref={titleRef}
        value={task.title}
        placeholder="Tên việc"
        onChange={(e) => updateTask(task.id, { title: e.target.value })}
        className="min-w-0 flex-auto border-0 border-b-2 border-transparent bg-transparent py-1.5 text-[28px] leading-tight font-extrabold tracking-[-0.01em] text-ink focus-visible:border-focus focus-visible:outline-none"
      />
      <button
        type="button"
        data-star={task.star}
        aria-pressed={task.star}
        aria-label={task.star ? "Bỏ đánh dấu quan trọng" : "Đánh dấu quan trọng"}
        onClick={() => toggleStar(task.id)}
        className={`group ${iconButton} mt-0.5`}
      >
        <Icon
          d={ICONS.star}
          size={19}
          strokeWidth={1.8}
          className="fill-none text-soft group-data-[star=true]:fill-star group-data-[star=true]:text-star-line"
        />
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Thao tác khác" className={`${iconButton} mt-0.5`}>
          <Icon d={ICONS.more} size={20} strokeWidth={3} />
        </DropdownMenuTrigger>
        <DropdownMenuContent aria-label="Thao tác với việc" align="end">
          <DropdownMenuItem onClick={duplicate}>Nhân bản việc</DropdownMenuItem>
          <DropdownMenuItem onClick={copyLink}>Sao chép liên kết</DropdownMenuItem>
          <DropdownMenuItem variant="danger" onClick={remove}>
            Xóa việc
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DialogCloseButton className="mt-0.5" />
    </div>
  );
}
