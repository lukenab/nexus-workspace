"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubTrigger } from "@/components/ui/dropdown-menu";
import { ARCHIVE_COPY } from "@/config/archive";
import { ICONS } from "@/config/icons";
import { NOTE_ICONS, TOOLBAR_COPY } from "@/config/notes";
import { SHARE_COPY } from "@/config/shares";
import { categoryOf } from "@/lib/notes";
import { archiveWithUndo, deleteWithUndo } from "@/stores/archive-actions";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";
import type { Note } from "@/types/nexus";

/**
 * What a note's "⋯" menu holds, the same in the note itself and in the list: move to another category, send (the owner only: `onSend`), put away and delete.
 * `onGone` runs after the note was put away or deleted (the note itself goes back to the list). `before` is whatever the place adds above, e.g. pinning in the list.
 */
export function NoteMenuItems({ note, onSend, onGone, before }: { note: Note; onSend?: () => void; onGone?: () => void; before?: ReactNode }) {
  const categories = useNotes((s) => s.categories);
  const updateNote = useNotes((s) => s.updateNote);
  const notify = useUi((s) => s.notify);
  const cat = categoryOf(categories, note.cat);
  return (
    <>
      {before}
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          {TOOLBAR_COPY.moveTo}
          <Icon d={NOTE_ICONS.back} size={14} className="rotate-180 text-muted" />
        </DropdownMenuSubTrigger>
        <DropdownMenuContent aria-label={TOOLBAR_COPY.moveTo} side="right" align="start" sideOffset={6} className="min-w-[200px]">
          {categories.map((c) => (
            <DropdownMenuItem
              key={c.id}
              disabled={c.id === cat.id}
              onClick={() => {
                updateNote(note.id, { cat: c.id });
                notify(TOOLBAR_COPY.moved(c.name));
              }}
            >
              <span aria-hidden="true" className="mr-2.5 size-2.5 shrink-0 rounded-[3px]" style={{ background: c.color }} />
              <span className="min-w-0 flex-auto truncate">{c.name}</span>
              {c.id === cat.id && <Icon d={ICONS.check} size={14} aria-label={TOOLBAR_COPY.current} />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenuSub>
      <DropdownMenuSeparator />
      {onSend && <DropdownMenuItem onClick={onSend}>{SHARE_COPY.action}</DropdownMenuItem>}
      <DropdownMenuItem
        onClick={() => {
          if (archiveWithUndo("note", note.id)) onGone?.();
        }}
      >
        {ARCHIVE_COPY.action}
      </DropdownMenuItem>
      <DropdownMenuItem
        variant="danger"
        onClick={() => {
          if (deleteWithUndo("note", note.id)) onGone?.();
        }}
      >
        {TOOLBAR_COPY.deleteNote}
      </DropdownMenuItem>
    </>
  );
}
