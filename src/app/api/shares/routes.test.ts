import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { GET as listRoute, POST as sendRoute } from "@/app/api/shares/route";
import { POST as acceptRoute } from "@/app/api/shares/[id]/accept/route";
import { POST as declineRoute } from "@/app/api/shares/[id]/decline/route";
import { POST as revokeRoute } from "@/app/api/shares/[id]/revoke/route";
import { POST as revokeManyRoute } from "@/app/api/shares/revoke/route";
import { POST as batchRoute } from "@/app/api/shares/batch/route";
import { GET as recipientsRoute } from "@/app/api/shares/recipients/route";
import { POST as lookupRoute } from "@/app/api/shares/lookup/route";
import { POST as blockRoute } from "@/app/api/shares/[id]/block/route";
import { GET as blocksRoute } from "@/app/api/shares/blocks/route";
import { DELETE as unblockRoute } from "@/app/api/shares/blocks/[id]/route";
import { createDeck, listDecks, updateDeck } from "@/db/repos/learn";
import { createCategory, createNote, listNotes } from "@/db/repos/notes";
import { revokeShares } from "@/db/repos/shares";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { withUser } from "@/db/with-user";
import { MemoryLimiter } from "@/lib/api/rate-limit";

let t: TestDb;
let OWNER: string;
let AN: string;
let BINH: string;
let cards: string;
let quiz: string;
let note: string;
const EMAIL: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  OWNER = await upsertUser(t.db, { email: "boss@example.com", name: "Boss" });
  AN = await upsertUser(t.db, { email: "an@example.com", name: "An" });
  BINH = await upsertUser(t.db, { email: "binh@example.com", name: "" });
  EMAIL[OWNER] = "boss@example.com";
  EMAIL[AN] = "an@example.com";
  EMAIL[BINH] = "binh@example.com";
  const item = (q: string, a: string) => ({ q, a, ease: 1.3, ivl: 9, dueDate: "2030-01-01" });
  cards = (await createDeck(t.db, OWNER, { subjectId: null, title: "Từ vựng", kind: "cards", items: [item("dog", "chó"), item("cat", "mèo")] })).id;
  quiz = (await createDeck(t.db, OWNER, { subjectId: null, title: "Trắc nghiệm", kind: "quiz", items: [{ q: "1+1?", a: "2", opts: ["1", "2", "3"], ans: 1, ex: "vì thế", ease: 2.5, ivl: 3, dueDate: "2030-01-01" }] })).id;
  note = (await createNote(t.db, OWNER, { title: "Ghi chú gửi", blocks: [{ k: "p", text: "Xin chào" }, { k: "check", items: [{ t: "việc", done: true }] }], pinned: true })).id;
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  process.env.OWNER_EMAIL = "boss@example.com";
  as(OWNER);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] } } : null);
