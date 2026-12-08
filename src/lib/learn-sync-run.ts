import { ApiClientError } from "@/lib/api/client";
import {
  addItemRemote,
  createDeckRemote,
  deleteDeckRemote,
  deleteItemRemote,
  fetchAllDecks,
  fetchDocuments,
  fetchTally,
  importDecksRemote,
  importDocumentsRemote,
  importTallyRemote,
  lifecycleDeckRemote,
  patchDeckRemote,
  patchItemRemote,
  putTallyRemote,
  restartResultsRemote,
  setItemRemote,
  setItemStatesRemote,
  type ServerDeck,
  type ServerDoc,
  type ServerTally,
} from "@/lib/learn-api";
import { dateToDay, deckFromServer, deckToServer, diffDecks, diffLog, docFromServer, itemToServer, logFromRows, mergeDecks, mergeLog, tallyRows } from "@/lib/learn-sync";
import { restartPass } from "@/lib/learn";
import { chunkBySize, createSyncCore, type Step } from "@/lib/sync-core";
import type { LifecycleAction } from "@/lib/tasks-api";
import { useLearn } from "@/stores/learn-store";
import type { Deck, ItemResult, LearnItem, ReviewLog } from "@/types/learn";

/**
 * Keeps the server's copy of the person's decks and review numbers in step with the browser's, through the shared engine
 * (lib/sync-core.ts), the same way as the tasks (lib/tasks-sync-run.ts). A grade is three small requests at most: where the item now
 * is in the spaced repetition, the numbers of the day, and (not every time) when the deck was last studied. The documents are not
 * sent from here: a file is added by the upload (lib/documents-upload.ts) and the server's list replaces the browser's.
 */

/** More changed items than this in one deck go in one request. */
const BULK_FROM = 8;

const known = new Map<string, Deck>();
let knownLog: ReviewLog = {};
let adopted = false;
let applying: Promise<void> | null = null;

/** The item with the result of the pass the server will have (none: the item goes back to being read from its schedule). */
function withResult(item: LearnItem, res: ItemResult | undefined): LearnItem {
  const next = { ...item };
  if (res === undefined) delete next.res;
  else next.res = res;
  return next;
}

const copyDeck = (d: Deck): Deck => ({ ...d, items: d.items.map((i) => ({ ...i })) });
const copyLog = (l: ReviewLog): ReviewLog => Object.fromEntries(Object.entries(l).map(([d, s]) => [d, Object.fromEntries(Object.entries(s).map(([k, t]) => [k, { ...t }]))]));

/** The archive and delete times the server will have after one step (it sets them; the browser's own are close enough to compare states). */
function stateAfter(step: LifecycleAction, before: Deck, target: Deck): Pick<Deck, "archivedAt" | "deletedAt"> {
  const stamp = target.deletedAt ?? target.archivedAt ?? new Date().toISOString();
  if (step === "archive") return { archivedAt: target.archivedAt ?? stamp, deletedAt: null };
  if (step === "restore") return { archivedAt: null, deletedAt: null };
  if (step === "delete") return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: target.deletedAt ?? stamp };
  return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: null }; // undo
}

