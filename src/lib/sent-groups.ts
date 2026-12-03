import type { Outgoing } from "@/lib/shares-api";

/**
 * What the owner sent, as the "Đã gửi" tab shows it: one entry for each deck or note, with the people it went to and what became of it for each of them
 * (instead of one row for each send). The list the server gives is one share for each person and each send, newest first.
 */
export type SentStatus = Outgoing["status"];
/** In the order they are told in: what still waits first (it is what the owner looks for), then what was added, turned down and taken back. */
export const SENT_STATUSES: readonly SentStatus[] = ["pending", "accepted", "declined", "revoked"];

export type SentPerson = {
  /** The person's id. */
  key: string;
  name: string;
  status: SentStatus;
  /** The share this line is about: the latest one still waiting when there is one, otherwise the latest. */
  id: string;
  /** When it was sent, and when it was answered or taken back (null while it waits). */
  sentAt: string;
  answeredAt: string | null;
  /** Every share of this document to this person that still waits (a second send while the first waited leaves two), which is what "Thu hồi" takes back. */
  pendingIds: string[];
};

export type SentCounts = Record<SentStatus, number>;
export type SentGroup = {
  key: string;
  kind: Outgoing["kind"];
  deckKind: Outgoing["deckKind"];
  title: string;
  itemCount: number;
  /** When it was last sent to anybody. */
  lastAt: string;
  /** One for each person, the ones still waiting first. */
  people: SentPerson[];
  counts: SentCounts;
};

export const emptyCounts = (): SentCounts => ({ pending: 0, accepted: 0, declined: 0, revoked: 0 });
const countOf = (people: SentPerson[]): SentCounts => {
  const c = emptyCounts();
  for (const p of people) c[p.status]++;
  return c;
};
const rank = (s: SentStatus) => SENT_STATUSES.indexOf(s);
const newestFirst = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0);

/**
 * Groups the shares by the deck or note they were made from. A share made before that was kept (no `sourceId`, from before drizzle/0045) has no source to go by, so it
 * joins the document of the same kind and title when exactly one such document was sent since (otherwise it would show as a second line for the same deck, with the
 * people of the first sends on one line and the newer ones on another); when no document with that title has a source it is grouped by kind and title, and when
 * several do (two decks with one title) it cannot be told which and stays a line of its own. Inside a group each person has one line: "pending" when anything sent to
 * them still waits, otherwise what became of the latest.
 */
export function groupSent(list: Outgoing[]): SentGroup[] {
  const sorted = [...list].sort((a, b) => newestFirst(a.createdAt, b.createdAt));
  const byTitle = (s: Outgoing) => `${s.kind}
${s.title}`;
  const sourcedKeys = new Map<string, Set<string>>();
  for (const s of sorted) {
    if (!s.sourceId) continue;
    const keys = sourcedKeys.get(byTitle(s)) ?? new Set<string>();
    keys.add(`${s.kind}:id:${s.sourceId}`);
    sourcedKeys.set(byTitle(s), keys);
  }
  const groups = new Map<string, { head: Outgoing; byPerson: Map<string, Outgoing[]> }>();
  for (const s of sorted) {
    const candidates = sourcedKeys.get(byTitle(s));
    const key = s.sourceId ? `${s.kind}:id:${s.sourceId}` : candidates?.size === 1 ? [...candidates][0] : `${s.kind}:title:${s.title}`;
    const g = groups.get(key) ?? { head: s, byPerson: new Map<string, Outgoing[]>() };
    g.byPerson.set(s.recipientId, [...(g.byPerson.get(s.recipientId) ?? []), s]);
    groups.set(key, g);
  }
  return [...groups].map(([key, { head, byPerson }]) => {
    const people = [...byPerson].map(([recipientId, shares]): SentPerson => {
      const waiting = shares.filter((s) => s.status === "pending");
      const shown = waiting[0] ?? shares[0];
      return { key: recipientId, name: shares[0].recipientName, status: shown.status, id: shown.id, sentAt: shown.createdAt, answeredAt: shown.respondedAt, pendingIds: waiting.map((s) => s.id) };
    });
    people.sort((a, b) => rank(a.status) - rank(b.status) || newestFirst(a.sentAt, b.sentAt) || a.name.localeCompare(b.name, "vi"));
    return { key, kind: head.kind, deckKind: head.deckKind, title: head.title, itemCount: head.itemCount, lastAt: head.createdAt, people, counts: countOf(people) };
  });
}

/** Lower case, no accents, "đ" as "d": what matching ignores. */
export const plainText = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");

/** What matches the words typed: the title of what was sent, or who it was sent to (capitals and accents do not matter). */
export function matchesSent(s: Pick<Outgoing, "title" | "recipientName">, query: string): boolean {
  const q = plainText(query.trim());
  return q === "" || plainText(s.title).includes(q) || plainText(s.recipientName).includes(q);
}

/**
 * What is left when words are typed and/or one state is chosen: a document whose title matches keeps all its people, otherwise only the people whose name matches;
 * then only the people in the chosen state. A document with nobody left is dropped, and the counts are those of the people left.
 */
export function filterSent(groups: SentGroup[], { query = "", status = null }: { query?: string; status?: SentStatus | null } = {}): SentGroup[] {
  const q = plainText(query.trim());
  return groups.flatMap((g) => {
    const titled = q === "" || plainText(g.title).includes(q);
    const people = g.people.filter((p) => (titled || plainText(p.name).includes(q)) && (status === null || p.status === status));
    return people.length === 0 ? [] : [{ ...g, people, counts: countOf(people) }];
  });
}

/** How many people are in each state across the groups. */
export function totalCounts(groups: SentGroup[]): SentCounts {
  const c = emptyCounts();
  for (const g of groups) for (const s of SENT_STATUSES) c[s] += g.counts[s];
  return c;
}

/** The share of the bar each state takes, in percent, counting only the people who still have it or answered it (a taken-back one is not part of the bar); all zero when there is nobody. */
export function barShares(c: SentCounts): { pending: number; accepted: number; declined: number } {
  const total = c.pending + c.accepted + c.declined;
  if (total === 0) return { pending: 0, accepted: 0, declined: 0 };
  return { pending: (c.pending / total) * 100, accepted: (c.accepted / total) * 100, declined: (c.declined / total) * 100 };
}
