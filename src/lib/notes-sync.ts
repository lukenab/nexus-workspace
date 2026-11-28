import { INBOX_ID } from "@/config/notes";
import { formatEdited } from "@/lib/note-edited";
import { lifecycleSteps } from "@/lib/tasks-sync";
import type { LifecycleAction } from "@/lib/tasks-api";
import type { NoteFields, ServerNote } from "@/lib/notes-api";
import type { Note, NoteCategory } from "@/types/nexus";

/** The parts of a note that are saved on the server. */
export const NOTE_FIELD_KEYS = ["categoryId", "title", "pinned", "draft", "blocks"] as const;

/** Hộp thư is no row on the server: a note with no category there is in Hộp thư here. */
export const toCategoryId = (cat: string): string | null => (cat === INBOX_ID ? null : cat);

export const noteFieldsOf = (n: Note): NoteFields => ({
  categoryId: toCategoryId(n.cat),
  title: n.title,
  pinned: n.pinned,
  draft: n.draft,
  blocks: JSON.parse(JSON.stringify(n.blocks)) as Note["blocks"],
});

/** A note as the browser keeps it. `edited` is what the screens show; a note from the server gets it from its last change. */
export const noteFromServer = (s: ServerNote, edited?: string): Note => ({
  id: s.id,
  cat: s.categoryId ?? INBOX_ID,
  title: s.title,
  edited: edited ?? formatEdited(s.updatedAt),
  pinned: s.pinned,
  draft: s.draft,
  blocks: s.blocks,
  ...(s.source === "gmail" ? { src: "gmail" as const } : {}),
  archivedAt: s.archivedAt,
  deletedAt: s.deletedAt,
});

export type NoteOps = {
  create: Note[];
  patch: { id: string; fields: Partial<NoteFields> }[];
  lifecycle: { id: string; steps: LifecycleAction[] }[];
  remove: string[];
};

/** What has to be sent so that the server holds the notes the browser holds now (see diffTasks: the same idea). */
export function diffNotes(known: Map<string, Note>, current: Note[]): NoteOps {
  const ops: NoteOps = { create: [], patch: [], lifecycle: [], remove: [] };
  const seen = new Set<string>();
  for (const note of current) {
    seen.add(note.id);
    const before = known.get(note.id);
    if (!before) {
      ops.create.push(note);
      const steps = lifecycleSteps({}, note);
      if (steps.length) ops.lifecycle.push({ id: note.id, steps });
      continue;
    }
    const fields: Partial<NoteFields> = {};
    const now = noteFieldsOf(note);
    const was = noteFieldsOf(before);
    for (const key of NOTE_FIELD_KEYS) if (JSON.stringify(now[key]) !== JSON.stringify(was[key])) (fields as Record<string, unknown>)[key] = now[key];
    if (Object.keys(fields).length) ops.patch.push({ id: note.id, fields });
    const steps = lifecycleSteps(before, note);
    if (steps.length) ops.lifecycle.push({ id: note.id, steps });
  }
  for (const id of known.keys()) if (!seen.has(id)) ops.remove.push(id);
  return ops;
}

export const isEmptyNoteOps = (o: NoteOps) => !o.create.length && !o.patch.length && !o.lifecycle.length && !o.remove.length;

/** What the server holds of a category (to tell a rename or a new color from "nothing changed"). `undefined` fields: not known (an older saved base). */
export type CategoryInfo = { name?: string; color?: string };

/** The categories the server does not know yet (Hộp thư is never one). */
export const newCategories = (known: { has: (id: string) => boolean }, current: NoteCategory[]) => current.filter((c) => c.id !== INBOX_ID && !known.has(c.id));

/** The categories the server knows whose name or color is not what the browser shows now (Hộp thư is never one). */
export const changedCategories = (known: Map<string, CategoryInfo>, current: NoteCategory[]) =>
  current.flatMap((c) => {
    const was = known.get(c.id);
    if (c.id === INBOX_ID || !was) return [];
    const patch: { name?: string; color?: string } = {};
    if (was.name !== undefined && was.name !== c.name) patch.name = c.name;
    if (was.color !== undefined && was.color !== c.color) patch.color = c.color;
    return Object.keys(patch).length ? [{ id: c.id, patch }] : [];
  });

/** The ids of categories the server knows that the browser no longer has: the person deleted them. */
export const removedCategories = (known: Map<string, CategoryInfo>, current: NoteCategory[]) => {
  const have = new Set(current.map((c) => c.id));
  return [...known.keys()].filter((id) => !have.has(id));
};

/**
 * The browser meets the server again after a while: field by field, what the browser changed since `base` wins and anything else is
 * the server's; a note the browser removed stays removed, one removed elsewhere is gone, one made offline is kept, one made elsewhere
 * is added. Without a base the server wins (see mergeTasks, the same idea). A note the browser changed also keeps its `edited` text.
 */
export function mergeNotes(base: Map<string, Note>, local: Note[], server: Note[]): Note[] {
  const hasBase = base.size > 0;
  const localById = new Map(local.map((n) => [n.id, n]));
  const out: Note[] = [];
  for (const s of server) {
    const l = localById.get(s.id);
    const b = base.get(s.id);
    if (!l) {
      if (!b || !hasBase) out.push(s); // new on the server (else: the browser removed it, so it stays removed)
      continue;
    }
    if (!b) {
      out.push(s);
      continue;
    }
    const merged: Note = { ...s };
    const lf = noteFieldsOf(l);
    const bf = noteFieldsOf(b);
    let changed = false;
    for (const key of NOTE_FIELD_KEYS) {
      if (JSON.stringify(lf[key]) !== JSON.stringify(bf[key])) {
        changed = true;
        if (key === "categoryId") merged.cat = l.cat;
        else (merged as unknown as Record<string, unknown>)[key] = lf[key];
      }
    }
    if (lifecycleSteps(b, l).length) {
      merged.archivedAt = l.archivedAt ?? null;
      merged.deletedAt = l.deletedAt ?? null;
    }
    if (changed) merged.edited = l.edited;
    out.push(merged);
  }
  const onServer = new Set(server.map((n) => n.id));
  for (const l of local) if (!onServer.has(l.id) && !(hasBase && base.has(l.id))) out.push(l);
  return out;
}

/** Union of the server's categories (in its order) and the ones only the browser has (made while offline, not yet sent). */
export function mergeCategories(server: NoteCategory[], local: NoteCategory[], knownIds: Set<string>): NoteCategory[] {
  const onServer = new Set(server.map((c) => c.id));
  return [...server, ...local.filter((c) => c.id !== INBOX_ID && !onServer.has(c.id) && !knownIds.has(c.id))];
}