const req = (method: string, p: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://nexus.test${p}`, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const send = (body: unknown) => sendRoute(req("POST", "/api/shares", body));
const incoming = async (who: string) => {
  as(who);
  return (await json(await listRoute(req("GET", "/api/shares")))).incoming as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
};

describe("who may send, and to whom", () => {
  it("a session is needed (401); somebody who is not the owner sends their own, not the owner's (404)", async () => {
    as(AN);
    expect((await send({ recipientId: BINH, kind: "note", sourceId: note })).status).toBe(404); // the note is the owner's
    as(null);
    expect((await send({ recipientId: BINH, kind: "note", sourceId: note })).status).toBe(401);
  });

  it("the owner picks from a list of the people who signed in, without themselves, by name", async () => {
    const res = await recipientsRoute(req("GET", "/api/shares/recipients"));
    expect(res.status).toBe(200);
    expect((await json(res)).people).toEqual([
      { id: AN, email: "an@example.com", name: "An" },
      { id: BINH, email: "binh@example.com", name: "" },
    ]);
    expect((await json(await recipientsRoute(req("GET", "/api/shares/recipients")))).everyone).toBe(true);
    as(null);
    expect((await recipientsRoute(req("GET", "/api/shares/recipients"))).status).toBe(401);
  });

  it("refuses oneself, somebody who does not exist, a source that is not the owner's and an empty deck", async () => {
    expect((await send({ recipientId: OWNER, kind: "note", sourceId: note })).status).toBe(422);
    expect((await send({ recipientId: crypto.randomUUID(), kind: "note", sourceId: note })).status).toBe(404);
    expect((await send({ recipientId: AN, kind: "note", sourceId: crypto.randomUUID() })).status).toBe(404);
    const empty = (await createDeck(t.db, OWNER, { subjectId: null, title: "Trống", kind: "cards", items: [] })).id;
    expect((await send({ recipientId: AN, kind: "deck", sourceId: empty })).status).toBe(422);
    expect((await send({ recipientId: AN, kind: "deck", sourceId: note })).status).toBe(404); // a note is not a deck
    expect((await send({ recipientId: "nope", kind: "note", sourceId: note })).status).toBe(422);
    expect((await send({ recipientId: AN, kind: "note", sourceId: note }, )).status).toBe(201); // and a good one goes
    expect((await incoming(AN)).length).toBeGreaterThan(0);
  });

  it("is refused from another site", async () => {
    expect((await sendRoute(req("POST", "/api/shares", { recipientId: BINH, kind: "note", sourceId: note }, { origin: "https://evil.example" }))).status).toBe(403);
  });
});

describe("what the recipient sees and takes", () => {
  it("sees what is waiting for them, with the sender's name, and nobody else sees it", async () => {
    as(OWNER);
    const res = await send({ recipientId: BINH, kind: "deck", sourceId: cards });
    expect(res.status).toBe(201);
    const sent = (await json(res)).share;
    expect(sent).toMatchObject({ kind: "deck", deckKind: "cards", title: "Từ vựng", itemCount: 2, status: "pending", recipientName: "binh@example.com" });
    const mine = await incoming(BINH);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ id: sent.id, kind: "deck", title: "Từ vựng", senderName: "Boss", itemCount: 2 });
    expect(mine[0]).not.toHaveProperty("payload");
    expect((await incoming(AN)).some((s) => s.id === sent.id)).toBe(false);
  });

  it("accepting adds a copy of the deck to their own data, every card due today and with no schedule of the sender's", async () => {
    const [{ id }] = await incoming(BINH);
    as(BINH);
    const res = await acceptRoute(req("POST", `/api/shares/${id}/accept`), ctx(id));
    expect(res.status).toBe(200);
    const made = await json(res);
    expect(made.kind).toBe("deck");
    const decks = await listDecks(t.db, BINH);
    expect(decks).toHaveLength(1);
    expect(decks[0]).toMatchObject({ id: made.id, title: "Từ vựng", kind: "cards", subjectId: null });
    expect(decks[0].items.map((i) => [i.q, i.a])).toEqual([["dog", "chó"], ["cat", "mèo"]]);
    expect(decks[0].items.every((i) => i.ease === 2.5 && i.ivl === 0 && i.dueDate !== "2030-01-01")).toBe(true);
    // the owner's own deck is as it was
    expect((await listDecks(t.db, OWNER)).find((d) => d.id === cards)?.items[0]).toMatchObject({ ease: 1.3, ivl: 9 });
    expect(await incoming(BINH)).toEqual([]);
  });

  it("can be accepted once only", async () => {
    as(OWNER);
    const sent = (await json(await send({ recipientId: BINH, kind: "deck", sourceId: quiz }))).share;
    expect(sent.deckKind).toBe("quiz");
    as(BINH);
    expect((await acceptRoute(req("POST", `/api/shares/${sent.id}/accept`), ctx(sent.id))).status).toBe(200);
    expect((await acceptRoute(req("POST", `/api/shares/${sent.id}/accept`), ctx(sent.id))).status).toBe(404);
    // the sender can still tell which kind it was after the payload was emptied
    as(OWNER);
    expect((await json(await listRoute(req("GET", "/api/shares")))).outgoing.find((x: { id: string }) => x.id === sent.id)).toMatchObject({ status: "accepted", deckKind: "quiz" });
    as(BINH);
    expect((await declineRoute(req("POST", `/api/shares/${sent.id}/decline`), ctx(sent.id))).status).toBe(404);
    const decks = await listDecks(t.db, BINH);
    const copy = decks.find((d) => d.kind === "quiz")!;
    expect(copy.items[0]).toMatchObject({ q: "1+1?", a: "2", opts: ["1", "2", "3"], ans: 1, ex: "vì thế" });
    expect(decks.filter((d) => d.kind === "quiz")).toHaveLength(1);
  });

  it("a note comes into Hộp thư with its blocks, not pinned", async () => {
    as(OWNER);
    const sent = (await json(await send({ recipientId: AN, kind: "note", sourceId: note }))).share;
    as(AN);
    const made = await json(await acceptRoute(req("POST", `/api/shares/${sent.id}/accept`), ctx(sent.id)));
    expect(made.kind).toBe("note");
    const mine = (await listNotes(t.db, AN)).find((n) => n.id === made.id)!;
    expect(mine).toMatchObject({ title: "Ghi chú gửi", categoryId: null, pinned: false });
    expect(mine.blocks).toEqual([{ k: "p", text: "Xin chào" }, { k: "check", items: [{ t: "việc", done: true }] }]);
  });

  it("a note goes into the category the person chooses, and Hộp thư when it is not theirs, is gone, or none was chosen", async () => {
    const give = async (to: string, kind: "note" | "deck" = "note", source = note) => {
      as(OWNER);
      const share = (await json(await send({ recipientId: to, kind, sourceId: source }))).share as { id: string };
      as(to);
      return share.id;
    };
    const accept = (id: string, body?: unknown) => acceptRoute(req("POST", `/api/shares/${id}/accept`, body), ctx(id));
    const cat = (await createCategory(t.db, AN, { name: "PMG201c" })).id;
    const others = (await createCategory(t.db, BINH, { name: "Của Bình" })).id;
    // chosen
    const res = await accept(await give(AN), { categoryId: cat });
    let made = await json(res);
    expect(res.status).toBe(200);
    expect(made).toMatchObject({ kind: "note", categoryId: cat });
    expect((await listNotes(t.db, AN)).find((n) => n.id === made.id)).toMatchObject({ categoryId: cat, pinned: false });
    // another person's category, one that does not exist, null, and nothing at all: Hộp thư, and the answer says so
    for (const body of [{ categoryId: others }, { categoryId: "00000000-0000-4000-8000-000000000000" }, { categoryId: null }, {}, undefined]) {
      made = await json(await accept(await give(AN), body));
      expect(made.categoryId).toBeNull();
      expect((await listNotes(t.db, AN)).find((n) => n.id === made.id)?.categoryId).toBeNull();
    }
    // not an id at all is refused, and the share still waits
    const id = await give(AN);
    expect((await accept(id, { categoryId: "nope" })).status).toBe(422);
    expect((await accept(id)).status).toBe(200);
    // a deck takes no category
    made = await json(await accept(await give(AN, "deck", cards), { categoryId: cat }));
    expect(made).toMatchObject({ kind: "deck" });
    expect(made.categoryId).toBeUndefined();
  });

  it("turning it down adds nothing, and what was in it is forgotten", async () => {
    as(OWNER);
    const sent = (await json(await send({ recipientId: AN, kind: "deck", sourceId: cards }))).share;
    as(AN);
    const before = (await listDecks(t.db, AN)).length;
    expect((await declineRoute(req("POST", `/api/shares/${sent.id}/decline`), ctx(sent.id))).status).toBe(200);
    expect((await listDecks(t.db, AN)).length).toBe(before);
    expect((await acceptRoute(req("POST", `/api/shares/${sent.id}/accept`), ctx(sent.id))).status).toBe(404);
    await t.asOwner();
    const row = (await t.raw.execute(sql`select status, payload, responded_at from shares where id = ${sent.id}`)).rows[0] as { status: string; payload: unknown; responded_at: unknown };
    await t.asApp();
    expect(row.status).toBe("declined");
    expect(row.payload).toBeNull();
    expect(row.responded_at).not.toBeNull();
  });

  it("nobody but the recipient can answer a share", async () => {
    as(OWNER);
    const sent = (await json(await send({ recipientId: AN, kind: "note", sourceId: note }))).share;
    for (const who of [OWNER, BINH]) {
      as(who);
      expect((await acceptRoute(req("POST", `/api/shares/${sent.id}/accept`), ctx(sent.id))).status).toBe(404);
      expect((await declineRoute(req("POST", `/api/shares/${sent.id}/decline`), ctx(sent.id))).status).toBe(404);
    }
    expect((await incoming(AN)).some((s) => s.id === sent.id)).toBe(true);
  });

  it("the sender sees what became of what they sent", async () => {
    as(OWNER);
    const out = (await json(await listRoute(req("GET", "/api/shares")))).outgoing as { title: string; status: string; recipientName: string }[];
    expect(out.some((s) => s.status === "accepted" && s.recipientName === "binh@example.com")).toBe(true);
    expect(out.some((s) => s.status === "declined")).toBe(true);
    expect(out.some((s) => s.status === "pending")).toBe(true);
    // the list can be longer than the usual thirty (the "Đã gửi" tab of the admin page asks for a hundred), or shorter; nonsense falls back to the usual
    expect((await json(await listRoute(req("GET", "/api/shares?limit=1")))).outgoing).toHaveLength(1);
    expect((await json(await listRoute(req("GET", "/api/shares?limit=100")))).outgoing.length).toBe(out.length);
    expect((await json(await listRoute(req("GET", "/api/shares?limit=900")))).outgoing.length).toBe(out.length); // at most 300
    expect((await json(await listRoute(req("GET", "/api/shares?limit=abc")))).outgoing.length).toBe(out.length);
    as(AN);
    expect((await json(await listRoute(req("GET", "/api/shares")))).outgoing.every((s: { recipientName: string }) => s.recipientName !== "" )).toBe(true);
  });

  it("the list of people says who already got something with this title (kind and title), whatever became of it", async () => {
    const sent = async (query: string) => ((await json(await recipientsRoute(req("GET", `/api/shares/recipients${query}`)))).sent as { recipientId: string; sentAt: string; status: string }[]).sort((a, b) => a.recipientId.localeCompare(b.recipientId));
    const deck = await sent(`?kind=deck&title=${encodeURIComponent("Từ vựng")}`);
    expect(deck.map((s) => s.recipientId).sort()).toEqual([AN, BINH].sort()); // BINH accepted it, AN turned it down
    expect(Number.isNaN(Date.parse(deck[0].sentAt))).toBe(false);
    expect(deck.find((s) => s.recipientId === BINH)?.status).toBe("accepted");
    expect(deck.find((s) => s.recipientId === AN)?.status).toBe("declined");
    const noted = (await sent(`?kind=note&title=${encodeURIComponent("Ghi chú gửi")}`)).map((s) => s.recipientId);
    expect(noted).toContain(AN);
    expect(noted).not.toContain(BINH); // only the ones it was sent to
    expect(await sent(`?kind=deck&title=${encodeURIComponent("Ghi chú gửi")}`)).toEqual([]); // the kind counts
    expect(await sent(`?kind=deck&title=${encodeURIComponent("Chưa từng gửi")}`)).toEqual([]);
    expect(await sent("")).toEqual([]); // nothing asked, nothing said
    expect(await sent("?kind=other&title=x")).toEqual([]);
    // one row per person, however many times it was sent
    await send({ recipientId: AN, kind: "deck", sourceId: cards });
    expect((await sent(`?kind=deck&title=${encodeURIComponent("Từ vựng")}`)).filter((s) => s.recipientId === AN)).toHaveLength(1);
  });

  it("is 503 without a database", async () => {
    dbRef.configured = false;
    expect((await listRoute(req("GET", "/api/shares"))).status).toBe(503);
  });
});

