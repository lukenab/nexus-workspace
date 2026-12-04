"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { AttachedFiles } from "@/components/files/attached-files";
import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { BlockEditor, useNoteBlocks } from "@/components/notes/block-editor";
import { useNoteHistory } from "@/hooks/use-note-history";
import { NoteToolbar } from "@/components/notes/note-toolbar";
import { ShareDialog } from "@/components/share/share-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ARCHIVE_COPY } from "@/config/archive";
import { EDITOR_COPY, NOTE_ICONS, NOTE_MESSAGES, TOOLBAR_COPY } from "@/config/notes";
import { PLAN_ICONS } from "@/config/plan";
import { NOTE_SEND_COPY, SHARE_COPY } from "@/config/shares";
import { useIsOwner } from "@/hooks/use-shares";
import { hrefWithParam } from "@/hooks/use-url-param";
import { live } from "@/lib/archive";
import { categoryOf } from "@/lib/notes";
import { cn } from "@/lib/utils";
import { archiveWithUndo, deleteWithUndo } from "@/stores/archive-actions";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { Note } from "@/types/nexus";

/**
 * A note: the text across the whole width, written block by block right where it stands (components/notes/block-editor.tsx) with the
 * toolbar stuck to the bottom of the window. The bar on top has what goes with it: when it was last changed, a button with the tasks
 * that link to it (only when there are some), and pin, archive, move to another category and delete. Text is kept to 1100px on a wide
 * screen so a line does not get too long; a table may use the whole width. The files of the note are listed under the text.
 */
