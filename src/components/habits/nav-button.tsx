import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";

type Props = { direction: "prev" | "next"; label: string; disabled?: boolean; onClick: () => void };

/** ‹ / › button (44px) for the week and month pickers. Dimmed and inert when it cannot go further. */
export function NavButton({ direction, label, disabled, onClick }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-hover disabled:pointer-events-none disabled:opacity-35"
    >
      <Icon d={direction === "prev" ? ICONS.chevronLeft : ICONS.chevronRight} size={18} strokeWidth={2} />
    </button>
  );
}
