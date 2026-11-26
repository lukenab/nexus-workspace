import { INBOX_CATEGORY, INBOX_ID } from "@/config/notes";
import { ApiClientError } from "@/lib/api/client";
import {
  createCategoryRemote,
  createNoteRemote,
  deleteNoteRemote,
  fetchAllNotes,
  fetchCategories,
  importCategoriesRemote,
  importNotesRemote,
  lifecycleNoteRemote,
  patchNoteRemote,
  type ServerCategory,
  type ServerNote,
} from "@/lib/notes-api";
import { diffNotes, isEmptyNoteOps, mergeCategories, mergeNotes, newCategories, noteFieldsOf, noteFromServer, toCategoryId } from "@/lib/notes-sync";
import { withRetry } from "@/lib/sync-retry";
import type { LifecycleAction } from "@/lib/tasks-api";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { Note, NoteCategory } from "@/types/nexus";

/**
 * Keeps the server's copy of the person's notes and categories in step with the browser's. The same idea as the tasks
 * (lib/tasks-sync-run.ts): it watches the store, works out what differs from what the server was last known to hold, sends it a
 * moment after the last change (so typing is sent once, not per letter) one request after another, and the server stays the truth.
 * A category is sent before the notes that are in it.
 */

const DEBOUNCE_MS = 600;
const RETRY_NETWORK_MS = 15_000;
const IMPORT_CHUNK_NOTES = 100;
const IMPORT_CHUNK_CHARS = 180_000;

const known = new Map<string, Note>();
const versions = new Map<string, string>();
let knownCats = new Set<string>();

let timer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<void> = Promise.resolve();
let inflight = 0;
let started = false;
let informed = false;
let adopted = false;
let resyncHandler: (() => void) | null = null;
let applying: Promise<void> | null = null;

export const setNotesResyncHandler = (fn: (() => void) | null) => void (resyncHandler = fn);
export const pendingNoteRequests = () => inflight;

const unsynced = () => {
  const { notes, categories } = useNotes.getState();
  return !isEmptyNoteOps(diffNotes(known, notes)) || newCategories(knownCats, categories).length > 0;
};
export const hasUnsyncedNotes = unsynced;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetNoteSync() {
  clearTimeout(timer);
  known.clear();
  versions.clear();
  knownCats = new Set();
  chain = Promise.resolve();
  inflight = 0;
  informed = false;
  adopted = false;
  applying = null;
}

const schedule = (ms = DEBOUNCE_MS) => {
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), ms);
};

/** Starts watching the notes (once). Changes are sent only while the store says the server has been reached. */
export function startNoteSync() {
  if (started || typeof document === "undefined") return;
  started = true;
  useNotes.subscribe((state, prev) => {
    if (state.remote && (state.notes !== prev.notes || state.categories !== prev.categories)) schedule();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && useNotes.getState().remote) void flush();
  });
}

function fail(error: unknown, rollback: () => void) {
  const notify = useUi.getState().notify;
  if (error instanceof ApiClientError && (error.status === 0 || error.status >= 500)) {
    rollback();
    if (!informed) notify("Chưa lưu được ghi chú lên máy chủ. Nexus sẽ thử lại.");
    informed = true;
    schedule(RETRY_NETWORK_MS);
    return;
  }
  const message = error instanceof ApiClientError ? (error.status === 409 && error.code === "conflict" ? "Ghi chú này đã được sửa ở nơi khác. Đã tải bản mới nhất." : error.message) : "Không lưu được thay đổi.";
  notify(message);
  resyncHandler?.();
}

function enqueue(run: () => Promise<void>, rollback: () => void) {
  inflight++;
  chain = chain
    .then(() => withRetry(run))
    .then(() => void (informed = false))
    .catch((error: unknown) => fail(error, rollback))
    .finally(() => {
      inflight--;
      if (inflight === 0) saveBase();
    });
}

/** Sends what differs between the browser and the server now. */
export async function flush(): Promise<void> {
  const store = useNotes.getState();
  if (!store.remote) return;

  for (const c of newCategories(knownCats, store.categories)) {
    knownCats.add(c.id);
    enqueue(
      async () => void (await createCategoryRemote({ id: c.id, name: c.name, color: c.color })),
      () => void knownCats.delete(c.id),
    );
  }

  const ops = diffNotes(known, store.notes);
  if (isEmptyNoteOps(ops)) return;
  const byId = new Map(store.notes.map((n) => [n.id, n]));

  for (const note of ops.create) {
    const fields = noteFieldsOf(note);
    known.set(note.id, { ...note, archivedAt: null, deletedAt: null });
    enqueue(
      async () => void versions.set(note.id, (await createNoteRemote(note.id, fields, note.src === "gmail" ? "gmail" : "manual")).note.updatedAt),
      () => void known.delete(note.id),
    );
  }
  for (const { id, fields } of ops.patch) {
    const before = known.get(id)!;
    known.set(id, applyFields(before, fields));
    enqueue(
      async () => void versions.set(id, (await patchNoteRemote(id, fields, versions.get(id))).note.updatedAt),
      () => void known.set(id, before),
    );
  }
  for (const { id, steps } of ops.lifecycle) {
    const target = byId.get(id)!;
    for (const step of steps) {
      const before = known.get(id)!;
      known.set(id, { ...before, ...stateAfter(step, before, target) });
      enqueue(
        () => lifecycleNoteRemote(id, step).then(() => undefined),
        () => void known.set(id, before),
      );
    }
  }
  for (const id of ops.remove) {
    const before = known.get(id)!;
    known.delete(id);
    enqueue(
      () =>
        deleteNoteRemote(id).then(
          () => undefined,
          (e: unknown) => {
            if (e instanceof ApiClientError && e.status === 404) return; // already gone: that is what was wanted
            throw e;
          },
        ),
      () => void known.set(id, before),
    );
  }
}

