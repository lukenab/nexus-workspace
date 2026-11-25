import { subProgress } from "@/lib/plan-task";
import { cn } from "@/lib/utils";
import type { SubTask } from "@/types/nexus";

/** Small "1/3" next to a task title: how many subtasks are done. Nothing when there are none. */
export function SubProgressChip({ subs, className }: { subs: SubTask[]; className?: string }) {
  const { done, total } = subProgress(subs);
  if (total === 0) return null;
  return (
    <span
      aria-label={`${done} trên ${total} nhiệm vụ con đã xong`}
      className={cn(
        "inline-flex shrink-0 items-center rounded-md bg-track px-1.5 py-px text-xs font-bold text-muted tabular-nums",
        done === total && "text-live",
        className,
      )}
    >
      <span aria-hidden="true">
        {done}/{total}
      </span>
    </span>
  );
}
