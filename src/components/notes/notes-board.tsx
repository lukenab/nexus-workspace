"use client";

import { CategoryNav } from "@/components/notes/category-nav";
import { NewNoteDialog } from "@/components/notes/new-note-dialog";
import { NoteEditor } from "@/components/notes/note-editor";
import { NoteList } from "@/components/notes/note-list";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useUrlParam } from "@/hooks/use-url-param";
import { useNotes } from "@/stores/notes-store";

/** "Ghi chú": categories column + list or editor. The open note lives in `?note=`. */
export function NotesBoard() {
  const hydrated = usePersistedHydrated();
  const [noteId, openNote, closeNote] = useUrlParam("note");
  const note = useNotes((s) => s.notes.find((n) => n.id === noteId));
  const editing = hydrated && !!note;

  return (
    <div className="flex h-[calc(100dvh-150px)] min-h-[420px] flex-wrap items-stretch gap-4 compact:h-auto">
      <CategoryNav onSelect={() => noteId && closeNote()} />
      <section
        aria-label={editing ? "Trình soạn thảo ghi chú" : "Danh sách ghi chú"}
        className="glass-dense nx-scroll max-h-full min-w-0 flex-[999_1_480px] overflow-y-auto compact:max-h-none"
      >
        {editing ? <NoteEditor note={note} onBack={closeNote} /> : <NoteList onOpen={openNote} />}
      </section>
      <NewNoteDialog onCreated={openNote} />
    </div>
  );
}
