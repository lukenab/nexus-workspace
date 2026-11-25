import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { cn } from "@/lib/utils";

/**
 * Small "expand" icon that fades in when its row/card is hovered or focused, so it is clear that
 * clicking opens the task. The parent must have the `group/open` class.
 */
export function OpenHint({ className }: { className?: string }) {
  return (
    <Icon
      d={ICONS.expand}
      size={14}
      strokeWidth={2}
      aria-hidden="true"
      className={cn(
        "shrink-0 text-muted opacity-0 transition-opacity group-focus-within/open:opacity-100 group-hover/open:opacity-100 motion-reduce:transition-none",
        className,
      )}
    />
  );
}

/** Tooltip text shared by every place that opens a task. */
export const openTitle = (title: string) => `${title}\nBấm để mở chi tiết`;
