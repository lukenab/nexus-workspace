import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ALL_NOTES, CATEGORY_COPY, INBOX_CATEGORY, INBOX_ID, NEW_CATEGORY_COLORS, NOTE_CATEGORIES, NOTE_CATEGORY_NAME_MAX, NOTE_CATEGORY_RESERVED_NAME, NOTE_MESSAGES, NOTE_TEMPLATES } from "@/config/notes";
import { SAMPLE_NOTES } from "@/data/sample-notes";
import type { Lifecycle } from "@/lib/archive";
import { databaseOn } from "@/lib/db-flag";
import { emailToNote } from "@/lib/gmail/note";
import { STORAGE_KEYS } from "@/lib/storage";
import type { GmailItem } from "@/types/gmail";
import type { Note, NoteCategory, NoteTemplateId } from "@/types/nexus";

type NotesState = {
  /** Persisted. */
  categories: NoteCategory[];
  notes: Note[];
  /** Sample notes are made once, on the client, and never with a server (a new person starts with no notes). */
  seeded: boolean;
  /** Persisted: who the notes above were last synced with (users.id), so another person on this browser never inherits them. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with these notes; changes are sent to it (lib/notes-sync-run.ts). */
  remote: boolean;
  /** Session only. */
  selectedCat: string;
  query: string;
  /** "Ghi chú mới" dialog (opened from the list or the top bar). */
  newNoteOpen: boolean;
};

export type RemovedCategory = { category: NoteCategory; index: number; noteIds: string[] };

type NotesActions = {
  seedIfNeeded: () => void;
  /** The server's notes and categories become this browser's, and from now on changes are sent to the server too. */
  replaceFromServer: (notes: Note[], categories: NoteCategory[], userId: string) => void;
  /** Makes a category (or selects the one that already has this name) and returns its id. */
  addCategory: (name: string) => string;
  /** Renames a category: null when done, or what is wrong with the name (empty, too long, "Hộp thư", or another category has it). */
  renameCategory: (id: string, name: string) => string | null;
  /** Deletes a category; its notes (put away ones too) move to Hộp thư. Returns what is needed to bring it back, or null for Hộp thư / a category that is not there. */
  removeCategory: (id: string) => RemovedCategory | null;
  restoreCategory: (removed: RemovedCategory) => void;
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

const newId = () => crypto.randomUUID();
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export const useNotes = create<NotesState & NotesActions>()(
  persist(
    (set, get) => {
      const edit = (id: string, fn: (n: Note) => Partial<Note>) =>
        set((s) => ({
          notes: s.notes.map((n) => (n.id === id ? { ...n, ...fn(n), edited: NOTE_MESSAGES.justEdited } : n)),
        }));

      return {
        categories: [INBOX_CATEGORY],
        notes: [],
        seeded: false,
        syncedFor: null,
        remote: false,
        selectedCat: ALL_NOTES.id,
        query: "",
        newNoteOpen: false,

        seedIfNeeded: () => {
          if (get().seeded) return;
          set(databaseOn() ? { seeded: true } : { categories: NOTE_CATEGORIES, notes: SAMPLE_NOTES, seeded: true });
        },
        replaceFromServer: (notes, categories, userId) => set({ notes, categories, syncedFor: userId, remote: true, seeded: true }),
        addCategory: (raw) => {
          const name = raw.trim().slice(0, NOTE_CATEGORY_NAME_MAX);
          const same = get().categories.find((c) => c.name.toLocaleLowerCase("vi") === name.toLocaleLowerCase("vi"));
          if (same) {
            set({ selectedCat: same.id });
            return same.id;
          }
          const id = newId();
          set((s) => ({
            categories: [
              ...s.categories,
              { id, name, color: NEW_CATEGORY_COLORS[s.categories.length % NEW_CATEGORY_COLORS.length] },
            ],
            selectedCat: id,
          }));
          return id;
        },
        renameCategory: (id, raw) => {
          const name = raw.trim();
          if (!name) return CATEGORY_COPY.emptyName;
          if (name.length > NOTE_CATEGORY_NAME_MAX) return CATEGORY_COPY.tooLong(NOTE_CATEGORY_NAME_MAX);
          const same = (a: string, b: string) => a.toLocaleLowerCase("vi") === b.toLocaleLowerCase("vi");
          if (same(name, NOTE_CATEGORY_RESERVED_NAME)) return CATEGORY_COPY.reserved;
          if (get().categories.some((c) => c.id !== id && same(c.name, name))) return CATEGORY_COPY.taken;
          set((s) => ({ categories: s.categories.map((c) => (c.id === id && c.id !== INBOX_ID ? { ...c, name } : c)) }));
          return null;
        },
        removeCategory: (id) => {
          const index = get().categories.findIndex((c) => c.id === id);
          if (id === INBOX_ID || index < 0) return null;
          const category = get().categories[index];
          const noteIds = get().notes.filter((n) => n.cat === id).map((n) => n.id);
          set((s) => ({
            categories: s.categories.filter((c) => c.id !== id),
            // not through `edit`: moving a note because its category went is not an edit of the note
            notes: s.notes.map((n) => (n.cat === id ? { ...n, cat: INBOX_ID } : n)),
            selectedCat: s.selectedCat === id ? ALL_NOTES.id : s.selectedCat,
          }));
          return { category, index, noteIds };
        },
        restoreCategory: ({ category, index, noteIds }) =>
          set((s) => {
            if (s.categories.some((c) => c.id === category.id)) return s;
            const categories = [...s.categories];
            categories.splice(Math.min(index, categories.length), 0, category);
            return { categories, notes: s.notes.map((n) => (noteIds.includes(n.id) && n.cat === INBOX_ID ? { ...n, cat: category.id } : n)) };
          }),
        selectCategory: (selectedCat) => set({ selectedCat }),
        setQuery: (query) => set({ query }),
        openNewNote: () => set({ newNoteOpen: true }),
        closeNewNote: () => set({ newNoteOpen: false }),
        createNote: ({ cat, title, template }) => {
          const id = newId();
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
          const id = newId();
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
      version: 2,
      // what was saved before samples were made on the client is somebody's own data: never replace it with samples
      migrate: (persisted) => ({ ...(persisted as object), seeded: true }) as NotesState & NotesActions,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ categories: s.categories, notes: s.notes, seeded: s.seeded, syncedFor: s.syncedFor }),
      onRehydrateStorage: () => (state) => state?.seedIfNeeded(),
    },
  ),
);
