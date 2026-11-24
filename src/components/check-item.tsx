import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { cn } from "@/lib/utils";

type Props = { checked: boolean; onToggle: () => void; children: string; className?: string };

/** Checklist row: a real button with role="checkbox" (subtasks, note checklists). */
export function CheckItem({ checked, onToggle, children, className }: Props) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      data-checked={checked}
      className={cn("group flex min-h-9 items-center gap-2.5 border-0 bg-transparent p-0 text-left text-ink", className)}
    >
      <span className="grid size-[18px] shrink-0 place-items-center rounded-[5px] border-2 border-soft group-data-[checked=true]:border-accent group-data-[checked=true]:bg-accent">
        <Icon d={ICONS.check} size={11} strokeWidth={3.5} className="text-white opacity-0 group-data-[checked=true]:opacity-100" />
      </span>
      <span className="group-data-[checked=true]:line-through group-data-[checked=true]:opacity-60">{children}</span>
    </button>
  );
}
