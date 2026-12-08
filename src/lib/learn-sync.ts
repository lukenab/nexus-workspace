import type { ItemContent, ItemState, ServerDeck, ServerDoc, ServerItem, ServerTally } from "@/lib/learn-api";
import type { LifecycleAction } from "@/lib/tasks-api";
import { lifecycleSteps } from "@/lib/tasks-sync";
import type { Deck, LearnDoc, LearnItem, ReviewLog, Tally } from "@/types/learn";

const DAY_MS = 86_400_000;

/** A day number (days since 1970-01-01, see `learnDay`) as the date the server keeps, and back. */
export const dayToDate = (day: number): string => new Date(day * DAY_MS).toISOString().slice(0, 10);
export const dateToDay = (date: string): number => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);

/* ---------- a deck as the server and the browser see it ---------- */

export const itemFromServer = (s: ServerItem): LearnItem => ({
  id: s.id,
  q: s.q,
  a: s.a,
  ...(s.opts ? { opts: [...s.opts] } : {}),
  ...(s.ans !== undefined ? { ans: s.ans } : {}),
  ...(s.multi && s.multi.length >= 2 ? { multi: [...s.multi] } : {}),
  ...(s.ex ? { ex: s.ex } : {}),
  ...(s.img ? { img: s.img } : {}),
  ease: s.ease,
  ivl: s.ivl,
  dueDay: dateToDay(s.dueDate),
  ...(s.res !== undefined ? { res: s.res } : {}),
});

export const itemToServer = (i: LearnItem): ServerItem => ({
  id: i.id,
  q: i.q,
  a: i.a,
  ...(i.opts ? { opts: [...i.opts] } : {}),
  ...(i.ans !== undefined ? { ans: i.ans } : {}),
  ...(i.multi && i.multi.length >= 2 ? { multi: [...i.multi] } : {}),
  ...(i.ex ? { ex: i.ex } : {}),
  ...(i.img ? { img: i.img } : {}),
  ease: i.ease,
  ivl: i.ivl,
  dueDate: dayToDate(i.dueDay),
  ...(i.res !== undefined ? { res: i.res } : {}),
});

export const deckFromServer = (s: ServerDeck): Deck => ({
  id: s.id,
  subjectId: s.subjectId,
  title: s.title,
  kind: s.kind,
  items: s.items.map(itemFromServer),
  lastAt: s.lastAt ? Date.parse(s.lastAt) : 0,
  archivedAt: s.archivedAt,
  deletedAt: s.deletedAt,
  ...(s.paused ? { paused: true, pausedUntil: s.pausedUntil ?? null } : {}),
});

export const docFromServer = (s: ServerDoc): LearnDoc => ({ id: s.id, name: s.name, subjectId: s.subjectId, ext: s.ext, addedAt: Date.parse(s.createdAt), hasFile: s.hasFile, size: s.sizeBytes });

/** What the browser holds of a deck for the server: the whole deck, for a create or an import. */
export const deckToServer = (d: Deck) => ({
  id: d.id,
  subjectId: d.subjectId,
  title: d.title,
  kind: d.kind,
  lastAt: d.lastAt > 0 ? new Date(d.lastAt).toISOString() : null,
  items: d.items.map(itemToServer),
  ...(d.paused ? { paused: true, pausedUntil: d.pausedUntil ?? null } : {}),
});

/** The parts of a deck that are changed with a patch (the items go one at a time). */
export const deckFieldsOf = (d: Deck) => ({ subjectId: d.subjectId, title: d.title, paused: d.paused === true, pausedUntil: d.paused ? (d.pausedUntil ?? null) : null });
const DECK_FIELD_KEYS = ["subjectId", "title", "paused", "pausedUntil"] as const;

/** "Last studied" changes with every answer: it is only sent when it moved by more than this (the order of "Tiếp tục học" does not need seconds). */
const LAST_AT_SLACK_MS = 5 * 60_000;

/** Where an item is in the schedule, and in the pass of the bar (`res`): the three numbers of the schedule and the result go together. */
const stateOf = (i: LearnItem) => `${i.ease}|${i.ivl}|${i.dueDay}|${i.res ?? "-"}`;
const scheduleOf = (i: LearnItem) => `${i.ease}|${i.ivl}|${i.dueDay}`;

