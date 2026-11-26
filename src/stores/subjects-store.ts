import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { SUBJECT_MESSAGES } from "@/config/subjects";
import { checkSubjectName, isPaletteColor, nextSubjectColor, subjectUsage } from "@/lib/subjects";
import { STORAGE_KEYS } from "@/lib/storage";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";
import type { Subject } from "@/types/subjects";

type SubjectsState = {
  /** Persisted. Starts empty: nobody gets ready-made subjects. */
  subjects: Subject[];
  /** The subjects that existed as plain names before this list was made were turned into subjects (see lib/subject-migration.ts). */
  migrated: boolean;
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
};

const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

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
      return {
        subjects: [],
        migrated: false,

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
          return { ok: true, subject };
        },
        rename: (id, name) => {
          if (!find(id)) return { ok: false, error: SUBJECT_MESSAGES.notFound };
          const check = checkSubjectName(name, get().subjects, id);
          if (!check.ok) return check;
          const subject = change(id, (s) => ({ ...s, name: check.name }));
          return subject ? { ok: true, subject } : { ok: false, error: SUBJECT_MESSAGES.notFound };
        },
        setColor: (id, color) => (isPaletteColor(color) ? change(id, (s) => ({ ...s, color })) !== null : false),
        archive: (id) => change(id, (s) => (s.archivedAt ? s : { ...s, archivedAt: new Date().toISOString() })),
        unarchive: (id) => change(id, (s) => ({ ...s, archivedAt: null })),
        remove: (id) => {
          const subject = find(id);
          if (!subject) return { ok: false, error: SUBJECT_MESSAGES.notFound };
          const usage = subjectUsage(id, { tasks: usePlan.getState().tasks, decks: useLearn.getState().decks, docs: useLearn.getState().docs });
          if (usage.total > 0) return { ok: false, error: SUBJECT_MESSAGES.inUse };
          const index = get().subjects.indexOf(subject);
          set((s) => ({ subjects: s.subjects.filter((x) => x.id !== id) }));
          return { ok: true, removed: subject, index };
        },
        restore: (removed, index) =>
          set((s) => {
            if (s.subjects.some((x) => x.id === removed.id)) return s;
            const next = [...s.subjects];
            next.splice(Math.min(index, next.length), 0, removed);
            return { subjects: next };
          }),
        markMigrated: (subjects) => set({ subjects, migrated: true }),
      };
    },
    {
      name: STORAGE_KEYS.subjects,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ subjects: s.subjects, migrated: s.migrated }),
    },
  ),
);
