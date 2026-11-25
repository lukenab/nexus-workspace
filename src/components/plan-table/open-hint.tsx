import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { cn } from "@/lib/utils";

/**
 * "Expand" button look that fades in when its row/card is hovered or focused, so it is clear that
 * clicking opens the task, and gets its own hover background when the pointer is on it.
 * It is decorative: the click goes to the surrounding control (the parent must have `group/open`).
 */
export function OpenHint({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-md text-muted opacity-0 transition-[opacity,background-color,color] hover:bg-track hover:text-ink group-focus-within/open:opacity-100 group-hover/open:opacity-100 motion-reduce:transition-none",
        className,
      )}
    >
      <Icon d={ICONS.expand} size={15} strokeWidth={2} />
    </span>
  );
}

/** Tooltip text shared by every place that opens a task. */
export const openTitle = (title: string) => `${title}
Bấm để mở chi tiết`;