/** What is written on an item: compared to see what to send when somebody edits a card or a question. */
const CONTENT_KEYS = ["q", "a", "opts", "ans", "multi", "ex", "img"] as const;
const contentOf = (i: LearnItem) => ({ q: i.q, a: i.a, opts: i.opts ?? null, ans: i.ans ?? null, multi: i.multi ?? null, ex: i.ex ?? "", img: i.img ?? "" });
const contentKey = (i: LearnItem) => JSON.stringify(contentOf(i));
/** The fields that differ, as the PATCH route takes them (an explanation or a picture taken away is ""; options never go away, a deck keeps its kind). */
function contentPatch(now: LearnItem, was: LearnItem): Partial<ItemContent> {
  const n = contentOf(now);
  const w = contentOf(was);
  const out: Partial<ItemContent> = {};
  for (const key of CONTENT_KEYS) {
    if (JSON.stringify(n[key]) === JSON.stringify(w[key])) continue;
    if (key === "opts" && n.opts) out.opts = n.opts;
    else if (key === "ans" && n.ans !== null) out.ans = n.ans;
    else if (key === "multi") out.multi = n.multi ?? [];
    else if (key === "q" || key === "a" || key === "ex" || key === "img") out[key] = n[key];
  }
  return out;
}

/* ---------- what to send ---------- */

export type DeckOps = {
  create: Deck[];
  patch: { id: string; fields: Partial<ReturnType<typeof deckFieldsOf>> & { lastAt?: string | null } }[];
  items: { deckId: string; itemId: string; state: ItemState }[];
  /** Decks that started a new pass ("Bắt đầu lại"): all their items are "not done yet" now, which is one request instead of one for each item. */
  restart: string[];
  /** Cards or questions made in a deck the server already has, edited there, or taken out of it. */
  itemsAdd: { deckId: string; item: LearnItem }[];
  itemsPatch: { deckId: string; itemId: string; fields: Partial<ItemContent> }[];
  itemsRemove: { deckId: string; itemId: string }[];
  lifecycle: { id: string; steps: LifecycleAction[] }[];
  remove: string[];
};

/** What has to be sent so that the server holds the decks the browser holds now (see diffTasks: the same idea). */
export function diffDecks(known: Map<string, Deck>, current: Deck[]): DeckOps {
  const ops: DeckOps = { create: [], patch: [], items: [], restart: [], itemsAdd: [], itemsPatch: [], itemsRemove: [], lifecycle: [], remove: [] };
  const seen = new Set<string>();
  for (const deck of current) {
    seen.add(deck.id);
    const before = known.get(deck.id);
    if (!before) {
      ops.create.push(deck);
      const steps = lifecycleSteps({}, deck);
      if (steps.length) ops.lifecycle.push({ id: deck.id, steps });
      continue;
    }
    const fields: DeckOps["patch"][number]["fields"] = {};
    const now = deckFieldsOf(deck);
    const was = deckFieldsOf(before);
    for (const key of DECK_FIELD_KEYS) if (now[key] !== was[key]) (fields as Record<string, unknown>)[key] = now[key];
    if (Math.abs(deck.lastAt - before.lastAt) >= LAST_AT_SLACK_MS) fields.lastAt = deck.lastAt > 0 ? new Date(deck.lastAt).toISOString() : null;
    if (Object.keys(fields).length) ops.patch.push({ id: deck.id, fields });
    const was2 = new Map(before.items.map((i) => [i.id, i]));
    // a new pass ("Bắt đầu lại"): items that only went back to "not done yet" (their schedule is the same) are one request for the deck, not one each
    const backToZero = (item: LearnItem) => {
      const b = was2.get(item.id);
      return b !== undefined && item.res === 0 && b.res !== 0 && scheduleOf(b) === scheduleOf(item);
    };
    const restarted = deck.items.filter(backToZero).length >= 2;
    if (restarted) ops.restart.push(deck.id);
    for (const item of deck.items) {
      const b = was2.get(item.id);
      if (!b) {
        ops.itemsAdd.push({ deckId: deck.id, item });
        continue;
      }
      if (contentKey(b) !== contentKey(item)) ops.itemsPatch.push({ deckId: deck.id, itemId: item.id, fields: contentPatch(item, b) });
      if (stateOf(b) === stateOf(item)) continue;
      if (restarted && backToZero(item)) continue;
      ops.items.push({ deckId: deck.id, itemId: item.id, state: { ease: item.ease, ivl: item.ivl, dueDate: dayToDate(item.dueDay), ...(item.res !== undefined ? { res: item.res } : {}) } });
    }
    const now2 = new Set(deck.items.map((i) => i.id));
    for (const b of before.items) if (!now2.has(b.id)) ops.itemsRemove.push({ deckId: deck.id, itemId: b.id });
    const steps = lifecycleSteps(before, deck);
    if (steps.length) ops.lifecycle.push({ id: deck.id, steps });
  }
  for (const id of known.keys()) if (!seen.has(id)) ops.remove.push(id);
  return ops;
}

