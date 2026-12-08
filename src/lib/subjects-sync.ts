import { normalizeSubjectName } from "@/lib/subjects";
import type { Deck, LearnDoc, ReviewLog } from "@/types/learn";
import type { PlanTask } from "@/types/nexus";
import type { Subject } from "@/types/subjects";

const keyOf = (name: string) => normalizeSubjectName(name).normalize("NFC").toLowerCase();

export type SyncPlan = {
  /** The subjects in this browser were last synced with somebody else: they are not this person's and are never imported. */
  foreign: boolean;
  /** Local id → the id the server already has (same id or same name). */
  idMap: Record<string, string>;
  /** Local subjects the server does not have yet. */
  toImport: Subject[];
};

/**
 * The first time a browser talks to the server as a person: which of the subjects it holds are already on the server, and
 * which have to be sent. A subject counts as there when its id is, or when a subject of the same name is (ignoring case). When the
 * browser last synced as somebody else (`syncedFor`), what it holds belongs to that person, so nothing is imported (a shared
 * computer must never give one person's subjects to another).
 */
export function planSubjectSync(input: { local: Subject[]; server: Subject[]; syncedFor: string | null; userId: string }): SyncPlan {
  if (input.syncedFor !== null && input.syncedFor !== input.userId) return { foreign: true, idMap: {}, toImport: [] };
  const byId = new Set(input.server.map((s) => s.id));
  const byName = new Map(input.server.map((s) => [keyOf(s.name), s.id]));
  const idMap: Record<string, string> = {};
  const toImport: Subject[] = [];
  for (const s of input.local) {
    if (byId.has(s.id)) continue;
    const sameName = byName.get(keyOf(s.name));
    if (sameName) idMap[s.id] = sameName;
    else toImport.push(s);
  }
  return { foreign: false, idMap, toImport };
}

export type SubjectRefs = { tasks: PlanTask[]; decks: Deck[]; docs: LearnDoc[]; log: ReviewLog };

/** Points tasks, decks, documents and the review history at the new ids of subjects. Returns only what changed. */
export function remapSubjectIds(data: SubjectRefs, idMap: Record<string, string>): { [K in keyof SubjectRefs]: SubjectRefs[K] | null } {
  const swap = (id: string | null) => (id !== null && idMap[id] !== undefined ? idMap[id] : id);
  const changed = <T extends { subjectId: string | null }>(items: T[]): T[] | null => {
    let any = false;
    const next = items.map((i) => {
      const id = swap(i.subjectId);
      if (id === i.subjectId) return i;
      any = true;
      return { ...i, subjectId: id };
    });
    return any ? next : null;
  };
  let logChanged = false;
  const log: ReviewLog = {};
  for (const [day, bySubject] of Object.entries(data.log)) {
    const next: Record<string, { n: number; right: number; fresh?: number }> = {};
    for (const [id, tally] of Object.entries(bySubject)) {
      const to = id === "" ? "" : (idMap[id] ?? id);
      if (to !== id) logChanged = true;
      const t = next[to] ?? { n: 0, right: 0 };
      next[to] = { n: t.n + tally.n, right: t.right + tally.right, ...((t.fresh ?? 0) + (tally.fresh ?? 0) > 0 ? { fresh: (t.fresh ?? 0) + (tally.fresh ?? 0) } : {}) };
    }
    log[day] = next;
  }
  return { tasks: changed(data.tasks), decks: changed(data.decks), docs: changed(data.docs), log: logChanged ? log : null };
}