/**
 * Waits until what the browser changed in the notes has reached the server. The tasks wait for this before they send their links,
 * so that a link never reaches the server before the note it points to.
 */
export async function settleNotes(): Promise<void> {
  if (!useNotes.getState().remote) return;
  await flush();
  await chain;
}

/** The note as the server will hold it after a patch (a category change keeps `cat` in the browser's own words). */
function applyFields(note: Note, fields: Partial<ReturnType<typeof noteFieldsOf>>): Note {
  const next: Note = { ...note };
  if (fields.categoryId !== undefined) next.cat = fields.categoryId ?? INBOX_ID;
  if (fields.title !== undefined) next.title = fields.title;
  if (fields.pinned !== undefined) next.pinned = fields.pinned;
  if (fields.draft !== undefined) next.draft = fields.draft;
  if (fields.blocks !== undefined) next.blocks = fields.blocks;
  return next;
}

/** The archive and delete times the server will have after one step (it sets them; the browser's own are close enough to compare states). */
function stateAfter(step: LifecycleAction, before: Note, target: Note): Pick<Note, "archivedAt" | "deletedAt"> {
  const stamp = target.deletedAt ?? target.archivedAt ?? new Date().toISOString();
  if (step === "archive") return { archivedAt: target.archivedAt ?? stamp, deletedAt: null };
  if (step === "restore") return { archivedAt: null, deletedAt: null };
  if (step === "delete") return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: target.deletedAt ?? stamp };
  return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: null };
}

const BASE_KEY = "nexus-notes-base";

/**
 * What the server held when this browser last agreed with it, kept in the browser, so that after a reload or a spell offline the
 * browser can tell what the person changed (see mergeNotes). Written when no request is on its way.
 */
function saveBase() {
  const store = useNotes.getState();
  if (!store.syncedFor || !store.remote) return;
  try {
    window.localStorage.setItem(BASE_KEY, JSON.stringify({ userId: store.syncedFor, notes: [...known.values()], versions: Object.fromEntries(versions), categories: [...knownCats] }));
  } catch {
    /* storage full or blocked: the next load simply trusts the server more */
  }
}

function loadBase(userId: string): { notes: Note[]; versions: Record<string, string>; categories: string[] } | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? "null") as { userId?: string; notes?: Note[]; versions?: Record<string, string>; categories?: string[] } | null;
    return raw && raw.userId === userId && Array.isArray(raw.notes) ? { notes: raw.notes, versions: raw.versions ?? {}, categories: raw.categories ?? [] } : null;
  } catch {
    return null;
  }
}

const BACKUP_KEY = "nexus-notes-backup";
/** Before a browser's own notes are set aside for good (a person who is not the owner starts empty), they are kept in this browser. */
function backUp(notes: Note[], categories: NoteCategory[], syncedFor: string | null) {
  try {
    window.localStorage.setItem(`${BACKUP_KEY}-${syncedFor ?? "unsynced"}`, JSON.stringify({ savedAt: new Date().toISOString(), notes, categories }));
  } catch {
    /* storage full or blocked: nothing more to do */
  }
}

const toCategory = (c: ServerCategory): NoteCategory => ({ id: c.id, name: c.name, color: c.color });

/** The server's lists become `known`, and the merge of them with the person's own becomes what the screens show (see mergeNotes). */
function adopt(serverNotes: ServerNote[], serverCats: ServerCategory[], local: { notes: Note[]; categories: NoteCategory[] }, userId: string, edited?: Map<string, string>) {
  const base = new Map(known);
  const fromServer = serverNotes.map((s) => noteFromServer(s, edited?.get(s.id)));
  const categories = [INBOX_CATEGORY, ...mergeCategories(serverCats.map(toCategory), local.categories, knownCats)];
  const have = new Set(categories.map((c) => c.id));
  // a note whose category is gone (refused, or made in a browser that lost it) is in Hộp thư
  const notes = mergeNotes(base, local.notes, fromServer).map((n) => (n.cat === INBOX_ID || have.has(n.cat) ? n : { ...n, cat: INBOX_ID }));
  known.clear();
  versions.clear();
  for (const s of serverNotes) {
    versions.set(s.id, s.updatedAt);
    known.set(s.id, noteFromServer(s));
  }
  knownCats = new Set(serverCats.map((c) => c.id));
  adopted = true;
  useNotes.getState().replaceFromServer(notes, categories, userId);
  saveBase();
  // what the person changed here (offline, or in the first second after loading) goes to the server now, not after the pause
  if (unsynced()) schedule(0);
}