function plan(): Step[] {
  const state = useLearn.getState();
  const ops = diffDecks(known, state.decks);
  const byId = new Map(state.decks.map((d) => [d.id, d]));
  const steps: Step[] = [];

  for (const deck of ops.create) {
    const body = deckToServer(deck);
    steps.push({
      apply: () => void known.set(deck.id, { ...copyDeck(deck), archivedAt: null, deletedAt: null }),
      run: async () => void (await createDeckRemote(body)),
      rollback: () => void known.delete(deck.id),
    });
  }
  for (const { id, fields } of ops.patch) {
    let before: Deck;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        const next = { ...before };
        if (fields.title !== undefined) next.title = fields.title;
        if (fields.subjectId !== undefined) next.subjectId = fields.subjectId;
        if (fields.paused !== undefined) next.paused = fields.paused;
        if (fields.pausedUntil !== undefined) next.pausedUntil = fields.pausedUntil;
        if (fields.lastAt !== undefined) next.lastAt = fields.lastAt ? Date.parse(fields.lastAt) : 0;
        known.set(id, next);
      },
      run: async () => void (await patchDeckRemote(id, fields)),
      rollback: () => void known.set(id, before),
    });
  }
  for (const { deckId, item } of ops.itemsAdd) {
    let before: Deck;
    steps.push({
      apply: () => {
        before = known.get(deckId)!;
        known.set(deckId, { ...before, items: [...before.items, { ...item }] });
      },
      run: async () => void (await addItemRemote(deckId, itemToServer(item))),
      rollback: () => void known.set(deckId, before),
    });
  }
  for (const { deckId, itemId, fields } of ops.itemsPatch) {
    let before: Deck;
    steps.push({
      apply: () => {
        before = known.get(deckId)!;
        const { ex, ...rest } = fields;
        known.set(deckId, { ...before, items: before.items.map((i) => (i.id === itemId ? { ...i, ...rest, ...(ex !== undefined ? (ex ? { ex } : { ex: undefined }) : {}) } : i)) });
      },
      run: async () => void (await patchItemRemote(deckId, itemId, fields)),
      rollback: () => void known.set(deckId, before),
    });
  }
  for (const { deckId, itemId } of ops.itemsRemove) {
    let before: Deck;
    steps.push({
      apply: () => {
        before = known.get(deckId)!;
        known.set(deckId, { ...before, items: before.items.filter((i) => i.id !== itemId) });
      },
      run: () =>
        deleteItemRemote(deckId, itemId).then(
          () => undefined,
          (e: unknown) => {
            if (e instanceof ApiClientError && e.status === 404) return; // already gone: that is what was wanted
            throw e;
          },
        ),
      rollback: () => void known.set(deckId, before),
    });
  }
  for (const id of ops.restart) {
    let before: Deck;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        known.set(id, { ...before, items: restartPass(before.items) });
      },
      run: async () => void (await restartResultsRemote(id)),
      rollback: () => void known.set(id, before),
    });
  }
  // many items of one deck at once (a spread of overdue items, an answer after a new pass on top of it): one request for the deck, in place of the 120 a minute the server allows
  const perDeck = new Map<string, typeof ops.items>();
  for (const op of ops.items) perDeck.set(op.deckId, [...(perDeck.get(op.deckId) ?? []), op]);
  const bulk = new Set([...perDeck].filter(([, list]) => list.length > BULK_FROM).map(([deckId]) => deckId));
  for (const deckId of bulk) {
    const list = perDeck.get(deckId)!;
    let before: Deck;
    steps.push({
      apply: () => {
        before = known.get(deckId)!;
        const byId = new Map(list.map((o) => [o.itemId, o.state]));
        known.set(deckId, { ...before, items: before.items.map((i) => { const st = byId.get(i.id); return st ? withResult({ ...i, ease: st.ease, ivl: st.ivl, dueDay: dateToDay(st.dueDate) }, st.res) : i; }) });
      },
      run: async () => void (await setItemStatesRemote(deckId, list.map((o) => ({ id: o.itemId, ...o.state })))),
      rollback: () => void known.set(deckId, before),
    });
  }
  for (const { deckId, itemId, state: item } of ops.items) {
    if (bulk.has(deckId)) continue;
    let before: Deck;
    steps.push({
      apply: () => {
        before = known.get(deckId)!;
        const day = dateToDay(item.dueDate);
        known.set(deckId, { ...before, items: before.items.map((i) => (i.id === itemId ? withResult({ ...i, ease: item.ease, ivl: item.ivl, dueDay: day }, item.res) : i)) });
      },
      run: async () => void (await setItemRemote(deckId, itemId, item)),
      rollback: () => void known.set(deckId, before),
    });
  }
  for (const { id, steps: sequence } of ops.lifecycle) {
    const target = byId.get(id)!;
    for (const step of sequence) {
      let before: Deck;
      steps.push({
        apply: () => {
          before = known.get(id)!;
          known.set(id, { ...before, ...stateAfter(step, before, target) });
        },
        run: () => lifecycleDeckRemote(id, step).then(() => undefined),
        rollback: () => void known.set(id, before),
      });
    }
  }
  for (const id of ops.remove) {
    let before: Deck;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        known.delete(id);
      },
      run: () =>
        deleteDeckRemote(id).then(
          () => undefined,
          (e: unknown) => {
            if (e instanceof ApiClientError && e.status === 404) return; // already gone: that is what was wanted
            throw e;
          },
        ),
      rollback: () => void known.set(id, before),
    });
  }
  for (const row of diffLog(knownLog, state.log)) {
    const key = String(dateToDay(row.day));
    const subject = row.subjectId ?? "";
    let before: ReviewLog;
    steps.push({
      apply: () => {
        before = knownLog;
        knownLog = copyLog(knownLog);
        (knownLog[key] ??= {})[subject] = { n: row.n, right: row.right, ...(row.fresh ? { fresh: row.fresh } : {}) };
      },
      run: async () => void (await putTallyRemote(row)),
      rollback: () => void (knownLog = before),
    });
  }
  return steps;
}

