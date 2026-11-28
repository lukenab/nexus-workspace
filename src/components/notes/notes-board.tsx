"use client";

import { isLive } from "@/lib/archive";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CategoryNav } from "@/components/notes/category-nav";
import { NewNoteDialog } from "@/components/notes/new-note-dialog";
import { NoteEditor } from "@/components/notes/note-editor";
import { NoteList } from "@/components/notes/note-list";
import { GMAIL_MESSAGES } from "@/config/gmail";
import { INBOX_ID } from "@/config/notes";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useUrlParam } from "@/hooks/use-url-param";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";

const GMAIL_RESULTS: Record<string, string> = { connected: GMAIL_MESSAGES.connectedOk, denied: GMAIL_MESSAGES.denied, error: GMAIL_MESSAGES.connectError };

/**
 * "Ghi chú": categories column + list or editor. The open note lives in `?note=`. Coming back from the Gmail OAuth round
 * trip lands here as `?gmail=connected|denied|error`: show the result, open Hộp thư and clean the address.
 */
export function NotesBoard() {
  const hydrated = usePersistedHydrated();
  const [noteId, openNote, closeNote] = useUrlParam("note");
  const note = useNotes((s) => s.notes.find((n) => n.id === noteId && isLive(n)));
  const editing = hydrated && !!note;

  const router = useRouter();
  const gmailResult = useSearchParams().get("gmail");
  useEffect(() => {
    if (!gmailResult || !GMAIL_RESULTS[gmailResult]) return;
    useNotes.getState().selectCategory(INBOX_ID);
    useUi.getState().notify(GMAIL_RESULTS[gmailResult]);
    router.replace("/note");
  }, [gmailResult, router]);

  return (
    <div className="flex h-[calc(100dvh-150px)] min-h-[420px] flex-wrap items-stretch gap-4 compact:h-auto">
      <CategoryNav onSelect={() => noteId && closeNote()} />
      <section
        aria-label={editing ? "Trình soạn thảo ghi chú" : "Danh sách ghi chú"}
        className="glass-dense nx-scroll max-h-full min-w-0 flex-[999_1_480px] overflow-y-auto compact:max-h-none compact:overflow-y-visible"
      >
        {editing ? <NoteEditor note={note} onBack={closeNote} /> : <NoteList onOpen={openNote} />}
      </section>
      <NewNoteDialog onCreated={openNote} />
    </div>
  );
}
