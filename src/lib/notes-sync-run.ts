import { INBOX_CATEGORY, INBOX_ID, NOTE_CATEGORY_RESERVED_NAME } from "@/config/notes";
import { ApiClientError } from "@/lib/api/client";
import {
  createCategoryRemote,
  createNoteRemote,
  deleteCategoryRemote,
  deleteNoteRemote,
  fetchAllNotes,
  fetchCategories,
  importCategoriesRemote,
  importNotesRemote,
  lifecycleNoteRemote,
  patchCategoryRemote,
  patchNoteRemote,
  type ServerCategory,
  type ServerNote,
} from "@/lib/notes-api";
import { changedCategories, diffNotes, mergeCategories, mergeNotes, newCategories, noteFieldsOf, noteFromServer, removedCategories, toCategoryId, type CategoryInfo } from "@/lib/notes-sync";
import { chunkBySize, createSyncCore, type Step } from "@/lib/sync-core";
import type { LifecycleAction } from "@/lib/tasks-api";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import type { Note, NoteCategory } from "@/types/nexus";

/**
 * Keeps the server's copy of the person's notes and categories in step with the browser's. The same idea as the tasks
 * (lib/tasks-sync-run.ts), through the shared engine (lib/sync-core.ts): it works out what differs from what the server was last
 * known to hold and sends it; the server stays the truth. A category is sent before the notes that are in it.
 */

const known = new Map<string, Note>();
const versions = new Map<string, string>();
let knownCats = new Map<string, CategoryInfo>();
let adopted = false;
let applying: Promise<void> | null = null;

function plan(): Step[] {
  const store = useNotes.getState();
  const steps: Step[] = [];

  for (const c of newCategories(knownCats, store.categories)) {
    steps.push({
      apply: () => void knownCats.set(c.id, { name: c.name, color: c.color }),
      run: async () => void (await createCategoryRemote({ id: c.id, name: c.name, color: c.color })),
      rollback: () => void knownCats.delete(c.id),
    });
  }
  for (const { id, patch } of changedCategories(knownCats, store.categories)) {
    let before: CategoryInfo | undefined;
    steps.push({
      apply: () => {
        before = knownCats.get(id);
        knownCats.set(id, { ...before, ...patch });
      },
      run: async () => void (await patchCategoryRemote(id, patch)),
      rollback: () => void (before ? knownCats.set(id, before) : knownCats.delete(id)),
    });
  }

  const ops = diffNotes(known, store.notes);
  const byId = new Map(store.notes.map((n) => [n.id, n]));
  for (const note of ops.create) {
    const fields = noteFieldsOf(note);
    steps.push({
      apply: () => void known.set(note.id, { ...note, archivedAt: null, deletedAt: null }),
      run: async () => void versions.set(note.id, (await createNoteRemote(note.id, fields, note.src === "gmail" ? "gmail" : "manual")).note.updatedAt),
      rollback: () => void known.delete(note.id),
    });
  }
  for (const { id, fields } of ops.patch) {
    let before: Note;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        known.set(id, applyFields(before, fields));
      },
      run: async () => void versions.set(id, (await patchNoteRemote(id, fields, versions.get(id))).note.updatedAt),
      rollback: () => void known.set(id, before),
    });
  }
  for (const { id, steps: sequence } of ops.lifecycle) {
    const target = byId.get(id)!;
    for (const step of sequence) {
      let before: Note;
      steps.push({
        apply: () => {
          before = known.get(id)!;
          known.set(id, { ...before, ...stateAfter(step, before, target) });
        },
        run: () => lifecycleNoteRemote(id, step).then(() => undefined),
        rollback: () => void known.set(id, before),
      });
    }
  }
  for (const id of ops.remove) {
    let before: Note;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        known.delete(id);
      },
      run: () =>
        deleteNoteRemote(id).then(
          () => undefined,
          (e: unknown) => {
            if (e instanceof ApiClientError && e.status === 404) return; // already gone: that is what was wanted
            throw e;
          },
        ),
      rollback: () => void known.set(id, before),
    });
  }
  // a deleted category goes last: its notes were moved to Hộp thư by the patches above, so nothing is left in it
  for (const id of removedCategories(knownCats, store.categories)) {
    let before: CategoryInfo | undefined;
    steps.push({
      apply: () => {
        before = knownCats.get(id);
        knownCats.delete(id);
      },
      run: () =>
        deleteCategoryRemote(id).then(
          () => undefined,
          (e: unknown) => {
            if (e instanceof ApiClientError && e.status === 404) return; // already gone: that is what was wanted
            throw e;
          },
        ),
      rollback: () => void (before ? knownCats.set(id, before) : knownCats.delete(id)),
    });
  }
  return steps;
}

