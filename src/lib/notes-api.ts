import { apiFetch } from "@/lib/api/client";
import type { LifecycleAction } from "@/lib/tasks-api";
import type { NoteBlock } from "@/types/nexus";

/** A note as /api/notes sends it (the category is its uuid, or null for Hộp thư). */
export type ServerNote = {
  id: string;
  categoryId: string | null;
  title: string;
  pinned: boolean;
  draft: string;
  blocks: NoteBlock[];
  source: "manual" | "gmail";
  archivedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
export type ServerCategory = { id: string; name: string; color: string; position: number };
/** The parts of a note that are saved on the server and can be changed. */
export type NoteFields = { categoryId: string | null; title: string; pinned: boolean; draft: string; blocks: NoteBlock[] };

async function allPages<T>(path: string): Promise<T[]> {
  const all: T[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 200; i++) {
    const page: { items: T[]; nextCursor: string | null } = await apiFetch(`${path}?scope=all&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    all.push(...page.items);
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }
  return all;
}

/** Every note of the person (archived and deleted ones too), following the pages. */
export const fetchAllNotes = () => allPages<ServerNote>("/api/notes");
export const fetchCategories = async () => (await apiFetch<{ categories: ServerCategory[] }>("/api/note-categories")).categories;

export const createNoteRemote = (id: string, f: NoteFields, source: "manual" | "gmail") => apiFetch<{ note: ServerNote }>("/api/notes", { method: "POST", body: { id, ...f, source } });
export const patchNoteRemote = (id: string, patch: Partial<NoteFields>, updatedAt?: string) =>
  apiFetch<{ note: ServerNote }>(`/api/notes/${id}`, { method: "PATCH", body: { ...patch, ...(updatedAt ? { updatedAt } : {}) } });
export const deleteNoteRemote = (id: string) => apiFetch<{ ok: true }>(`/api/notes/${id}`, { method: "DELETE" });
export const lifecycleNoteRemote = (id: string, action: LifecycleAction) => apiFetch<{ ok: true }>(`/api/archive/note/${id}/${action}`, { method: "POST" });

export const createCategoryRemote = (c: { id: string; name: string; color: string }) => apiFetch<{ category: ServerCategory }>("/api/note-categories", { method: "POST", body: c });
export const patchCategoryRemote = (id: string, patch: { name?: string; color?: string }) =>
  apiFetch<{ category: ServerCategory }>(`/api/note-categories/${id}`, { method: "PATCH", body: patch });
export const deleteCategoryRemote = (id: string) => apiFetch<{ ok: true }>(`/api/note-categories/${id}`, { method: "DELETE" });
export const importCategoriesRemote = (categories: { localId: string; name: string; color: string }[]) =>
  apiFetch<{ categories: { localId: string; id: string | null }[] }>("/api/note-categories/import", { method: "POST", body: { categories } });
export const importNotesRemote = (notes: (NoteFields & { localId: string; source: "manual" | "gmail"; archivedAt: string | null; deletedAt: string | null })[]) =>
  apiFetch<{ notes: { localId: string; id: string }[] }>("/api/notes/import", { method: "POST", body: { notes } });
