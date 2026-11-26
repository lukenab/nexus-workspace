import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ALL_NOTES, INBOX_ID, NEW_CATEGORY_COLORS, NOTE_CATEGORIES, NOTE_MESSAGES, NOTE_TEMPLATES } from "@/config/notes";
import { SAMPLE_NOTES } from "@/data/sample-notes";
import type { Lifecycle } from "@/lib/archive";
import { emailToNote } from "@/lib/gmail/note";
import { STORAGE_KEYS } from "@/lib/storage";
import type { GmailItem } from "@/types/gmail";
import type { Note, NoteCategory, NoteTemplateId } from "@/types/nexus";

type NotesState = {
  /** Persisted. */
  categories: NoteCategory[];
  notes: Note[];
  /** Session only. */
  selectedCat: string;
  query: string;
  /** "Ghi chú mới" dialog (opened from the list or the top bar). */
  newNoteOpen: boolean;
};

type NotesActions = {
  addCategory: (name: string) => string;
  selectCategory: (id: string) => void;
  setQuery: (q: string) => void;
  openNewNote: () => void;
  closeNewNote: () => void;
  /** Creates a note and returns its id. */
  createNote: (input: { cat: string; title: string; template: NoteTemplateId }) => string;
  /** Saves an email from the mailbox as a note in "Hộp thư" (title = subject, who and when, the extract as a quote); returns its id. */
  saveEmailNote: (email: GmailItem) => string;
  /** Any edit marks the note "Vừa xong". */
  updateNote: (id: string, patch: Partial<Note>) => void;
  toggleCheck: (id: string, blockIndex: number, itemIndex: number) => void;
  /** Sets or clears archivedAt / deletedAt of one item (lib/archive.ts, stores/archive-actions.ts); nothing else about it changes. */
  setLifecycle: (id: string, patch: Pick<Lifecycle, "archivedAt" | "deletedAt">) => void;
  /** Wipes for good the items deleted before `cutoffMs`; returns their ids. */
  purgeDeleted: (cutoffMs: number) => string[];
  clear: () => void;
};

const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export const useNotes = create<NotesState & NotesActions>()(
  persist(
    (set, get) => {
      const edit = (id: string, fn: (n: Note) => Partial<Note>) =>
        set((s) => ({
          notes: s.notes.map((n) => (n.id === id ? { ...n, ...fn(n), edited: NOTE_MESSAGES.justEdited } : n)),
        }));

      return {
        categories: NOTE_CATEGORIES,
        notes: SAMPLE_NOTES,
        selectedCat: ALL_NOTES.id,
        query: "",
        newNoteOpen: false,

        addCategory: (name) => {
          const id = newId("c");
          set((s) => ({
            categories: [
              ...s.categories,
              { id, name, color: NEW_CATEGORY_COLORS[s.categories.length % NEW_CATEGORY_COLORS.length] },
            ],
            selectedCat: id,
          }));
          return id;
        },
        selectCategory: (selectedCat) => set({ selectedCat }),
        setQuery: (query) => set({ query }),
        openNewNote: () => set({ newNoteOpen: true }),
        closeNewNote: () => set({ newNoteOpen: false }),
        createNote: ({ cat, title, template }) => {
          const id = newId("n");
          const note: Note = {
            id,
            cat,
            title,
            edited: NOTE_MESSAGES.justEdited,
            pinned: false,
            draft: "",
            blocks: clone(NOTE_TEMPLATES[template].blocks),
          };
          set((s) => ({ notes: [note, ...s.notes], selectedCat: cat, newNoteOpen: false }));
          return id;
        },
        saveEmailNote: (email) => {
          const id = newId("n");
          const note: Note = {
            id,
            cat: INBOX_ID,
            src: "gmail",
            title: email.subject,
            edited: NOTE_MESSAGES.justEdited,
            pinned: false,
            draft: "",
            blocks: emailToNote(email, email.time).blocks,
          };
          set((s) => ({ notes: [note, ...s.notes] }));
          return id;
        },
        updateNote: (id, p) => edit(id, () => p),
        toggleCheck: (id, bi, ii) =>
          edit(id, (n) => ({
            blocks: n.blocks.map((b, i) =>
              i === bi && b.k === "check"
                ? { ...b, items: b.items.map((it, j) => (j === ii ? { ...it, done: !it.done } : it)) }
                : b,
            ),
          })),
        // Not through `edit`: putting a note away is not an edit, so "Sửa lần cuối" stays as it was.
        setLifecycle: (id, p) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...p } : n)) })),
        purgeDeleted: (cutoffMs) => {
          const gone = get().notes.filter((n) => n.deletedAt && Date.parse(n.deletedAt) < cutoffMs).map((n) => n.id);
          if (gone.length) set((s) => ({ notes: s.notes.filter((n) => !gone.includes(n.id)) }));
          return gone;
        },
        clear: () => set({ notes: [] }),
      };
    },
    {
      name: STORAGE_KEYS.notes,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ categories: s.categories, notes: s.notes }),
    },
  ),
);
