import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { DELETE, GET, PUT } from "@/app/api/quiz-runs/[deckId]/route";
import { createDeck, deleteDeck } from "@/db/repos/learn";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";

let t: TestDb;
let A: string;
let B: string;
let deckA: string;
let itemA: string;
const EMAIL: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "qa@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "qb@example.com", name: "B" });
  EMAIL[A] = "qa@example.com";
  EMAIL[B] = "qb@example.com";
  const deck = await createDeck(t.db, A, { subjectId: null, title: "Bộ A", kind: "cards", items: [{ q: "Hỏi?", a: "Đáp", ease: 2.5, ivl: 0, dueDate: "2026-11-25" }] });
  deckA = deck.id;
  itemA = deck.items[0].id;
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const ctx = (deckId: string) => ({ params: Promise.resolve({ deckId }) });
const req = (method: string, deckId: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://nexus.test/api/quiz-runs/${deckId}`, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const state = (over: Record<string, unknown> = {}) => ({
  v: 1,
  deckId: deckA,
  title: "Bộ A",
  mode: "spaced",
  reshuffle: true,
  review: false,
  options: { shuffle: false, hardOnly: false, reverse: false },
  savedAt: 1_800_000_000_000,
  texts: ["Đáp", "x", "y", "z"],
  slots: [{ id: 0, i: itemA, o: [0, 1, 2, 3], a: 0, q: -1, p: 1 }],
  pos: 1,
  nextId: 2,
  items: { [itemA]: [1, 2, 2, 0] },
  ...over,
});
const get = async (who: string, deckId = deckA) => {
  as(who);
  return (await json(await GET(req("GET", deckId), ctx(deckId)))).run as { state: Record<string, unknown>; updatedAt: string } | null;
};
const put = (who: string, body: unknown, deckId = deckA) => {
  as(who);
  return PUT(req("PUT", deckId, body), ctx(deckId));
};

describe("where a person stopped in a round of multiple choice", () => {
  it("answers 401 without a session, 503 without a database and 403 for a change from another site", async () => {
    as(null);
    expect((await GET(req("GET", deckA), ctx(deckA))).status).toBe(401);
    as(A);
    dbRef.configured = false;
    expect((await GET(req("GET", deckA), ctx(deckA))).status).toBe(503);
    dbRef.configured = true;
    expect((await PUT(req("PUT", deckA, { state: state() }, { origin: "https://evil.example" }), ctx(deckA))).status).toBe(403);
    expect((await DELETE(req("DELETE", deckA, undefined, { origin: "https://evil.example" }), ctx(deckA))).status).toBe(403);
  });

  it("has nothing at first, keeps what is sent, replaces it, and removes it", async () => {
    expect(await get(A)).toBeNull();
    const res = await put(A, { state: state() });
    expect(res.status).toBe(200);
    const first = await get(A);
    expect(first?.state).toEqual(state());
    expect(Number.isNaN(Date.parse(first!.updatedAt))).toBe(false);
    await put(A, { state: state({ pos: 0, savedAt: 1_800_000_100_000 }) });
    expect((await get(A))?.state).toMatchObject({ pos: 0, savedAt: 1_800_000_100_000 });
    as(A);
    expect((await DELETE(req("DELETE", deckA), ctx(deckA))).status).toBe(200);
    expect(await get(A)).toBeNull();
    as(A);
    expect((await DELETE(req("DELETE", deckA), ctx(deckA))).status).toBe(200); // nothing there: still fine
  });

  it("is the person's own: another person sees nothing, and cannot write for a deck that is not theirs", async () => {
    await put(A, { state: state() });
    expect(await get(B)).toBeNull();
    expect((await put(B, { state: state() })).status).toBe(404);
    as(B);
    await DELETE(req("DELETE", deckA), ctx(deckA));
    expect(await get(A)).not.toBeNull();
  });

  it("refuses a deck id that is not a uuid, a state for another deck, and a state that does not fit", async () => {
    expect((await put(A, { state: state() }, "d1")).status).toBe(404);
    expect((await put(A, { state: state({ deckId: "5b9f1a52-6b6f-4d5e-8a8e-0d3b6f4f1c11" }) })).status).toBe(422);
    expect((await put(A, { state: state({ mode: "sprint" }) })).status).toBe(422);
    expect((await put(A, { state: state({ slots: [{ id: 0, i: itemA, o: [0], a: 0, q: -1, p: -1 }] }) })).status).toBe(422);
    expect((await put(A, { state: state({ items: { [itemA]: [1, 3, 0, 0] } }) })).status).toBe(422);
    expect((await put(A, { state: state({ slots: Array.from({ length: 3001 }, (_, i) => ({ id: i, i: itemA, o: [0, 1], a: 0, q: -1, p: -1 })) }) })).status).toBe(422);
    expect((await put(A, { nothing: true })).status).toBe(422);
  });
});

