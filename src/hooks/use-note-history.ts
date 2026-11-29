"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { canRedo, canUndo, firstDifference, record, redo, startHistory, undo, type History, type Snapshot } from "@/lib/note-history";
import { useNotes } from "@/stores/notes-store";

const readNote = (id: string): Snapshot | null => {
  const note = useNotes.getState().notes.find((n) => n.id === id);
  return note ? { title: note.title, draft: note.draft, blocks: note.blocks } : null;
};

/**
 * Ctrl+Z and Ctrl+Y for one note while its editor is open: every change to the title, the "Viết tiếp" line or the blocks is seen as the
 * store changes (so no place that edits has to know about it) and kept as a step (lib/note-history.ts). Going back or forward puts
 * the note as it was; `where` says where the caret should go: a block, -1 for the "Viết tiếp" line, null for nowhere in particular.
 */
export function useNoteHistory(noteId: string) {
  const history = useRef<History | null>(null);
  const applying = useRef(false);
  const [can, setCan] = useState({ undo: false, redo: false });

  useEffect(() => {
    const first = readNote(noteId);
    history.current = first ? startHistory(first) : null;
    const flags = (h: History | null) => setCan((c) => (h && c.undo === canUndo(h) && c.redo === canRedo(h) ? c : { undo: !!h && canUndo(h), redo: !!h && canRedo(h) }));
    flags(history.current);
    return useNotes.subscribe(() => {
      const now = readNote(noteId);
      const h = history.current;
      if (!now || !h || applying.current) return;
      const next = record(h, now, Date.now());
      if (next === h) return;
      history.current = next;
      flags(next);
    });
  }, [noteId]);

  const go = useCallback(
    (step: (h: History) => History): { where: number | null } | null => {
      const h = history.current;
      if (!h) return null;
      const next = step(h);
      if (next === h) return null;
      applying.current = true;
      try {
        useNotes.getState().updateNote(noteId, { title: next.present.title, draft: next.present.draft, blocks: next.present.blocks });
      } finally {
        applying.current = false;
      }
      history.current = next;
      setCan({ undo: canUndo(next), redo: canRedo(next) });
      return { where: firstDifference(h.present, next.present) };
    },
    [noteId],
  );

  return { canUndo: can.undo, canRedo: can.redo, undo: useCallback(() => go(undo), [go]), redo: useCallback(() => go(redo), [go]) };
}