const core = createSyncCore({
  isRemote: () => useLearn.getState().remote,
  subscribe: (onChange) => void useLearn.subscribe((state, prev) => (state.decks !== prev.decks || state.log !== prev.log) && onChange()),
  plan,
  onSettled: () => saveBase(),
  messages: { offline: "Chưa lưu được việc học lên máy chủ. Nexus sẽ thử lại.", conflict: "Bộ thẻ này đã được sửa ở nơi khác. Đã tải bản mới nhất." },
});

export const setLearnResyncHandler = core.setResync;
export const pendingLearnRequests = core.pending;
export const hasUnsyncedLearn = core.unsynced;
export const flushLearn = core.flush;
export const startLearnSync = core.start;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetLearnSync() {
  core.reset();
  known.clear();
  knownLog = {};
  adopted = false;
  applying = null;
}

const BASE_KEY = "nexus-learn-base";

/** What the server held when this browser last agreed with it, kept in the browser (see mergeDecks, mergeLog). Written when no request is on its way. */
function saveBase() {
  const store = useLearn.getState();
  if (!store.syncedFor || !store.remote) return;
  try {
    window.localStorage.setItem(BASE_KEY, JSON.stringify({ userId: store.syncedFor, decks: [...known.values()], log: knownLog }));
  } catch {
    /* storage full or blocked: the next load simply trusts the server more */
  }
}

function loadBase(userId: string): { decks: Deck[]; log: ReviewLog } | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? "null") as { userId?: string; decks?: Deck[]; log?: ReviewLog } | null;
    return raw && raw.userId === userId && Array.isArray(raw.decks) ? { decks: raw.decks, log: raw.log ?? {} } : null;
  } catch {
    return null;
  }
}

/** The server's lists become `known`; what the screens show is the merge of them with the person's own. The documents are the server's list as it is. */
function adopt(server: { decks: Deck[]; docs: ReturnType<typeof docFromServer>[]; log: ReviewLog }, local: { decks: Deck[]; log: ReviewLog }, userId: string) {
  const decks = mergeDecks(new Map(known), local.decks, server.decks);
  const log = mergeLog(knownLog, local.log, server.log);
  known.clear();
  for (const d of server.decks) known.set(d.id, copyDeck(d));
  knownLog = copyLog(server.log);
  adopted = true;
  useLearn.getState().replaceFromServer({ decks, docs: server.docs, log }, userId);
  saveBase();
  // what the person did here (offline, or in the first second after loading) goes to the server now, not after the pause
  if (core.unsynced()) core.schedule(0);
}