describe("where a person stopped in a round of flashcards", () => {
  const flash = (over: Record<string, unknown> = {}) => ({
    v: 1,
    kind: "cards",
    deckId: deckA,
    title: "Bộ A",
    review: false,
    savedAt: 1_800_000_000_000,
    queue: [itemA, itemA],
    pos: 1,
    right: 0,
    again: [itemA],
    graded: { "0": 0 },
    ...over,
  });
  const call = (method: string, who: string, body?: unknown, kind = "cards") => {
    as(who);
    return (method === "GET" ? GET : method === "PUT" ? PUT : DELETE)(
      new Request(`https://nexus.test/api/quiz-runs/${deckA}?kind=${kind}`, { method, headers: { host: "nexus.test", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }),
      ctx(deckA),
    );
  };

  it("keeps it apart from a round of multiple choice on the same deck", async () => {
    await DELETE(req("DELETE", deckA), ctx(deckA));
    await put(A, { state: state() });
    expect((await json(await call("GET", A))).run).toBeNull();
    expect((await call("PUT", A, { state: flash() })).status).toBe(200);
    expect((await json(await call("GET", A))).run.state).toEqual(flash());
    expect((await get(A))?.state).toMatchObject({ mode: "spaced" }); // the quiz round is still there
    expect((await call("DELETE", A)).status).toBe(200);
    expect((await json(await call("GET", A))).run).toBeNull();
    expect(await get(A)).not.toBeNull();
  });
  it("is the person's own", async () => {
    await call("PUT", A, { state: flash() });
    expect((await json(await call("GET", B))).run).toBeNull();
    expect((await call("PUT", B, { state: flash() })).status).toBe(404);
  });
  it("refuses what is not the shape of a round of flashcards", async () => {
    expect((await call("PUT", A, { state: state() })).status).toBe(422); // the other kind
    expect((await call("PUT", A, { state: flash({ queue: ["not-a-uuid"] }) })).status).toBe(422);
    expect((await call("PUT", A, { state: flash({ graded: { x: 1 } }) })).status).toBe(422);
    expect((await call("PUT", A, { state: flash({ graded: { "0": 9 } }) })).status).toBe(422);
    expect((await call("PUT", A, { state: flash({ deckId: "5b9f1a52-6b6f-4d5e-8a8e-0d3b6f4f1c11" }) })).status).toBe(422);
    expect((await call("PUT", A, { state: flash() }, "quiz")).status).toBe(422); // sent as the other kind
  });
});

describe("when the deck goes", () => {
  it("goes with the deck: deleting the deck deletes both kinds", async () => {
    await put(A, { state: state() });
    as(A);
    await PUT(new Request(`https://nexus.test/api/quiz-runs/${deckA}?kind=cards`, { method: "PUT", headers: { host: "nexus.test", "content-type": "application/json" }, body: JSON.stringify({ state: { v: 1, kind: "cards", deckId: deckA, title: "x", review: false, savedAt: 1, queue: [itemA], pos: 0, right: 0, again: [], graded: {} } }) }), ctx(deckA));
    expect(await deleteDeck(t.db, A, deckA)).toBe(true);
    expect(await get(A)).toBeNull();
  });
});