/** Splits notes into calls the server accepts: at most 100 notes and about 180 KB of text each. */
export function chunkNotes<T>(items: T[]): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  let size = 0;
  for (const item of items) {
    const n = JSON.stringify(item).length;
    if (cur.length && (cur.length >= IMPORT_CHUNK_NOTES || size + n > IMPORT_CHUNK_CHARS)) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(item);
    size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * The owner's notes and categories that only exist in this browser are sent once. The tasks that link to those notes are re-pointed
 * at the server's ids here, before the tasks themselves are synced (a link to a note that is not there any more is dropped).
 */
async function importOwn(local: { notes: Note[]; categories: NoteCategory[] }, serverNotes: ServerNote[], serverCats: ServerCategory[]) {
  const catMap = new Map<string, string | null>();
  const ownCats = local.categories.filter((c) => c.id !== INBOX_ID);
  if (ownCats.length) {
    for (const r of (await importCategoriesRemote(ownCats.map((c) => ({ localId: c.id, name: c.name, color: c.color })))).categories) catMap.set(r.localId, r.id);
  }
  const onServer = new Set(serverNotes.map((n) => n.id));
  const toSend = local.notes.filter((n) => !onServer.has(n.id));
  const serverCatIds = new Set(serverCats.map((c) => c.id));
  const idMap = new Map<string, string>();
  const items = toSend.map((n) => {
    const cat = toCategoryId(n.cat);
    return {
      localId: n.id,
      ...noteFieldsOf(n),
      categoryId: cat === null ? null : (catMap.get(cat) ?? (serverCatIds.has(cat) ? cat : null)),
      source: n.src === "gmail" ? ("gmail" as const) : ("manual" as const),
      archivedAt: n.archivedAt ?? null,
      deletedAt: n.deletedAt ?? null,
    };
  });
  for (const chunk of chunkNotes(items)) for (const r of (await importNotesRemote(chunk)).notes) idMap.set(r.localId, r.id);
  return { idMap, edited: new Map(toSend.map((n) => [idMap.get(n.id) ?? n.id, n.edited])) };
}

/**
 * Makes the browser agree with the server. The first time as a person: the owner's notes that only exist in this browser are sent to
 * the server once (everybody else starts with what the server has; their old browser copy is kept aside, see backUp); a browser that
 * last synced as somebody else never sends its notes. After that the two lists are merged: what the person changed here is kept and
 * sent, what changed elsewhere comes in. Nothing happens while a request is on its way.
 */
export function applyServerNotes(data: { userId: string; owner: boolean; notes: ServerNote[]; categories: ServerCategory[] }): Promise<void> {
  if (applying) return applying;
  const run = (async () => {
    const store = useNotes.getState();
    if (inflight > 0) return;
    let local = { notes: store.notes, categories: store.categories };
    let serverNotes = data.notes;
    let serverCats = data.categories;
    let edited: Map<string, string> | undefined;

    if (store.syncedFor !== data.userId) {
      const foreign = store.syncedFor !== null;
      const onServer = new Set(serverNotes.map((n) => n.id));
      const hasOwn = local.notes.some((n) => !onServer.has(n.id)) || local.categories.some((c) => c.id !== INBOX_ID);
      known.clear();
      knownCats = new Set();
      if (!foreign && data.owner && hasOwn) {
        const sent = await importOwn(local, serverNotes, serverCats);
        if (sent.idMap.size) {
          usePlan.setState((s) => ({ tasks: s.tasks.map((t) => (t.links.some((l) => sent.idMap.has(l)) ? { ...t, links: t.links.map((l) => sent.idMap.get(l) ?? l) } : t)) }));
        }
        [serverNotes, serverCats] = await Promise.all([fetchAllNotes(), fetchCategories()]);
        edited = sent.edited;
        local = { notes: serverNotes.map((s) => noteFromServer(s, edited?.get(s.id))), categories: [INBOX_CATEGORY, ...serverCats.map(toCategory)] };
      } else {
        if (local.notes.length || local.categories.length > 1) backUp(local.notes, local.categories, store.syncedFor);
        local = { notes: [], categories: [INBOX_CATEGORY] };
      }
      // a link to a note that does not exist (any more) would be refused by the server: drop it before the tasks are synced
      const valid = new Set(serverNotes.map((n) => n.id));
      usePlan.setState((s) => ({ tasks: s.tasks.map((t) => (t.links.some((l) => !valid.has(l)) ? { ...t, links: t.links.filter((l) => valid.has(l)) } : t)) }));
    } else if (!adopted) {
      const base = loadBase(data.userId);
      if (base) {
        for (const n of base.notes) known.set(n.id, n);
        for (const [id, v] of Object.entries(base.versions)) versions.set(id, v);
        knownCats = new Set(base.categories);
      }
    }
    adopt(serverNotes, serverCats, local, data.userId, edited);
  })();
  applying = run;
  void run.then(
    () => void (applying = null),
    () => void (applying = null),
  );
  return run;
}