export const isEmptyDeckOps = (o: DeckOps) => !o.create.length && !o.patch.length && !o.items.length && !o.restart.length && !o.itemsAdd.length && !o.itemsPatch.length && !o.itemsRemove.length && !o.lifecycle.length && !o.remove.length;

/** The review numbers (day number → subject → tally) as a list of rows the server keeps, and back. */
export function tallyRows(log: ReviewLog): ServerTally[] {
  const rows: ServerTally[] = [];
  for (const [day, subjects] of Object.entries(log)) {
    for (const [subject, t] of Object.entries(subjects)) rows.push({ day: dayToDate(Number(day)), subjectId: subject === "" ? null : subject, n: t.n, right: t.right, ...(t.fresh ? { fresh: t.fresh } : {}) });
  }
  return rows;
}
export function logFromRows(rows: ServerTally[]): ReviewLog {
  const log: ReviewLog = {};
  for (const r of rows) {
    const key = String(dateToDay(r.day));
    (log[key] ??= {})[r.subjectId ?? ""] = { n: r.n, right: r.right, ...(r.fresh ? { fresh: r.fresh } : {}) };
  }
  return log;
}

/** The days (and subjects) whose numbers the browser holds differently from `known`. Days the browser has dropped (older than it keeps) are not "changes". */
export function diffLog(known: ReviewLog, current: ReviewLog): ServerTally[] {
  const out: ServerTally[] = [];
  for (const row of tallyRows(current)) {
    const was = known[String(dateToDay(row.day))]?.[row.subjectId ?? ""];
    if (!was || was.n !== row.n || was.right !== row.right || (was.fresh ?? 0) !== (row.fresh ?? 0)) out.push(row);
  }
  return out;
}

/* ---------- meeting the server again ---------- */

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The browser meets the server again after a while (see mergeTasks, the same idea): the title and the subject of a deck, and each item's
 * place in the spaced repetition (its three numbers and its result in the pass together), go the way of whoever changed them since `base`; "last studied" is the
 * later of the two. A deck the browser removed stays removed, one removed elsewhere is gone, one made offline is kept, one made
 * elsewhere is added. Without a base the server wins.
 */
