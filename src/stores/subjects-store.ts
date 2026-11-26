import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { SUBJECT_MESSAGES } from "@/config/subjects";
import { ApiClientError } from "@/lib/api/client";
import { STORAGE_KEYS } from "@/lib/storage";
import { createSubjectRemote, deleteSubjectRemote, updateSubjectRemote } from "@/lib/subjects-api";
import { checkSubjectName, isPaletteColor, nextSubjectColor, subjectUsage } from "@/lib/subjects";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { Subject } from "@/types/subjects";

type SubjectsState = {
  /** Persisted: the copy of the person's subjects this browser keeps, shown at once and when the server cannot be reached. */
  subjects: Subject[];
  /** The subjects that existed as plain names before this list was made were turned into subjects (see lib/subject-migration.ts). */
  migrated: boolean;
  /** Persisted: who the subjects above were last synced with (users.id). A different person on the same browser never inherits them. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with this copy, so every change is also sent to it. */
  remote: boolean;
  /** Session only: changes sent to the server and not answered yet. */
  pending: number;
};

export type SubjectResult = { ok: true; subject: Subject } | { ok: false; error: string };
export type RemoveResult = { ok: true; removed: Subject; index: number } | { ok: false; error: string };

type SubjectsActions = {
  create: (name: string) => SubjectResult;
  rename: (id: string, name: string) => SubjectResult;
  /** Only colors of the palette are accepted. */
  setColor: (id: string, color: string) => boolean;
  archive: (id: string) => Subject | null;
  unarchive: (id: string) => Subject | null;
  /** Refused while the subject still has data (tasks, decks or documents), whatever the UI shows. */
  remove: (id: string) => RemoveResult;
  /** Puts a removed subject back where it was ("Hoàn tác"). */
  restore: (removed: Subject, index: number) => void;
  markMigrated: (subjects: Subject[]) => void;
  /** The server's list becomes this browser's copy, and from now on changes are sent to the server too. */
  replaceFromServer: (subjects: Subject[], userId: string) => void;
};

const newId = () => crypto.randomUUID();

/**
 * Changes go to the server one after another (a rename must not overtake the create it depends on). A failure puts the change
 * back and tells the person why; the screen never waits for the server.
 */
let chain: Promise<unknown> = Promise.resolve();

export const useSubjects = create<SubjectsState & SubjectsActions>()(
  persist(
    (set, get) => {
      const find = (id: string) => get().subjects.find((s) => s.id === id);
      const change = (id: string, fn: (s: Subject) => Subject): Subject | null => {
        const before = find(id);
        if (!before) return null;
        const after = fn(before);
        set((st) => ({ subjects: st.subjects.map((s) => (s.id === id ? after : s)) }));
        return after;
      };
      /** Sends a change to the server (when it is connected); `undo` puts the local copy back if the server refuses. */
      const send = (request: () => Promise<unknown>, undo: () => void) => {
        if (!get().remote) return;
        set((s) => ({ pending: s.pending + 1 }));
        chain = chain
          .then(request)
          .catch((error: unknown) => {
            undo();
            useUi.getState().notify(error instanceof ApiClientError ? error.message : "Không lưu được thay đổi. Hãy thử lại.");
          })
          .finally(() => set((s) => ({ pending: s.pending - 1 })));
      };
      /** Puts back only the field that was changed, so a change made meanwhile to another field of the same subject stays. */
      const putBack = (id: string, fields: Partial<Subject>) => set((s) => ({ subjects: s.subjects.map((x) => (x.id === id ? { ...x, ...fields } : x)) }));

      return {
        subjects: [],
        migrated: false,
        syncedFor: null,
        remote: false,
        pending: 0,

        create: (name) => {
          const check = checkSubjectName(name, get().subjects);
          if (!check.ok) return check;
          const subject: Subject = {
            id: newId(),
            name: check.name,
            color: nextSubjectColor(get().subjects.length),
            archivedAt: null,
            createdAt: new Date().toISOString(),
          };
          set((s) => ({ subjects: [...s.subjects, subject] }));
          send(() => createSubjectRemote(subject), () => set((s) => ({ subjects: s.subjects.filter((x) => x.id !== subject.id) })));
          return { ok: true, subject };
        },
        rename: (id, name) => {
          const before = find(id);
          if (!before) return { ok: false, error: SUBJECT_MESSAGES.notFound };
          const check = checkSubjectName(name, get().subjects, id);
          if (!check.ok) return check;
          const subject = change(id, (s) => ({ ...s, name: check.name }));
          if (!subject) return { ok: false, error: SUBJECT_MESSAGES.notFound };
          send(() => updateSubjectRemote(id, { name: check.name }), () => putBack(id, { name: before.name }));
          return { ok: true, subject };
        },
        setColor: (id, color) => {
          const before = find(id);
          if (!before || !isPaletteColor(color)) return false;
          change(id, (s) => ({ ...s, color }));
          send(() => updateSubjectRemote(id, { color }), () => putBack(id, { color: before.color }));
          return true;
        },
        archive: (id) => {
          const before = find(id);
          if (!before) return null;
          const after = change(id, (s) => (s.archivedAt ? s : { ...s, archivedAt: new Date().toISOString() }));
          if (!before.archivedAt) send(() => updateSubjectRemote(id, { archived: true }), () => putBack(id, { archivedAt: null }));
          return after;
        },
        unarchive: (id) => {
          const before = find(id);
          if (!before) return null;
          const after = change(id, (s) => ({ ...s, archivedAt: null }));
          if (before.archivedAt) send(() => updateSubjectRemote(id, { archived: false }), () => putBack(id, { archivedAt: before.archivedAt }));
          return after;
        },
        remove: (id) => {
          const subject = find(id);
          if (!subject) return { ok: false, error: SUBJECT_MESSAGES.notFound };
          const usage = subjectUsage(id, { tasks: usePlan.getState().tasks, decks: useLearn.getState().decks, docs: useLearn.getState().docs });
          if (usage.total > 0) return { ok: false, error: SUBJECT_MESSAGES.inUse };
          const index = get().subjects.indexOf(subject);
          set((s) => ({ subjects: s.subjects.filter((x) => x.id !== id) }));
          send(
            () => deleteSubjectRemote(id),
            () =>
              set((s) => {
                const next = [...s.subjects];
                next.splice(Math.min(index, next.length), 0, subject);
                return { subjects: next };
              }),
          );
          return { ok: true, removed: subject, index };
        },
        restore: (removed, index) => {
          if (get().subjects.some((x) => x.id === removed.id)) return;
          set((s) => {
            const next = [...s.subjects];
            next.splice(Math.min(index, next.length), 0, removed);
            return { subjects: next };
          });
          send(
            () => createSubjectRemote({ id: removed.id, name: removed.name, color: removed.color, archived: removed.archivedAt !== null }),
            () => set((s) => ({ subjects: s.subjects.filter((x) => x.id !== removed.id) })),
          );
        },
        markMigrated: (subjects) => set({ subjects, migrated: true }),
        replaceFromServer: (subjects, userId) => set({ subjects, syncedFor: userId, remote: true, migrated: true }),
      };
    },
    {
      name: STORAGE_KEYS.subjects,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ subjects: s.subjects, migrated: s.migrated, syncedFor: s.syncedFor }),
    },
  ),
);