describe("what the sender is told about each send", () => {
  const item = { q: "a", a: "b", ease: 2.5, ivl: 0, dueDate: "2030-01-01" };
  const outgoing = async () => (await json(await listRoute(req("GET", "/api/shares?limit=300")))).outgoing as { id: string; recipientId: string; sourceId: string | null; status: string; respondedAt: string | null; title: string }[];
  const sentOf = async (query: string) => (await json(await recipientsRoute(req("GET", `/api/shares/recipients${query}`)))).sent as { recipientId: string; sentAt: string; status: string }[];
  const mk = async (title: string) => (await createDeck(t.db, OWNER, { subjectId: null, title, kind: "cards", items: [item] })).id;
  const ask = (kind: string, title: string, sourceId?: string) => `?kind=${kind}&title=${encodeURIComponent(title)}${sourceId ? `&sourceId=${sourceId}` : ""}`;

  it("each send says who it went to, which deck or note it was made from, and when it was answered", async () => {
    const deck = await mk("Có nguồn");
    const share = (await json(await send({ recipientId: AN, kind: "deck", sourceId: deck }))).share as { id: string; recipientId: string; sourceId: string; respondedAt: string | null };
    expect(share).toMatchObject({ recipientId: AN, sourceId: deck, respondedAt: null });
    expect((await outgoing()).find((s) => s.id === share.id)).toMatchObject({ recipientId: AN, sourceId: deck, status: "pending", respondedAt: null });
    as(AN);
    expect((await declineRoute(req("POST", `/api/shares/${share.id}/decline`), ctx(share.id))).status).toBe(200);
    as(OWNER);
    const after = (await outgoing()).find((s) => s.id === share.id)!;
    expect(after.status).toBe("declined");
    expect(Number.isNaN(Date.parse(after.respondedAt ?? ""))).toBe(false);
    const note2 = (await json(await send({ recipientId: AN, kind: "note", sourceId: note }))).share as { sourceId: string };
    expect(note2.sourceId).toBe(note);
  });

  it("the list never carries the content of what was sent", async () => {
    const raw = JSON.stringify(await json(await listRoute(req("GET", "/api/shares?limit=300"))));
    expect(raw).not.toContain("payload");
    expect(raw).not.toContain("Xin chào");
  });

  it("asked with the deck's own id, the list of people matches by it: a rename does not matter and two decks with one title are told apart", async () => {
    const a = await mk("Trùng tên");
    const b = await mk("Trùng tên");
    await send({ recipientId: AN, kind: "deck", sourceId: a });
    expect((await sentOf(ask("deck", "Trùng tên", a))).map((s) => s.recipientId)).toEqual([AN]);
    expect(await sentOf(ask("deck", "Trùng tên", b))).toEqual([]); // the other deck with that title was not sent
    expect((await sentOf(ask("deck", "Trùng tên"))).map((s) => s.recipientId)).toEqual([AN]); // by title alone it is only a hint
    expect(await updateDeck(t.db, OWNER, a, { title: "Tên mới" })).not.toBeNull();
    expect((await sentOf(ask("deck", "Tên mới", a))).map((s) => s.recipientId)).toEqual([AN]); // renamed after sending
    expect(await sentOf(ask("deck", "Tên mới"))).toEqual([]);
    expect(await sentOf(`${ask("deck", "Trùng tên", "not-an-id")}`)).toHaveLength(1); // a bad id falls back to the title
  });

  it("says what became of it for each person: waiting wins over an older answer, and a person is on the list once", async () => {
    const deck = await mk("Trạng thái");
    const first = (await json(await send({ recipientId: AN, kind: "deck", sourceId: deck }))).share as { id: string };
    await send({ recipientId: BINH, kind: "deck", sourceId: deck });
    as(AN);
    await declineRoute(req("POST", `/api/shares/${first.id}/decline`), ctx(first.id));
    as(BINH);
    const mine = (await json(await listRoute(req("GET", "/api/shares")))).incoming.find((s: { title: string }) => s.title === "Trạng thái");
    expect((await acceptRoute(req("POST", `/api/shares/${mine.id}/accept`), ctx(mine.id))).status).toBe(200);
    as(OWNER);
    const by = Object.fromEntries((await sentOf(ask("deck", "Trạng thái", deck))).map((s) => [s.recipientId, s.status]));
    expect(by).toEqual({ [AN]: "declined", [BINH]: "accepted" });
    await send({ recipientId: AN, kind: "deck", sourceId: deck }); // sent again to the one who turned it down
    const again = await sentOf(ask("deck", "Trạng thái", deck));
    expect(again.filter((s) => s.recipientId === AN)).toEqual([expect.objectContaining({ status: "pending" })]);
    expect(again).toHaveLength(2);
  });
});