export function mergeDecks(base: Map<string, Deck>, local: Deck[], server: Deck[]): Deck[] {
  const hasBase = base.size > 0;
  const localById = new Map(local.map((d) => [d.id, d]));
  const out: Deck[] = [];
  for (const s of server) {
    const l = localById.get(s.id);
    const b = base.get(s.id);
    if (!l) {
      if (!b || !hasBase) out.push(s);
      continue;
    }
    if (!b) {
      out.push(s);
      continue;
    }
    const merged: Deck = { ...s, items: s.items.map((i) => ({ ...i })) };
    const lf = deckFieldsOf(l);
    const bf = deckFieldsOf(b);
    for (const key of DECK_FIELD_KEYS) if (!same(lf[key], bf[key])) (merged as unknown as Record<string, unknown>)[key] = lf[key];
    merged.lastAt = Math.max(l.lastAt, s.lastAt);
    const localItems = new Map(l.items.map((i) => [i.id, i]));
    const baseItems = new Map(b.items.map((i) => [i.id, i]));
    // an item taken out here since the base stays out; one the server has lost since the base is gone (it is not in `merged` to begin with)
    merged.items = merged.items
      .filter((item) => !(baseItems.has(item.id) && !localItems.has(item.id)))
      .map((item) => {
        const li = localItems.get(item.id);
        const bi = baseItems.get(item.id);
        if (!li || !bi) return item;
        let out = item;
        // what is written: the browser's wherever it changed it since the base, the server's elsewhere
        if (contentKey(li) !== contentKey(bi)) {
          const lc = contentOf(li);
          const bc = contentOf(bi);
          const sc = contentOf(item);
          const pickc = <K extends keyof typeof lc>(k: K) => (JSON.stringify(lc[k]) !== JSON.stringify(bc[k]) ? lc[k] : sc[k]);
          const opts = pickc("opts");
          const ans = pickc("ans");
          const multi = pickc("multi");
          const ex = pickc("ex");
          const img = pickc("img");
          out = { ...out, q: pickc("q") as string, a: pickc("a") as string, ...(opts ? { opts: opts as string[] } : {}), ...(ans !== null ? { ans: ans as number } : {}), ...(multi ? { multi: multi as number[] } : {}), ...(ex ? { ex: ex as string } : {}), ...(img ? { img: img as string } : {}) };
          if (!opts) delete out.opts;
          if (ans === null) delete out.ans;
          if (!multi) delete out.multi;
          if (!ex) delete out.ex;
          if (!img) delete out.img;
        }
        if (stateOf(li) !== stateOf(bi)) {
          out = { ...out, ease: li.ease, ivl: li.ivl, dueDay: li.dueDay };
          if (li.res !== undefined) out.res = li.res;
          else delete out.res;
        }
        return out;
      });
    // items made in the browser since the base (the server has not seen them) are kept
    const onServerItems = new Set(s.items.map((i) => i.id));
    for (const li of l.items) if (!baseItems.has(li.id) && !onServerItems.has(li.id)) merged.items.push({ ...li });
    if (lifecycleSteps(b, l).length) {
      merged.archivedAt = l.archivedAt ?? null;
      merged.deletedAt = l.deletedAt ?? null;
    }
    out.push(merged);
  }
  const onServer = new Set(server.map((d) => d.id));
  for (const l of local) if (!onServer.has(l.id) && !(hasBase && base.has(l.id))) out.push(l);
  return out;
}

/**
 * The review numbers are counters, so two browsers that each reviewed some items add up: for each day and subject the result is the
 * server's number plus what this browser added since `base`. Without a base the server wins.
 */
export function mergeLog(base: ReviewLog, local: ReviewLog, server: ReviewLog): ReviewLog {
  const hasBase = Object.keys(base).length > 0;
  const out: ReviewLog = {};
  for (const [day, subjects] of Object.entries(server)) out[day] = Object.fromEntries(Object.entries(subjects).map(([k, t]) => [k, { ...t }]));
  if (!hasBase) {
    for (const [day, subjects] of Object.entries(local)) for (const [k, t] of Object.entries(subjects)) if (!out[day]?.[k]) (out[day] ??= {})[k] = { ...t };
    return out;
  }
  for (const [day, subjects] of Object.entries(local)) {
    for (const [k, l] of Object.entries(subjects)) {
      const b: Tally = base[day]?.[k] ?? { n: 0, right: 0 };
      const dn = l.n - b.n;
      const dr = l.right - b.right;
      const df = (l.fresh ?? 0) - (b.fresh ?? 0);
      if (dn === 0 && dr === 0 && df === 0) continue;
      const s: Tally = out[day]?.[k] ?? { n: 0, right: 0 };
      const n = Math.max(0, s.n + dn);
      const fresh = Math.min(n, Math.max(0, (s.fresh ?? 0) + df));
      (out[day] ??= {})[k] = { n, right: Math.min(n, Math.max(0, s.right + dr)), ...(fresh > 0 ? { fresh } : {}) };
    }
  }
  return out;
}