export function NoteEditor({ note, onBack }: { note: Note; onBack: () => void }) {
  const categories = useNotes((s) => s.categories);
  const updateNote = useNotes((s) => s.updateNote);
  const notify = useUi((s) => s.notify);
  const owner = useIsOwner();
  const [sharing, setSharing] = useState(false);
  const allTasks = usePlan((s) => s.tasks);
  const tasks = useMemo(() => live(allTasks), [allTasks]);
  const cat = categoryOf(categories, note.cat);
  const linkedTasks = tasks.filter((t) => t.links.includes(note.id));
  const openPicker = useRef<(() => void) | null>(null);
  const editing = useNoteBlocks(note);
  const history = useNoteHistory(note.id);
  /** Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z go through the note's own steps (the browser's would only know the box it is in). */
  const go = (step: () => { where: number | null } | null) => {
    const done = step();
    if (done?.where != null) editing.focusAt(done.where, true);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if ((!e.ctrlKey && !e.metaKey) || e.altKey || e.nativeEvent.isComposing) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) go(history.undo);
    else if ((k === "z" && e.shiftKey) || k === "y") go(history.redo);
    else return;
    e.preventDefault();
  };

  return (
    <div className="flex min-h-full flex-col" onKeyDown={onKeyDown}>
      <div className="flex flex-wrap items-center gap-2 border-b border-card-line px-4 py-3">
        <Button size="sm" onClick={onBack} className="gap-1.5 pr-3.5 pl-2.5">
          <Icon d={NOTE_ICONS.back} size={16} />
          {cat.name}
        </Button>
        <span className="min-w-0 truncate text-[13px] text-muted">
          Ghi chú / {cat.name} / {note.title || NOTE_MESSAGES.untitled}
        </span>
        <div className="flex-auto" />
        <span title={EDITOR_COPY.edited} className="text-[13px] whitespace-nowrap text-muted compact:hidden">
          {EDITOR_COPY.edited}: {note.edited}
        </span>
        {linkedTasks.length > 0 && (
          <Popover>
            <PopoverTrigger className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "cursor-pointer gap-1.5 px-3.5")} aria-label={`${EDITOR_COPY.linked}: ${linkedTasks.length}`}>
              <Icon d={PLAN_ICONS.link} size={14} />
              {EDITOR_COPY.linkedCount(linkedTasks.length)}
            </PopoverTrigger>
            <PopoverContent align="end" aria-label={EDITOR_COPY.linked} className="w-[min(320px,calc(100vw-24px))] gap-1.5 p-2.5">
              <div className="px-1 text-xs font-bold tracking-[.04em] text-muted">{EDITOR_COPY.linked}</div>
              {linkedTasks.map((t) => (
                <Link key={t.id} href={hrefWithParam("/plan", "task", t.id)} className={cn(buttonVariants({ variant: "secondary" }), "min-h-9 justify-start px-3.5 text-[13px] whitespace-normal no-underline")}>
                  {t.title || "Chưa đặt tên"}
                </Link>
              ))}
            </PopoverContent>
          </Popover>
        )}
        <Button variant="segment" size="sm" aria-pressed={note.pinned} onClick={() => updateNote(note.id, { pinned: !note.pinned })} className="gap-1.5">
          <Icon d={NOTE_ICONS.pin} size={15} />
          Ghim
        </Button>
        {owner && (
          <Button size="sm" title={NOTE_SEND_COPY.send} aria-label={NOTE_SEND_COPY.send} onClick={() => setSharing(true)} className="gap-1.5 px-3.5">
            <Icon d={NOTE_ICONS.send} size={15} />
            {NOTE_SEND_COPY.button}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={TOOLBAR_COPY.moreActions} title={TOOLBAR_COPY.moreActions} className="grid size-10 place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover">
            <Icon d={NOTE_ICONS.more} size={20} strokeWidth={3} />
          </DropdownMenuTrigger>
          <DropdownMenuContent aria-label={TOOLBAR_COPY.noteMenu} align="end">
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
            {owner && <DropdownMenuItem onClick={() => setSharing(true)}>{SHARE_COPY.action}</DropdownMenuItem>}
            <DropdownMenuItem
              onClick={() => {
                if (archiveWithUndo("note", note.id)) onBack();
              }}
            >
              {ARCHIVE_COPY.action}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="danger"
              onClick={() => {
                if (deleteWithUndo("note", note.id)) onBack();
              }}
            >
              {TOOLBAR_COPY.deleteNote}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-1 flex-col px-6 pt-5 pb-6">
        <article className="flex min-w-0 flex-col">
          <label htmlFor="nx-ed-title" className="sr-only">
            Tiêu đề ghi chú
          </label>
          <input
            id="nx-ed-title"
            value={note.title}
            maxLength={300}
            spellCheck={false}
            placeholder={NOTE_MESSAGES.untitled}
            onChange={(e) => updateNote(note.id, { title: e.target.value })}
            onKeyDown={(e) => {
              if ((e.key !== "Enter" && e.key !== "ArrowDown") || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              editing.focusAt(note.blocks.length > 0 ? 0 : -1);
            }}
            className="mb-3 w-full max-w-[1100px] border-0 border-b-2 border-transparent bg-transparent p-0 text-[32px] font-extrabold tracking-[-0.02em] text-ink focus-visible:border-focus focus-visible:outline-none"
          />
          <BlockEditor note={note} editing={editing} />
          <div className="max-w-[1100px]">
            <AttachedFiles owner={{ noteId: note.id }} pickerRef={openPicker} compact />
          </div>
        </article>

      </div>

      <div className="sticky bottom-[var(--bottom-nav-h,0px)] z-[3] px-6 pt-1 pb-3">
        <NoteToolbar active={editing.current} canFormat={editing.canFormat} onChoose={editing.choose} onList={editing.chooseList} frame={editing.frame} onFrame={editing.toggleFrame} style={editing.style} onFormat={editing.format} onAttach={() => openPicker.current?.()} canUndo={history.canUndo} canRedo={history.canRedo} onUndo={() => go(history.undo)} onRedo={() => go(history.redo)} onCase={editing.changeCase} onInsertTable={editing.insertTable} readTableSelection={editing.selectionAsTable} />
      </div>
      {owner && sharing && <ShareDialog open onClose={() => setSharing(false)} kind="note" sourceId={note.id} title={note.title} />}
    </div>
  );
}
