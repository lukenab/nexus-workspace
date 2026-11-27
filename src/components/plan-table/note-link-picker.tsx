"use client";

import { Icon } from "@/components/icon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ICONS } from "@/config/icons";
import type { Note } from "@/types/nexus";

type Props = {
  /** The notes that can still be linked to this task. */
  notes: Note[];
  onPick: (noteId: string) => void;
};

/** "+ Liên kết ghi chú…": a rounded menu of the notes that are not linked yet (it scrolls when there are many), in place of the browser's own list box. */
export function NoteLinkPicker({ notes, onPick }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Liên kết ghi chú"
        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-card-line bg-card px-3 text-sm text-ink hover:bg-hover data-popup-open:bg-hover"
      >
        + Liên kết ghi chú…
        <Icon d={ICONS.chevron} size={13} className="text-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="Ghi chú có thể liên kết" align="start" className="max-h-[min(320px,50dvh)] min-w-[260px] max-w-[min(380px,calc(100vw-48px))] overflow-y-auto">
        {notes.length === 0 ? (
          <div className="px-3 py-2.5 text-sm text-muted">Không còn ghi chú nào để liên kết.</div>
        ) : (
          notes.map((n) => (
            <DropdownMenuItem key={n.id} onClick={() => onPick(n.id)} title={n.title}>
              <span className="truncate">{n.title || "Chưa đặt tên"}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