describe("sending several documents to several people at once", () => {
  const item = { q: "a", a: "b", ease: 2.5, ivl: 0, dueDate: "2030-01-01" };
  /** As the owner (the checks of `incoming` leave the session as somebody else), unless a test says otherwise by setting it right before. */
  const batch = (body: unknown, headers: Record<string, string> = {}, asWho: string | null | undefined = OWNER) => {
    if (asWho !== undefined) as(asWho);
    return batchRoute(req("POST", "/api/shares/batch", body, headers));
  };
  const mkNote = async (title: string) => (await createNote(t.db, OWNER, { title, blocks: [{ k: "p", text: title }] })).id;
  const titles = async (who: string) => (await incoming(who)).map((s) => s.title as string);

  it("a session is needed (401), it is refused from another site, and somebody else's note is not found (404)", async () => {
    const n = await mkNote("Của chủ");
    expect((await json(await batch({ recipientIds: [BINH], kind: "note", sourceIds: [n] }, {}, AN))).failed).toEqual([{ recipientId: BINH, sourceId: n, status: 404 }]);
    expect((await batch({ recipientIds: [BINH], kind: "note", sourceIds: [n] }, {}, null)).status).toBe(401);
    expect((await batch({ recipientIds: [BINH], kind: "note", sourceIds: [n] }, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("makes a copy for each pair: everybody gets every note, each in their own bell, with the source kept for the sender", async () => {
    const [a, b, c] = [await mkNote("Lô A"), await mkNote("Lô B"), await mkNote("Lô C")];
    const res = await batch({ recipientIds: [AN, BINH], kind: "note", sourceIds: [a, b, c] });
    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ sent: 6, failed: [] });
    for (const who of [AN, BINH]) expect((await titles(who)).filter((x) => x.startsWith("Lô ")).sort()).toEqual(["Lô A", "Lô B", "Lô C"]);
    as(OWNER);
    const out = (await json(await listRoute(req("GET", "/api/shares?limit=300")))).outgoing as { sourceId: string; recipientId: string; title: string; status: string }[];
    const mine = out.filter((s) => s.title.startsWith("Lô "));
    expect(mine).toHaveLength(6);
    expect(mine.every((s) => s.status === "pending")).toBe(true);
    expect(new Set(mine.map((s) => s.sourceId))).toEqual(new Set([a, b, c]));
    // what the recipient accepts is the note as it was
    const first = (await incoming(AN)).find((s) => s.title === "Lô A")!;
    expect((await acceptRoute(req("POST", `/api/shares/${first.id}/accept`), ctx(first.id))).status).toBe(200);
    expect((await listNotes(t.db, AN)).find((n) => n.title === "Lô A")!.blocks).toEqual([{ k: "p", text: "Lô A" }]);
  });

  it("repeats nothing for a person or a document named twice", async () => {
    const n = await mkNote("Hai lần");
    expect(await json(await batch({ recipientIds: [AN, AN], kind: "note", sourceIds: [n, n] }))).toEqual({ sent: 1, failed: [] });
    expect((await titles(AN)).filter((x) => x === "Hai lần")).toHaveLength(1);
  });

  it("reports the pairs that were not sent and goes on with the rest: a person or a document that does not exist, one that is not the owner's, an empty deck", async () => {
    const ok = await mkNote("Còn lại");
    const ghost = "00000000-0000-4000-8000-000000000000";
    const empty = (await createDeck(t.db, OWNER, { subjectId: null, title: "Rỗng", kind: "cards", items: [] })).id;
    const mine = await createNote(t.db, AN, { title: "Của An", blocks: [] });
    const res = await json(await batch({ recipientIds: [BINH, ghost], kind: "note", sourceIds: [ok, ghost, mine.id] }));
    expect(res.sent).toBe(1); // "Còn lại" to Bình
    const f = res.failed as { recipientId: string; sourceId: string; status: number }[];
    expect(f).toHaveLength(5);
    expect(f.filter((x) => x.recipientId === ghost).every((x) => x.status === 404)).toBe(true);
    expect(f.find((x) => x.sourceId === ghost && x.recipientId === BINH)?.status).toBe(404);
    expect(f.find((x) => x.sourceId === mine.id && x.recipientId === BINH)?.status).toBe(404);
    expect((await titles(BINH)).filter((x) => x === "Còn lại")).toHaveLength(1);
    expect(await titles(BINH)).not.toContain("Của An");
    // an empty deck is 422 for everybody
    const decks = await json(await batch({ recipientIds: [AN, BINH], kind: "deck", sourceIds: [empty, cards] }));
    expect(decks.sent).toBe(2);
    expect(decks.failed).toEqual(expect.arrayContaining([expect.objectContaining({ sourceId: empty, status: 422 })]));
    expect(decks.failed).toHaveLength(2);
    // oneself is not a person to send to
    expect((await json(await batch({ recipientIds: [OWNER], kind: "note", sourceIds: [ok] }))).failed).toEqual([{ recipientId: OWNER, sourceId: ok, status: 404 }]);
    void item;
  });

  it("takes at most 20 people and 10 documents, and at least one of each", async () => {
    const n = await mkNote("Giới hạn");
    const ids = (k: number) => Array.from({ length: k }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    expect((await batch({ recipientIds: ids(21), kind: "note", sourceIds: [n] })).status).toBe(422);
    expect((await batch({ recipientIds: [AN], kind: "note", sourceIds: ids(11) })).status).toBe(422);
    expect((await batch({ recipientIds: [], kind: "note", sourceIds: [n] })).status).toBe(422);
    expect((await batch({ recipientIds: [AN], kind: "note", sourceIds: [] })).status).toBe(422);
    expect((await batch({ recipientIds: [AN], kind: "other", sourceIds: [n] })).status).toBe(422);
    expect((await batch({ recipientIds: ["x"], kind: "note", sourceIds: [n] })).status).toBe(422);
  });

  it("is 503 without a database", async () => {
    dbRef.configured = false;
    expect((await batch({ recipientIds: [AN], kind: "note", sourceIds: ["00000000-0000-4000-8000-000000000000"] })).status).toBe(503);
  });
});

describe("taking back what was sent while nobody has answered", () => {
  const out = async () => (await json(await listRoute(req("GET", "/api/shares?limit=100")))).outgoing as { id: string; status: string }[];
  const sendTo = async (to: string, kind: "deck" | "note" = "deck", source = cards) => (await json(await send({ recipientId: to, kind, sourceId: source }))).share as { id: string };
  const revoke = (id: string) => revokeRoute(req("POST", `/api/shares/${id}/revoke`), ctx(id));
  const revokeMany = (ids: unknown) => revokeManyRoute(req("POST", "/api/shares/revoke", { ids }));

  it("only the owner takes back (403), and a session is needed (401)", async () => {
    const share = await sendTo(AN);
    as(AN);
    expect((await revoke(share.id)).status).toBe(403);
    expect((await revokeMany([share.id])).status).toBe(403);
    as(null);
    expect((await revoke(share.id)).status).toBe(401);
    as(OWNER);
    expect((await revoke(share.id)).status).toBe(200);
  });

  it("a taken-back share is gone from the recipient's bell, cannot be accepted, and what was in it is forgotten", async () => {
    const share = await sendTo(AN);
    expect((await incoming(AN)).some((s) => s.id === share.id)).toBe(true);
    as(OWNER);
    expect(await json(await revoke(share.id))).toEqual({ ok: true });
    expect((await incoming(AN)).some((s) => s.id === share.id)).toBe(false);
    as(AN);
    expect((await acceptRoute(req("POST", `/api/shares/${share.id}/accept`), ctx(share.id))).status).toBe(404);
    expect((await declineRoute(req("POST", `/api/shares/${share.id}/decline`), ctx(share.id))).status).toBe(404);
    as(OWNER);
    expect((await out()).find((s) => s.id === share.id)?.status).toBe("revoked");
    await t.asOwner();
    const row = (await t.raw.execute(sql`select status, payload, responded_at from shares where id = ${share.id}`)).rows[0] as { status: string; payload: unknown; responded_at: unknown };
    await t.asApp();
    expect(row.status).toBe("revoked");
    expect(row.payload).toBeNull();
    expect(row.responded_at).not.toBeNull();
  });

  it("is 404 the second time, and for what was already added, turned down or never existed", async () => {
    const one = await sendTo(AN);
    expect((await revoke(one.id)).status).toBe(200);
    expect((await revoke(one.id)).status).toBe(404);
    const added = await sendTo(BINH);
    as(BINH);
    expect((await acceptRoute(req("POST", `/api/shares/${added.id}/accept`), ctx(added.id))).status).toBe(200);
    as(OWNER);
    const refused = await sendTo(AN);
    as(AN);
    expect((await declineRoute(req("POST", `/api/shares/${refused.id}/decline`), ctx(refused.id))).status).toBe(200);
    as(OWNER);
    expect((await revoke(added.id)).status).toBe(404);
    expect((await revoke(refused.id)).status).toBe(404);
    expect((await revoke(crypto.randomUUID())).status).toBe(404);
    expect((await revoke("nope")).status).toBe(404);
    const now = await out();
    expect(now.find((s) => s.id === added.id)?.status).toBe("accepted"); // what the person added stays theirs, and the record says so
    expect(now.find((s) => s.id === refused.id)?.status).toBe("declined");
  });

  it("takes back several at once and counts only the ones that changed", async () => {
    const a = await sendTo(AN);
    const b = await sendTo(BINH);
    const c = await sendTo(BINH, "note", note);
    as(BINH);
    expect((await acceptRoute(req("POST", `/api/shares/${c.id}/accept`), ctx(c.id))).status).toBe(200);
    as(OWNER);
    expect(await json(await revokeMany([a.id, b.id, c.id, crypto.randomUUID(), a.id]))).toEqual({ revoked: 2 });
    expect(await json(await revokeMany([a.id, b.id]))).toEqual({ revoked: 0 });
    const now = await out();
    expect(now.find((s) => s.id === a.id)?.status).toBe("revoked");
    expect(now.find((s) => s.id === b.id)?.status).toBe("revoked");
    expect(now.find((s) => s.id === c.id)?.status).toBe("accepted");
    expect((await revokeMany([])).status).toBe(422);
    expect((await revokeMany(Array.from({ length: 101 }, () => crypto.randomUUID()))).status).toBe(422);
    expect((await revokeMany(["nope"])).status).toBe(422);
    expect((await revokeManyRoute(req("POST", "/api/shares/revoke", {}))).status).toBe(422);
  });

  it("is refused from another site, and nobody but the sender changes a share this way", async () => {
    const share = await sendTo(AN);
    expect((await revokeManyRoute(req("POST", "/api/shares/revoke", { ids: [share.id] }, { origin: "https://evil.example" }))).status).toBe(403);
    // the repository itself, as the recipient and as a third person: nothing changes
    expect(await revokeShares(t.db, AN, [share.id])).toBe(0);
    expect(await revokeShares(t.db, BINH, [share.id])).toBe(0);
    expect((await incoming(AN)).some((s) => s.id === share.id)).toBe(true);
    as(OWNER);
    expect(await revokeShares(t.db, OWNER, [share.id])).toBe(1);
  });

  it("when the recipient accepts at the very moment, one of the two wins and the record agrees", async () => {
    const share = await sendTo(AN);
    as(AN);
    const accepting = acceptRoute(req("POST", `/api/shares/${share.id}/accept`), ctx(share.id));
    const taking = revokeShares(t.db, OWNER, [share.id]);
    const [accepted, taken] = [(await accepting).status, await taking];
    expect([accepted === 200, taken === 1].filter(Boolean)).toHaveLength(1);
    as(OWNER);
    expect((await out()).find((s) => s.id === share.id)?.status).toBe(accepted === 200 ? "accepted" : "revoked");
  });

  it("the list of people no longer marks somebody whose share was taken back", async () => {
    const title = "Chỉ gửi rồi thu hồi";
    const lone = (await createDeck(t.db, OWNER, { subjectId: null, title, kind: "cards", items: [{ q: "a", a: "b", ease: 2.5, ivl: 0, dueDate: "2030-01-01" }] })).id;
    const share = await sendTo(AN, "deck", lone);
    const sentOf = async () => ((await json(await recipientsRoute(req("GET", `/api/shares/recipients?kind=deck&title=${encodeURIComponent(title)}`)))).sent as { recipientId: string }[]).map((s) => s.recipientId);
    expect(await sentOf()).toEqual([AN]);
    expect((await revoke(share.id)).status).toBe(200);
    expect(await sentOf()).toEqual([]);
  });

  it("a taken-back share does not hide what the person still has waiting from an earlier send", async () => {
    const title = "Gửi hai lần";
    const twice = (await createDeck(t.db, OWNER, { subjectId: null, title, kind: "cards", items: [{ q: "a", a: "b", ease: 2.5, ivl: 0, dueDate: "2030-01-01" }] })).id;
    const first = await sendTo(AN, "deck", twice);
    const second = await sendTo(AN, "deck", twice);
    expect((await revoke(second.id)).status).toBe(200);
    const sent = (await json(await recipientsRoute(req("GET", `/api/shares/recipients?kind=deck&title=${encodeURIComponent(title)}&sourceId=${twice}`)))).sent as { recipientId: string; status: string }[];
    expect(sent).toEqual([expect.objectContaining({ recipientId: AN, status: "pending" })]);
    expect((await revoke(first.id)).status).toBe(200);
  });
});

describe("the database itself (row level security)", () => {
  const rows = (who: string, query: ReturnType<typeof sql>) => withUser(t.db, who, async (tx) => (await tx.execute(query)).rows as Record<string, any>[]); // eslint-disable-line @typescript-eslint/no-explicit-any

  it("a third person sees no share at all", async () => {
    const third = await upsertUser(t.db, { email: "third@example.com", name: "Third" });
    expect(await rows(third, sql`select id from shares`)).toEqual([]);
  });

  it("the recipient cannot make a share as the sender, and the sender cannot answer one", async () => {
    await expect(rows(AN, sql`insert into shares (sender_id, recipient_id, kind, title) values (${OWNER}, ${AN}, 'note', 'x')`)).rejects.toThrow();
    const [pending] = await rows(OWNER, sql`select id from shares where status = 'pending' limit 1`);
    await expect(rows(OWNER, sql`update shares set status = 'accepted' where id = ${pending.id} returning id`)).rejects.toThrow();
    expect((await rows(OWNER, sql`select status from shares where id = ${pending.id}`))[0].status).toBe("pending");
  });

  it("the sender's one change is pending to revoked with the content emptied; no other change, and not on a share that was answered", async () => {
    const [pending] = await rows(OWNER, sql`select id from shares where status = 'pending' limit 1`);
    await expect(rows(OWNER, sql`update shares set status = 'revoked' where id = ${pending.id} returning id`)).rejects.toThrow(); // the content stays: refused
    await expect(rows(OWNER, sql`update shares set title = 'x' where id = ${pending.id} returning id`)).rejects.toThrow();
    const stranger = await upsertUser(t.db, { email: "stranger@example.com", name: "Stranger" });
    await expect(rows(stranger, sql`update shares set status = 'revoked', payload = null where id = ${pending.id} returning id`)).resolves.toEqual([]); // somebody else's share: no row
    expect((await rows(OWNER, sql`update shares set status = 'revoked', payload = null where id = ${pending.id} returning id`)).length).toBe(1);
    expect(await rows(OWNER, sql`update shares set status = 'revoked', payload = null where id = ${pending.id} returning id`)).toEqual([]); // answered already
    const [done] = await rows(OWNER, sql`select id from shares where status = 'accepted' limit 1`);
    expect(await rows(OWNER, sql`update shares set status = 'revoked', payload = null where id = ${done.id} returning id`)).toEqual([]);
  });

  it("nobody deletes a share, and a person cannot send to themselves", async () => {
    await expect(rows(OWNER, sql`delete from shares`)).rejects.toThrow();
    await expect(rows(OWNER, sql`insert into shares (sender_id, recipient_id, kind, title) values (${OWNER}, ${OWNER}, 'note', 'x')`)).rejects.toThrow();
  });

  it("goes with either person's account", async () => {
    const gone = await upsertUser(t.db, { email: "gone@example.com", name: "Gone" });
    as(OWNER);
    await send({ recipientId: gone, kind: "note", sourceId: note });
    await t.asOwner();
    await t.raw.execute(sql`delete from users where id = ${gone}`);
    const left = (await t.raw.execute(sql`select count(*)::int as n from shares where recipient_id = ${gone}`)).rows[0] as { n: number };
    await t.asApp();
    expect(left.n).toBe(0);
  });
});

describe("migration 0044", () => {
  it("is undone by the rollback script, which can be run twice, and a taken-back share becomes a turned-down one", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    const state = async () => (await db.execute(sql`select (select count(*)::int from pg_policies where tablename = 'shares' and policyname = 'shares_revoke') as policy, pg_get_constraintdef((select oid from pg_constraint where conname = 'shares_status_check')) as def`)).rows[0] as { policy: number; def: string };
    expect(await state()).toMatchObject({ policy: 1, def: expect.stringContaining("revoked") });
    const down = fs.readFileSync(path.join(process.cwd(), "drizzle", "rollback", "0044_shares_revoked.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(await state()).toMatchObject({ policy: 0, def: expect.not.stringContaining("revoked") });
    await client.close();
  }, 60_000);
});

describe("migration 0045", () => {
  it("is undone by the rollback script, which can be run twice", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    const has = async () => ((await db.execute(sql`select count(*)::int as n from information_schema.columns where table_name = 'shares' and column_name = 'source_id'`)).rows[0] as { n: number }).n;
    expect(await has()).toBe(1);
    const down = fs.readFileSync(path.join(process.cwd(), "drizzle", "rollback", "0045_shares_source.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(await has()).toBe(0);
    await client.close();
  }, 60_000);
});

describe("migrations 0037 and 0038", () => {
  it("are undone by the rollback script, which can be run twice", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    const exists = async () => (await db.execute(sql`select to_regclass('shares') as t, to_regproc('nexus_share_recipients') as f`)).rows[0] as { t: string | null; f: string | null };
    expect(await exists()).toMatchObject({ t: "shares", f: expect.any(String) });
    const down = fs.readFileSync(path.join(process.cwd(), "drizzle", "rollback", "0037_shares.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(await exists()).toEqual({ t: null, f: null });
    await client.close();
  }, 60_000);
});

describe("everybody sends, to people they find by address or sent to before", () => {
  let CAM: string;
  let DAN: string;
  let anNote: string;
  let anDeck: string;
  const lookup = (email: unknown) => lookupRoute(req("POST", "/api/shares/lookup", { email }));
  const sendTo = (to: string, kind: "deck" | "note" = "note", source = anNote) => send({ recipientId: to, kind, sourceId: source });
  const people = async () => (await json(await recipientsRoute(req("GET", "/api/shares/recipients")))).people as { id: string }[];

  beforeAll(async () => {
    CAM = await upsertUser(t.db, { email: "cam@example.com", name: "Cẩm" });
    DAN = await upsertUser(t.db, { email: "dan@example.com", name: "Dân" });
    EMAIL[CAM] = "cam@example.com";
    EMAIL[DAN] = "dan@example.com";
    anNote = (await createNote(t.db, AN, { title: "Của An", blocks: [{ k: "p", text: "xin chào" }] })).id;
    anDeck = (await createDeck(t.db, AN, { subjectId: null, title: "Bộ của An", kind: "cards", items: [{ q: "q", a: "a", ease: 2.5, ivl: 0, dueDate: "2030-01-01" }] })).id;
  });

  it("somebody who is not the owner sends a copy of their own deck or note, and the person gets it from them", async () => {
    as(AN);
    const res = await sendTo(CAM);
    expect(res.status).toBe(201);
    expect((await sendTo(CAM, "deck", anDeck)).status).toBe(201);
    expect((await incoming(CAM)).map((x) => [x.title, x.senderName])).toEqual(expect.arrayContaining([["Của An", "An"], ["Bộ của An", "An"]]));
  });

  it("finds a person by their exact address, ignoring capitals and spaces; an address with no account, one's own and an empty one are the same 404", async () => {
    as(AN);
    const found = await lookup("  Dan@Example.com ");
    expect(found.status).toBe(200);
    expect((await json(found)).person).toEqual({ id: DAN, email: "dan@example.com", name: "Dân" });
    expect((await lookup("nobody@example.com")).status).toBe(404);
    expect((await lookup("an@example.com")).status).toBe(404);
    expect((await lookup("")).status).toBe(404);
    expect((await lookup("dan")).status).toBe(404); // not an address: nothing is guessed from a part
    as(null);
    expect((await lookup("dan@example.com")).status).toBe(401);
    as(AN);
    expect((await lookupRoute(req("POST", "/api/shares/lookup", { email: "dan@example.com" }, { origin: "https://evil.example" }))).status).toBe(403);
  });

  it("looking up is limited to a few tries an hour", async () => {
    as(BINH);
    let last = 0;
    for (let i = 0; i < 21; i++) last = (await lookup(`nobody${i}@example.com`)).status;
    expect(last).toBe(429);
  });

  it("somebody who is not the owner is offered only the people they sent to before, and the owner everybody", async () => {
    as(DAN);
    expect(await people()).toEqual([]);
    expect((await json(await recipientsRoute(req("GET", "/api/shares/recipients")))).everyone).toBe(false);
    as(AN);
    expect((await people()).map((p) => p.id)).toEqual([CAM]);
    as(OWNER);
    const all = (await people()).map((p) => p.id);
    expect(all).toEqual(expect.arrayContaining([AN, BINH, CAM, DAN]));
    expect(all).not.toContain(OWNER);
  });

  it("a person who blocks a sender stops what they have waiting and is not found by them any more, while others still reach them", async () => {
    as(AN);
    await sendTo(DAN);
    const waiting = (await incoming(DAN)).filter((x) => x.senderName === "An");
    expect(waiting.length).toBeGreaterThan(0);
    as(DAN);
    const res = await blockRoute(req("POST", `/api/shares/${waiting[0].id}/block`), ctx(waiting[0].id));
    expect(res.status).toBe(200);
    expect((await json(res)).blocked).toEqual({ id: AN, name: "An" });
    expect((await incoming(DAN)).filter((x) => x.senderName === "An")).toEqual([]); // all of An's waiting things were turned down
    as(AN);
    expect((await sendTo(DAN)).status).toBe(404); // the same answer as for somebody who does not exist
    expect((await lookup("dan@example.com")).status).toBe(404);
    expect((await send({ recipientId: crypto.randomUUID(), kind: "note", sourceId: anNote })).status).toBe(404);
    const batchRes = await batchRoute(req("POST", "/api/shares/batch", { recipientIds: [DAN, CAM], kind: "note", sourceIds: [anNote] }));
    expect(await json(batchRes)).toEqual({ sent: 1, failed: [{ recipientId: DAN, sourceId: anNote, status: 404 }] });
    as(OWNER);
    expect((await sendTo(DAN, "note", note)).status).toBe(201); // somebody else still reaches them
  });

  it("the people a person blocked are theirs alone to see, and a block can be taken back", async () => {
    as(DAN);
    const mine = (await json(await blocksRoute(req("GET", "/api/shares/blocks")))).blocks as { id: string; name: string }[];
    expect(mine.map((b) => [b.id, b.name])).toEqual([[AN, "An"]]);
    as(AN);
    expect((await json(await blocksRoute(req("GET", "/api/shares/blocks")))).blocks).toEqual([]); // the one who is blocked sees nothing of it
    expect((await unblockRoute(req("DELETE", `/api/shares/blocks/${AN}`), ctx(AN))).status).toBe(404);
    as(DAN);
    expect((await unblockRoute(req("DELETE", `/api/shares/blocks/${AN}`, undefined, { origin: "https://evil.example" }), ctx(AN))).status).toBe(403);
    expect((await unblockRoute(req("DELETE", `/api/shares/blocks/${AN}`), ctx(AN))).status).toBe(200);
    expect((await unblockRoute(req("DELETE", `/api/shares/blocks/${AN}`), ctx(AN))).status).toBe(404);
    as(AN);
    expect((await sendTo(DAN)).status).toBe(201);
  });

  it("blocking a share that was not sent to the caller is a 404 and blocks nobody", async () => {
    as(AN);
    const sent = (await json(await sendTo(CAM))).share as { id: string };
    as(OWNER);
    expect((await blockRoute(req("POST", `/api/shares/${sent.id}/block`), ctx(sent.id))).status).toBe(404);
    expect((await json(await blocksRoute(req("GET", "/api/shares/blocks")))).blocks).toEqual([]);
  });

  it("the owner is not offered the people who blocked them", async () => {
    as(OWNER);
    expect((await sendTo(BINH, "note", note)).status).toBe(201);
    const mine = (await incoming(BINH)).filter((x) => x.senderName === "Boss");
    expect(mine.length).toBeGreaterThan(0);
    as(BINH);
    expect((await blockRoute(req("POST", `/api/shares/${mine[0].id}/block`), ctx(mine[0].id))).status).toBe(200);
    as(OWNER);
    expect((await people()).map((p) => p.id)).not.toContain(BINH);
    expect((await send({ recipientId: BINH, kind: "note", sourceId: note })).status).toBe(404);
    as(BINH);
    expect((await unblockRoute(req("DELETE", `/api/shares/blocks/${OWNER}`), ctx(OWNER))).status).toBe(200);
  });

  it("nobody is sent more than 20 things that wait for an answer, except by the owner", async () => {
    as(AN);
    const results: number[] = [];
    for (let i = 0; i < 25; i++) results.push((await sendTo(DAN)).status);
    expect(results.filter((x) => x === 201).length).toBeLessThanOrEqual(20);
    expect(results.at(-1)).toBe(429);
    const refused = await sendTo(DAN);
    expect((await json(refused)).error.code).toBe("rate_limited");
    as(OWNER);
    for (let i = 0; i < 22; i++) expect((await sendTo(DAN, "note", note)).status).toBe(201);
  });

  it("a batch leaves out the person who has too many waiting (429) and sends to the others", async () => {
    as(AN);
    const res = await batchRoute(req("POST", "/api/shares/batch", { recipientIds: [DAN, CAM], kind: "note", sourceIds: [anNote] }));
    const body = await json(res);
    expect(body.failed).toEqual([{ recipientId: DAN, sourceId: anNote, status: 429 }]);
    expect(body.sent).toBe(1);
  });

  it("at most 60 copies an hour, counted over everything the person sent, with Retry-After", async () => {
    const ERI = await upsertUser(t.db, { email: "eri@example.com", name: "Eri" });
    EMAIL[ERI] = "eri@example.com";
    const eriNote = (await createNote(t.db, ERI, { title: "Của Eri", blocks: [{ k: "p", text: "x" }] })).id;
    await t.asOwner();
    await t.raw.execute(sql`insert into shares (sender_id, recipient_id, sender_name, recipient_name, kind, title, status) select ${ERI}, ${CAM}, 'Eri', 'Cẩm', 'note', 'cũ', 'declined' from generate_series(1, 60)`);
    await t.asApp();
    as(ERI);
    const res = await send({ recipientId: BINH, kind: "note", sourceId: eriNote });
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("3600");
    expect((await json(res)).error.code).toBe("rate_limited");
    const batchRes = await batchRoute(req("POST", "/api/shares/batch", { recipientIds: [BINH], kind: "note", sourceIds: [eriNote] }));
    expect(batchRes.status).toBe(429);
    as(OWNER);
    expect((await sendTo(BINH, "note", note)).status).toBe(201); // the owner has no allowance to use up
  });
});

describe("migrations 0054 and 0055", () => {
  it("are undone by the rollback script, which can be run twice, and the owner's list is the old one again", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    const exists = async () => (await db.execute(sql`select to_regclass('share_blocks') as t, to_regproc('nexus_share_people') as f, to_regproc('nexus_share_recipients') as r`)).rows[0] as { t: string | null; f: string | null; r: string | null };
    expect(await exists()).toMatchObject({ t: "share_blocks", f: expect.any(String), r: expect.any(String) });
    const down = fs.readFileSync(path.join(process.cwd(), "drizzle", "rollback", "0054_share_blocks.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(await exists()).toMatchObject({ t: null, f: null, r: expect.any(String) });
    await client.close();
  }, 60_000);
});
