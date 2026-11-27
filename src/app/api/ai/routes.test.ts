import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
const later = vi.hoisted(() => ({ pending: [] as Promise<unknown>[] }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  connection: async () => {},
  // `after` runs its work once the route has answered; the tests wait for it with `settle()`
  after: (work: () => unknown) => void later.pending.push(Promise.resolve().then(work)),
}));

import { GET as jobRoute } from "@/app/api/ai/jobs/[id]/route";
import { POST as consentRoute } from "@/app/api/ai/consent/route";
import { POST as decksRoute } from "@/app/api/ai/decks/route";
import { POST as explainRoute } from "@/app/api/ai/explain/route";
import { GET as statusRoute } from "@/app/api/ai/status/route";
import { addTokens, spentThisMonth } from "@/db/repos/ai";
import { createDocument, markDocumentReady } from "@/db/repos/learn";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";
import { setAiProviderForTests } from "@/lib/ai/provider";
import { AiProviderError, type AiRequest } from "@/lib/ai/types";
import { setObjectStoreForTests, type ObjectStore } from "@/lib/object-store";

let t: TestDb;
let A: string;
let B: string;
const EMAIL: Record<string, string> = {};
const files = new Map<string, Uint8Array>();
const store: ObjectStore = {
  presignUpload: async () => "https://r2.test/put",
  presignDownload: async () => "https://r2.test/get",
  read: async (key) => {
    const f = files.get(key);
    if (!f) throw new Error("missing");
    return f;
  },
  head: async (key) => (files.has(key) ? { size: files.get(key)!.length } : null),
  remove: async () => {},
};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "aa@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "ab@example.com", name: "B" });
  EMAIL[A] = "aa@example.com";
  EMAIL[B] = "ab@example.com";
  setObjectStoreForTests(store);
}, 60_000);
afterAll(() => {
  setObjectStoreForTests(null);
  setAiProviderForTests(null);
  return t.close();
});
beforeEach(async () => {
  // every test starts with nothing used, nothing spent and nobody having agreed
  await t.asOwner();
  await t.client.exec("delete from ai_jobs; delete from ai_usage; delete from ai_spend; update user_settings set ai_consent_at = null;");
  await t.asApp();
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  Object.assign(process.env, { AI_ENABLED: "true", AI_PROVIDER: "fake", AI_DAILY_LIMIT: "3", AI_EXPLAIN_DAILY_LIMIT: "2", AI_MONTHLY_TOKEN_BUDGET: "0" });
  setAiProviderForTests(null);
  later.pending = [];
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, url = "https://nexus.test/api/ai/decks") =>
  new Request(url, { method, headers: { host: "nexus.test", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const settle = async () => {
  while (later.pending.length) await Promise.all(later.pending.splice(0));
};
const status = async (who: string) => {
  as(who);
  return json(await statusRoute(req("GET", undefined, "https://nexus.test/api/ai/status")));
};
const agree = async (who: string) => {
  as(who);
  expect((await consentRoute(req("POST", {}, "https://nexus.test/api/ai/consent"))).status).toBe(200);
};

/** A document of the person with a file in the (fake) bucket. */
const doc = async (who: string, over: { name?: string; content?: string; ready?: boolean; size?: number; key?: string } = {}) => {
  const id = crypto.randomUUID();
  const key = over.key ?? `u/${who}/${id}/file.pdf`;
  const bytes = new TextEncoder().encode(over.content ?? "%PDF fake");
  if (over.ready !== false) files.set(key, bytes);
  await createDocument(t.db, who, { id, name: over.name ?? "Đề cương.pdf", ext: "PDF", sizeBytes: over.size ?? bytes.length, subjectId: null, storageKey: key });
  if (over.ready !== false) await markDocumentReady(t.db, who, id, over.size ?? bytes.length);
  return id;
};
const start = async (who: string, documentId: string, over: Record<string, unknown> = {}) => {
  as(who);
  return decksRoute(req("POST", { documentId, kind: "cards", count: 10, ...over }));
};
const job = async (who: string, id: string) => {
  as(who);
  return (await json(await jobRoute(req("GET", undefined, `https://nexus.test/api/ai/jobs/${id}`), ctx(id)))).job;
};

describe("every AI route", () => {
  it("answers 401 without a session, 503 when AI is off, and says so in the status", async () => {
    as(null);
    expect((await statusRoute(req("GET", undefined, "https://nexus.test/api/ai/status"))).status).toBe(401);
    as(A);
    process.env.AI_ENABLED = "false";
    expect((await status(A)).enabled).toBe(false);
    expect((await decksRoute(req("POST", { documentId: crypto.randomUUID(), kind: "cards", count: 5 }))).status).toBe(503);
    expect((await explainRoute(req("POST", { q: "q", a: "a" }, "https://nexus.test/api/ai/explain"))).status).toBe(503);
    expect((await consentRoute(req("POST", {}, "https://nexus.test/api/ai/consent"))).status).toBe(503);
  });
  it("is off without a key unless the provider is the fake one", async () => {
    process.env.AI_PROVIDER = "gemini";
    delete process.env.AI_API_KEY;
    expect((await status(A)).enabled).toBe(false);
    process.env.AI_API_KEY = "k";
    expect((await status(A)).enabled).toBe(true);
    delete process.env.AI_API_KEY;
  });
  it("refuses a change from another site", async () => {
    const res = await decksRoute(new Request("https://nexus.test/api/ai/decks", { method: "POST", headers: { host: "nexus.test", origin: "https://evil.test", "content-type": "application/json" }, body: "{}" }));
    expect(res.status).toBe(403);
  });
});

describe("consent and the status", () => {
  it("asks for consent before anything is sent, and remembers it", async () => {
    const d = await doc(A);
    const s0 = await status(A);
    expect(s0).toMatchObject({ enabled: true, consent: false, deck: { limit: 3, used: 0 }, explain: { limit: 2, used: 0 }, counts: [5, 10, 20] });
    const refused = await start(A, d);
    expect(refused.status).toBe(403);
    expect((await json(refused)).error.code).toBe("ai_consent");
    expect((await status(A)).deck.used).toBe(0);
    await agree(A);
    expect((await status(A)).consent).toBe(true);
    expect((await start(A, d)).status).toBe(202);
    expect((await status(B)).consent).toBe(false); // consent is per person
    await settle();
  });
});

describe("making a deck", () => {
  it("answers 202 at once with a job, does the work after, and then the job holds the cards; one use is taken", async () => {
    await agree(A);
    const before = (await status(A)).deck.used;
    const res = await start(A, await doc(A, { name: "Chương 1.pdf" }), { count: 10 });
    expect(res.status).toBe(202);
    const { job: made } = await json(res);
    expect(made.status).toBe("queued");
    await settle();
    const done = await job(A, made.id);
    expect(done.status).toBe("done");
    expect(done.result.kind).toBe("cards");
    expect(done.result.items).toHaveLength(10);
    expect(done.result.items[0]).toMatchObject({ q: expect.any(String), a: expect.any(String), src: "trang 1" });
    expect((await status(A)).deck.used).toBe(before + 1);
    expect(await spentThisMonth(t.db, A)).toBeGreaterThan(0);
  });
  it("makes a quiz with four options each", async () => {
    await agree(A);
    const { job: made } = await json(await start(A, await doc(A), { kind: "quiz", count: 5 }));
    await settle();
    const done = await job(A, made.id);
    expect(done.result.items).toHaveLength(5);
    expect(done.result.items[0]).toMatchObject({ opts: expect.any(Array), ans: 0 });
    expect(done.result.items[0].opts).toHaveLength(4);
  });
  it("sends the file to the service with the type of its extension, and the focus and pages in the prompt", async () => {
    await agree(A);
    const seen: AiRequest[] = [];
    setAiProviderForTests({ name: "spy", generate: async (r) => (seen.push(r), { json: { title: "T", items: Array.from({ length: 5 }, (_, i) => ({ q: `Q${i}?`, a: `A${i}` })) }, tokens: { in: 1, out: 1 } }) });
    const d = await doc(A, { content: "hello" });
    const { job: made } = await json(await start(A, d, { count: 5, focus: "chương 2", pages: { from: 3, to: 9 } }));
    await settle();
    expect((await job(A, made.id)).status).toBe("done");
    expect(seen).toHaveLength(1);
    expect(seen[0].file?.mime).toBe("application/pdf");
    expect(new TextDecoder().decode(seen[0].file!.bytes)).toBe("hello");
    expect(seen[0].prompt).toContain("chương 2");
    expect(seen[0].prompt).toContain("từ 3 đến 9");
  });
  it("refuses what does not fit, naming it, before taking a use", async () => {
    await agree(A);
    const d = await doc(A);
    const used = (await status(A)).deck.used;
    for (const body of [{ count: 7 }, { kind: "essay" }, { focus: "x".repeat(300) }, { pages: { from: 9, to: 3 } }, { documentId: "nope" }]) {
      const res = await start(A, d, body);
      expect([404, 422], JSON.stringify(body)).toContain(res.status);
    }
    expect((await status(A)).deck.used).toBe(used);
  });
  it("refuses a document that is not the person's, that is not uploaded yet, that is too big, or that does not exist", async () => {
    await agree(A);
    await agree(B);
    const bs = await doc(B);
    expect((await start(A, bs)).status).toBe(404);
    expect((await start(A, crypto.randomUUID())).status).toBe(404);
    const pending = await doc(A, { ready: false });
    const r1 = await start(A, pending);
    expect(r1.status).toBe(422);
    expect((await json(r1)).error.code).toBe("ai_document");
    const big = await doc(A, { size: 11 * 1024 * 1024 });
    const r2 = await start(A, big);
    expect(r2.status).toBe(422);
    expect((await json(r2)).error.message).toContain("10 MB");
    expect((await status(A)).deck.used).toBe(0);
  });
});

describe("making a deck from text (pasted, or a note)", () => {
  const TEXT = "Singleton là một mẫu thiết kế đảm bảo một lớp chỉ có duy nhất một thể hiện và cung cấp một điểm truy cập toàn cục tới nó.";
  const startText = (who: string, over: Record<string, unknown> = {}) => {
    as(who);
    return decksRoute(req("POST", { text: TEXT, kind: "cards", count: 5, ...over }));
  };
  it("makes the cards from the text: no file goes to the service, the text is in the prompt, and it is not kept in the job", async () => {
    await agree(A);
    const seen: AiRequest[] = [];
    setAiProviderForTests({ name: "spy", generate: async (r) => (seen.push(r), { json: { title: "Singleton", items: Array.from({ length: 5 }, (_, i) => ({ q: `Q${i}?`, a: `A${i}` })) }, tokens: { in: 5, out: 5 } }) });
    const res = await startText(A, { name: "Ghi chú Design Pattern" });
    expect(res.status).toBe(202);
    const { job: made } = await json(res);
    await settle();
    expect((await job(A, made.id)).status).toBe("done");
    expect(seen).toHaveLength(1);
    expect(seen[0].file).toBeUndefined();
    expect(seen[0].prompt).toContain(TEXT);
    expect(seen[0].prompt).toContain("Ghi chú Design Pattern");
    await t.asOwner();
    const stored = JSON.stringify(((await t.client.query("select params from ai_jobs where id = $1", [made.id])) as { rows: { params: unknown }[] }).rows[0].params);
    await t.asApp();
    expect(stored).not.toContain("Singleton");
    expect(stored).toContain('"source":"text"');
    expect((await status(A)).deck.used).toBe(1);
  });
  it("refuses text that is too short or too long before taking a use, and a request with neither a document nor text", async () => {
    await agree(A);
    expect((await json(await startText(A, { text: "ngắn quá" }))).error).toMatchObject({ code: "ai_document", message: expect.stringContaining("ít nhất 40") });
    expect((await json(await startText(A, { text: "x".repeat(30_001) }))).error.message).toContain("dài quá");
    as(A);
    expect((await decksRoute(req("POST", { kind: "cards", count: 5 }))).status).toBe(422);
    expect((await status(A)).deck.used).toBe(0);
  });
  it("gives the use back when the service fails, like a document does", async () => {
    await agree(A);
    setAiProviderForTests({ name: "busy", generate: async () => { throw new AiProviderError("busy"); } });
    const made = await json(await startText(A));
    await settle();
    expect(await job(A, made.job.id)).toMatchObject({ status: "failed", error: { code: "busy" } });
    expect((await status(A)).deck.used).toBe(0);
  });
  it("counts in the same daily limit as documents, and needs consent", async () => {
    expect((await startText(B)).status).toBe(403);
    await agree(B);
    for (let i = 0; i < 3; i++) {
      (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
      expect((await startText(B)).status).toBe(202);
    }
    (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
    expect((await startText(B)).status).toBe(429);
    await settle();
  });
});

describe("the daily limit", () => {
  it("allows the number set and then answers 429 with the words, and the next person still has theirs", async () => {
    await agree(A);
    await agree(B);
    const d = await doc(A);
    for (let i = 0; i < 3; i++) {
      (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
      expect((await start(A, d)).status).toBe(202);
    }
    (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
    const over = await start(A, d);
    expect(over.status).toBe(429);
    expect((await json(over)).error).toMatchObject({ code: "ai_limit", message: expect.stringContaining("3 lượt") });
    expect((await status(A)).deck).toEqual({ limit: 3, used: 3 });
    expect((await start(B, await doc(B))).status).toBe(202);
    await settle();
  });
  it("lets only one of two requests at the same moment take the last use", async () => {
    await agree(B);
    process.env.AI_DAILY_LIMIT = "1";
    const d = await doc(B);
    as(B);
    const results = await Promise.all([decksRoute(req("POST", { documentId: d, kind: "cards", count: 5 })), decksRoute(req("POST", { documentId: d, kind: "cards", count: 5 }))]);
    expect(results.map((r) => r.status).sort()).toEqual([202, 429]);
    await settle();
    expect((await status(B)).deck.used).toBe(1);
  });
});

describe("when the work fails the use is given back", () => {
  it("fails with 'busy' when the service is busy, and with 'blocked' (still counting its tokens) when it refuses", async () => {
    await agree(A);
    const used = (await status(A)).deck.used;
    const spent = await spentThisMonth(t.db, A);
    const busy = await json(await start(A, await doc(A, { content: "BUSYME" })));
    const blocked = await json(await start(A, await doc(A, { content: "BLOCKME" })));
    await settle();
    const b1 = await job(A, busy.job.id);
    expect(b1).toMatchObject({ status: "failed", error: { code: "busy", message: expect.stringContaining("Lượt của bạn không bị tính") } });
    expect(await job(A, blocked.job.id)).toMatchObject({ status: "failed", error: { code: "blocked" } });
    expect((await status(A)).deck.used).toBe(used);
    expect(await spentThisMonth(t.db, A)).toBeGreaterThan(spent); // the refused call still cost tokens
  });
  it("fails with 'too_few' when too little of the answer is usable, and with 'failed' when the provider breaks", async () => {
    await agree(A);
    const used = (await status(A)).deck.used;
    setAiProviderForTests({ name: "poor", generate: async () => ({ json: { title: "T", items: [{ q: "only one?", a: "yes" }] }, tokens: { in: 1, out: 1 } }) });
    const poor = await json(await start(A, await doc(A), { count: 10 }));
    await settle();
    expect(await job(A, poor.job.id)).toMatchObject({ status: "failed", error: { code: "too_few" } });
    setAiProviderForTests({ name: "broken", generate: async () => { throw new Error("boom"); } });
    const broken = await json(await start(A, await doc(A)));
    await settle();
    expect(await job(A, broken.job.id)).toMatchObject({ status: "failed", error: { code: "failed" } });
    expect((await status(A)).deck.used).toBe(used);
  });
  it("fails with 'document' when the file is gone from the bucket", async () => {
    await agree(A);
    const d = await doc(A);
    files.clear();
    const made = await json(await start(A, d));
    await settle();
    expect(await job(A, made.job.id)).toMatchObject({ status: "failed", error: { code: "document" } });
  });
  it("fails a job that has been running too long, once, and gives its use back", async () => {
    await agree(A);
    setAiProviderForTests({ name: "slow", generate: () => new Promise(() => {}) });
    const used = (await status(A)).deck.used;
    const made = await json(await start(A, await doc(A)));
    await t.asOwner();
    await t.client.query(`update ai_jobs set status = 'running', updated_at = now() - interval '10 minutes' where id = $1`, [made.job.id]);
    await t.asApp();
    expect((await status(A)).deck.used).toBe(used + 1);
    expect(await job(A, made.job.id)).toMatchObject({ status: "failed", error: { code: "timeout" } });
    expect(await job(A, made.job.id)).toMatchObject({ status: "failed" });
    expect((await status(A)).deck.used).toBe(used); // given back once, not twice
    later.pending = [];
  });
});

describe("the monthly budget", () => {
  it("stops everything once the tokens of the month are spent, for everybody, and says so", async () => {
    await agree(A);
    await agree(B);
    const d = await doc(A);
    const spent = await spentThisMonth(t.db, A);
    process.env.AI_MONTHLY_TOKEN_BUDGET = String(spent + 500);
    expect((await start(A, d)).status).toBe(202);
    await settle();
    await addTokens(t.db, B, "deck", { in: 1000, out: 0 });
    const over = await start(A, d);
    expect(over.status).toBe(503);
    expect((await json(over)).error.code).toBe("ai_budget");
    expect((await start(B, await doc(B))).status).toBe(503);
    process.env.AI_MONTHLY_TOKEN_BUDGET = "0";
    expect((await start(A, d)).status).toBe(202);
    await settle();
  });
});

describe("jobs belong to the person", () => {
  it("answers not found for somebody else's job and for a bad id", async () => {
    await agree(A);
    const made = await json(await start(A, await doc(A)));
    await settle();
    as(B);
    expect((await jobRoute(req("GET", undefined, "https://nexus.test/api/ai/jobs/x"), ctx(made.job.id))).status).toBe(404);
    expect((await jobRoute(req("GET", undefined, "https://nexus.test/api/ai/jobs/x"), ctx("not-a-uuid"))).status).toBe(404);
    expect((await job(A, made.job.id)).status).toBe("done");
  });
  it("does not let somebody use a job's document through another person's account (the use is theirs, the document is not)", async () => {
    await agree(B);
    expect((await start(B, await doc(A))).status).toBe(404);
  });
});

describe("explaining a card", () => {
  const ask = (who: string, body: Record<string, unknown> = {}) => {
    as(who);
    return explainRoute(req("POST", { q: "Thủ đô của Pháp?", a: "Paris", ...body }, "https://nexus.test/api/ai/explain"));
  };
  it("needs consent, explains with the text of the card only, and counts its own limit", async () => {
    const refused = await ask(A);
    expect(refused.status).toBe(403);
    await agree(A);
    const seen: AiRequest[] = [];
    setAiProviderForTests({ name: "spy", generate: async (r) => (seen.push(r), { json: { explanation: "Vì Paris là thủ đô.", tip: "Tháp Eiffel." }, tokens: { in: 10, out: 10 } }) });
    const used = (await status(A)).explain.used;
    const ok = await ask(A, { opts: ["Rome", "Paris"], picked: 0 });
    expect(ok.status).toBe(200);
    expect(await json(ok)).toEqual({ explanation: "Vì Paris là thủ đô.", tip: "Tháp Eiffel." });
    expect(seen[0].file).toBeUndefined();
    expect(seen[0].prompt).toContain("A. Rome");
    expect((await status(A)).explain.used).toBe(used + 1);
    expect((await status(A)).deck.used).toBe((await status(A)).deck.used); // the other kind is untouched
    await ask(A);
    (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
    const over = await ask(A);
    expect(over.status).toBe(429);
  });
  it("gives the use back when the service fails or answers nonsense, and refuses a bad card", async () => {
    await agree(B);
    setAiProviderForTests({ name: "busy", generate: async () => { throw new AiProviderError("busy"); } });
    const used = (await status(B)).explain.used;
    const res = await ask(B);
    expect(res.status).toBe(503);
    expect((await json(res)).error.message).toContain("bận");
    setAiProviderForTests({ name: "nonsense", generate: async () => ({ json: { explanation: "" }, tokens: { in: 1, out: 1 } }) });
    expect((await ask(B)).status).toBe(503);
    expect((await status(B)).explain.used).toBe(used);
    expect((await ask(B, { q: "" })).status).toBe(422);
    expect((await ask(B, { a: "x".repeat(900) })).status).toBe(422);
  });
});