const BACKUP_KEY = "nexus-learn-backup";
/** Before a browser's own material is set aside for good (a person who is not the owner starts empty), it is kept in this browser. */
function backUp(decks: Deck[], docs: unknown[], log: ReviewLog, syncedFor: string | null) {
  try {
    window.localStorage.setItem(`${BACKUP_KEY}-${syncedFor ?? "unsynced"}`, JSON.stringify({ savedAt: new Date().toISOString(), decks, docs, log }));
  } catch {
    /* storage full or blocked: nothing more to do */
  }
}

export type ServerLearn = { userId: string; owner: boolean; decks: ServerDeck[]; docs: ServerDoc[]; entries: ServerTally[] };

/**
 * Makes the browser agree with the server. The first time as a person: the owner's decks (with their schedule), documents noted
 * down and review numbers that only exist in this browser are sent once (everybody else starts with what the server has; their old
 * browser copy is kept aside, see backUp); a browser that last synced as somebody else never sends its material. After that the
 * two are merged: what the person did here is kept and sent, what changed elsewhere comes in.
 */
export function applyServerLearn(data: ServerLearn): Promise<void> {
  if (applying) return applying;
  const run = (async () => {
    const store = useLearn.getState();
    if (core.pending() > 0) return;
    let local = { decks: store.decks, log: store.log };
    let server = { decks: data.decks.map(deckFromServer), docs: data.docs.map(docFromServer), log: logFromRows(data.entries) };

    if (store.syncedFor !== data.userId) {
      const foreign = store.syncedFor !== null;
      const onServer = new Set(server.decks.map((d) => d.id));
      const decksToSend = local.decks.filter((d) => !onServer.has(d.id));
      const docsToSend = store.docs.filter((d) => !data.docs.some((s) => s.id === d.id));
      const rows = tallyRows(local.log);
      known.clear();
      knownLog = {};
      // only into an empty account: when the server already has decks or documents another browser did the import, and a second one would make every one twice
      const accountEmpty = server.decks.length === 0 && data.docs.length === 0;
      if (!foreign && data.owner && accountEmpty && (decksToSend.length || docsToSend.length || rows.length)) {
        const items = decksToSend.map((d) => ({ localId: d.id, ...deckToServerNoId(d), archivedAt: d.archivedAt ?? null, deletedAt: d.deletedAt ?? null }));
        for (const chunk of chunkBySize(items, 50, 150_000)) await importDecksRemote(chunk);
        for (const chunk of chunkBySize(docsToSend, 200, 150_000)) {
          await importDocumentsRemote(chunk.map((d) => ({ localId: d.id, name: d.name, ext: d.ext, subjectId: d.subjectId, addedAt: new Date(d.addedAt).toISOString() })));
        }
        for (const chunk of chunkBySize(rows, 600, 150_000)) await importTallyRemote(chunk);
        const [decks, docs, entries] = await Promise.all([fetchAllDecks(), fetchDocuments(), fetchTally()]);
        server = { decks: decks.map(deckFromServer), docs: docs.map(docFromServer), log: logFromRows(entries) };
        local = { decks: server.decks, log: server.log };
      } else {
        if (store.decks.length || store.docs.length || rows.length) backUp(store.decks, store.docs, store.log, store.syncedFor);
        local = { decks: [], log: {} };
      }
    } else if (!adopted) {
      const base = loadBase(data.userId);
      if (base) {
        for (const d of base.decks) known.set(d.id, d);
        knownLog = base.log;
      }
    }
    adopt(server, local, data.userId);
  })();
  applying = run;
  void run.then(
    () => void (applying = null),
    () => void (applying = null),
  );
  return run;
}

/** A deck for an import: everything but its id (the server makes new ones). */
function deckToServerNoId(d: Deck) {
  const body: Partial<ReturnType<typeof deckToServer>> = deckToServer(d);
  delete body.id;
  return body as Omit<ReturnType<typeof deckToServer>, "id">;
}
