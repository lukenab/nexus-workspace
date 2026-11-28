"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { ICONS } from "@/config/icons";
import { PLAN_ICONS, SELECTION_COPY } from "@/config/plan";

type Props = { count: number; onDone: () => void; onArchive: () => void; onRemove: () => void; onClear: () => void };

/**
 * What can be done to the rows that are selected, in a bar under the table (the pattern of Jira's list): how many are selected, mark them
 * done, put them away, delete them, or let go of the selection. Esc also lets go. Deleting and archiving give one notice with "Hoàn tác".
 */
export function SelectionBar({ count, onDone, onArchive, onRemove, onClear }: Props) {
  return (
    <div role="toolbar" aria-label={SELECTION_COPY.label} className="sticky bottom-[var(--bottom-nav-h,0px)] z-[4] flex flex-wrap items-center gap-2 border-t border-card-line bg-menu px-4 py-2.5 shadow-[0_-8px_24px_rgba(0,0,0,.08)]">
      <span role="status" className="mr-auto text-sm font-bold tabular-nums">
        {SELECTION_COPY.count(count)}
      </span>
      <Button size="sm" onClick={onDone} className="gap-1.5">
        <Icon d={ICONS.check} size={14} strokeWidth={2.6} />
        {SELECTION_COPY.done}
      </Button>
      <Button size="sm" onClick={onArchive}>
        {SELECTION_COPY.archive}
      </Button>
      <Button size="sm" variant="danger" onClick={onRemove}>
        {SELECTION_COPY.remove}
      </Button>
      <button type="button" onClick={onClear} aria-label={SELECTION_COPY.clear} title={SELECTION_COPY.clear} className="grid size-9 place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink">
        <Icon d={PLAN_ICONS.close} size={14} />
      </button>
    </div>
  );
}