const core = createSyncCore({
  isRemote: () => useNotes.getState().remote,
  subscribe: (onChange) => void useNotes.subscribe((state, prev) => (state.notes !== prev.notes || state.categories !== prev.categories) && onChange()),
  plan,
  onSettled: () => saveBase(),
  messages: { offline: "Chưa lưu được ghi chú lên máy chủ. Nexus sẽ thử lại.", conflict: "Ghi chú này đã được sửa ở nơi khác. Đã tải bản mới nhất." },
});

export const setNotesResyncHandler = core.setResync;
export const pendingNoteRequests = core.pending;
export const hasUnsyncedNotes = core.unsynced;
export const flush = core.flush;
export const startNoteSync = core.start;
/**
 * Waits until what the browser changed in the notes has reached the server. The tasks wait for this before they send their links,
 * so that a link never reaches the server before the note it points to.
 */
export const settleNotes = core.settle;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetNoteSync() {
  core.reset();
  known.clear();
  versions.clear();
  knownCats = new Map();
  adopted = false;
  applying = null;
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
    window.localStorage.setItem(BASE_KEY, JSON.stringify({ userId: store.syncedFor, notes: [...known.values()], versions: Object.fromEntries(versions), categories: [...knownCats].map(([id, info]) => ({ id, ...info })) }));
  } catch {
    /* storage full or blocked: the next load simply trusts the server more */
  }
}

type BaseCategory = string | ({ id: string } & CategoryInfo);

function loadBase(userId: string): { notes: Note[]; versions: Record<string, string>; categories: BaseCategory[] } | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? "null") as { userId?: string; notes?: Note[]; versions?: Record<string, string>; categories?: BaseCategory[] } | null;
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
  // Hộp thư is no category of the server. A row with that name (an older version made one when an email was saved) is not shown next
  // to the real Hộp thư: its notes are in Hộp thư here, and the next sync clears the category of each on the server.
  const ghost = new Set(serverCats.filter((c) => c.name.trim().toLocaleLowerCase("vi") === NOTE_CATEGORY_RESERVED_NAME.toLocaleLowerCase("vi")).map((c) => c.id));
  const fromServer = serverNotes.map((s) => noteFromServer(s.categoryId && ghost.has(s.categoryId) ? { ...s, categoryId: null } : s, edited?.get(s.id)));
  const categories = [INBOX_CATEGORY, ...mergeCategories(serverCats.filter((c) => !ghost.has(c.id)).map(toCategory), local.categories, new Set(knownCats.keys()))];
  const have = new Set(categories.map((c) => c.id));
  // a note whose category is gone (refused, or made in a browser that lost it) is in Hộp thư
  const notes = mergeNotes(base, local.notes, fromServer).map((n) => (n.cat === INBOX_ID || have.has(n.cat) ? n : { ...n, cat: INBOX_ID }));
  known.clear();
  versions.clear();
  for (const s of serverNotes) {
    versions.set(s.id, s.updatedAt);
    known.set(s.id, noteFromServer(s));
  }
  knownCats = new Map(serverCats.map((c) => [c.id, { name: c.name, color: c.color }]));
  adopted = true;
  useNotes.getState().replaceFromServer(notes, categories, userId);
  saveBase();
  // what the person changed here (offline, or in the first second after loading) goes to the server now, not after the pause
  if (core.unsynced()) core.schedule(0);
}

/** Splits notes into calls the server accepts: at most 100 notes and about 180 KB of text each. */
export const chunkNotes = <T,>(items: T[]): T[][] => chunkBySize(items);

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
    if (core.pending() > 0) return;
    let local = { notes: store.notes, categories: store.categories };
    let serverNotes = data.notes;
    let serverCats = data.categories;
    let edited: Map<string, string> | undefined;

    if (store.syncedFor !== data.userId) {
      const foreign = store.syncedFor !== null;
      const onServer = new Set(serverNotes.map((n) => n.id));
      const hasOwn = local.notes.some((n) => !onServer.has(n.id)) || local.categories.some((c) => c.id !== INBOX_ID);
      known.clear();
      knownCats = new Map();
      // only into an empty account: when the server already has notes another browser did the import, and a second one would make every note twice
      if (!foreign && data.owner && hasOwn && serverNotes.length === 0) {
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
        knownCats = new Map(base.categories.map((c) => (typeof c === "string" ? [c, {}] : [c.id, { name: c.name, color: c.color }])));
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
