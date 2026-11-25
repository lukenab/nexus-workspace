"use client";

import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { cn } from "@/lib/utils";
import type { PlanStatus } from "@/types/nexus";

type Props = {
  status: PlanStatus;
  onToggle: () => void;
  /** Accessible name, e.g. "Hoàn thành: Nộp CP3". */
  label: string;
  className?: string;
};

/**
 * Tick ring of a task: empty = Chưa bắt đầu, half filled = Đang thực hiện, filled with a check = Xong.
 * One tap flips Xong ↔ Chưa bắt đầu (the caller decides what that does). The 44px button is the hit area.
 * The state lives in `data-state` (not `data-status`, which the plan pills style).
 */
export function TaskRing({ status, onToggle, label, className }: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={status === "done"}
      aria-label={label}
      data-state={status}
      className={cn("group/ring grid size-11 shrink-0 place-items-center border-0 bg-transparent p-0", className)}
    >
      <span
        className={cn(
          "grid size-[22px] place-items-center rounded-full border-2 border-soft",
          "group-data-[state=doing]/ring:border-accent group-data-[state=doing]/ring:bg-[linear-gradient(90deg,var(--accent)_50%,transparent_50%)]",
          "group-data-[state=done]/ring:border-accent group-data-[state=done]/ring:bg-accent",
        )}
      >
        <Icon d={ICONS.check} size={12} strokeWidth={3.5} className="text-white opacity-0 group-data-[state=done]/ring:opacity-100" />
      </span>
    </button>
  );
}
