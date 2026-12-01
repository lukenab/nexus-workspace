import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { GET as purgeCron } from "@/app/api/cron/purge-deleted/route";
import { POST as itemsRoute } from "@/app/api/decks/[id]/items/route";
import { PATCH as patchItemRoute } from "@/app/api/decks/[id]/items/[itemId]/route";
import { GET as decksRoute, POST as createDeckRoute } from "@/app/api/decks/route";
import { POST as completeRoute } from "@/app/api/learn-images/[id]/complete/route";
import { POST as startRoute } from "@/app/api/learn-images/route";
import { GET as urlsRoute } from "@/app/api/learn-images/urls/route";
import { POST as acceptRoute } from "@/app/api/shares/[id]/accept/route";
import { POST as sendRoute } from "@/app/api/shares/route";
import { deleteAccount, exportAccount } from "@/db/repos/account";
import { MAX_ITEM_IMAGES, sweepItemImages } from "@/db/repos/item-images";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { withUser } from "@/db/with-user";
import { MemoryLimiter } from "@/lib/api/rate-limit";
import { setObjectStoreForTests, type ObjectStore } from "@/lib/object-store";

let t: TestDb;
let A: string;
let B: string;
const EMAIL: Record<string, string> = {};
const files = new Map<string, number>();
const removed: string[] = [];
const copied: [string, string][] = [];
const store: ObjectStore = {
  presignUpload: async (key, o) => `https://r2.test/put/${key}?size=${o.size}&type=${encodeURIComponent(o.contentType)}`,
  presignDownload: async (key) => `https://r2.test/get/${key}`,
  presignView: async (key) => `https://r2.test/view/${key}`,
  copy: async (from, to) => {
    if (!files.has(from)) throw new Error("no such file");
    files.set(to, files.get(from)!);
    copied.push([from, to]);
  },
  head: async (key) => (files.has(key) ? { size: files.get(key)! } : null),
  remove: async (key) => void (files.delete(key), removed.push(key)),
};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "boss@example.com", name: "Boss" });
  B = await upsertUser(t.db, { email: "an@example.com", name: "An" });
  EMAIL[A] = "boss@example.com";
  EMAIL[B] = "an@example.com";
  setObjectStoreForTests(store);
}, 60_000);
afterAll(() => {
  setObjectStoreForTests(null);
  return t.close();
});
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  process.env.OWNER_EMAIL = "boss@example.com";
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, url = "https://nexus.test/api/learn-images", headers: Record<string, string> = {}) =>
  new Request(url, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string, itemId?: string) => ({ params: Promise.resolve({ id, itemId: itemId ?? "" }) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const keyOf = (ticket: Record<string, any>): string => new URL(ticket.upload.url).pathname.replace("/put/", ""); // eslint-disable-line @typescript-eslint/no-explicit-any

/** The whole flow: ask, send the file (here: put it in the fake bucket), tell the server it arrived. Returns the id the question names. */
const sendImage = async (who: string, over: Record<string, unknown> = {}, size = 4096) => {
  as(who);
  const res = await startRoute(req("POST", { size, type: "image/webp", ...over }));
  expect(res.status).toBe(201);
  const ticket = await json(res);
  files.set(keyOf(ticket), size);
  const done = await completeRoute(req("POST", undefined, `https://nexus.test/api/learn-images/${ticket.image.id}/complete`), ctx(ticket.image.id));
  expect(done.status).toBe(200);
  return ticket.image.id as string;
};
const question = (extra: Record<string, unknown> = {}) => ({ q: "Thời gian của đường găng?", a: "14", opts: ["11", "14", "9", "13"], ans: 1, ease: 2.5, ivl: 0, dueDate: "2030-01-01", ...extra });
const newDeck = async (who: string, items: Record<string, unknown>[], kind = "quiz") => {
  as(who);
  const res = await createDeckRoute(req("POST", { subjectId: null, title: "Bộ có hình", kind, items }, "https://nexus.test/api/decks"));
  return { res, body: await json(res) };
};
const rowOf = async (who: string, sqlText: ReturnType<typeof sql>) => withUser(t.db, who, async (tx) => (await tx.execute(sqlText)).rows as Record<string, any>[]); // eslint-disable-line @typescript-eslint/no-explicit-any

describe("sending the picture of a question", () => {
  it("answers 401 without a session, 503 without a database, and 403 for a change from another site", async () => {
    as(null);
    expect((await startRoute(req("POST", { size: 10, type: "image/webp" }))).status).toBe(401);
    expect((await urlsRoute(req("GET", undefined, "https://nexus.test/api/learn-images/urls?ids="))).status).toBe(401);
    as(A);
    expect((await startRoute(req("POST", { size: 10, type: "image/webp" }, undefined, { origin: "https://evil.example" }))).status).toBe(403);
    dbRef.configured = false;
    expect((await startRoute(req("POST", { size: 10, type: "image/webp" }))).status).toBe(503);
  });

  it("makes the row, answers with an address in the person's own folder, and the picture can be shown once it arrived", async () => {
    const res = await startRoute(req("POST", { size: 5000, type: "image/webp" }));
    expect(res.status).toBe(201);
    const ticket = await json(res);
    expect(ticket.upload.url).toContain(`/u/${A}/img/${ticket.image.id}.webp`);
    expect(ticket.upload.headers).toEqual({ "Content-Type": "image/webp" });
    // before the file arrived nothing can be shown
    const before = await json(await urlsRoute(req("GET", undefined, `https://nexus.test/api/learn-images/urls?ids=${ticket.image.id}`)));
    expect(before.urls).toEqual({});
    files.set(keyOf(ticket), 4321);
    expect((await completeRoute(req("POST"), ctx(ticket.image.id))).status).toBe(200);
    const after = await json(await urlsRoute(req("GET", undefined, `https://nexus.test/api/learn-images/urls?ids=${ticket.image.id}`)));
    expect(after.urls[ticket.image.id]).toBe(`https://r2.test/view/u/${A}/img/${ticket.image.id}.webp`);
    expect((await rowOf(A, sql`select size_bytes, status from item_images where id = ${ticket.image.id}`))[0]).toMatchObject({ size_bytes: 4321, status: "ready" });
  });

  it("takes only WebP, JPEG and PNG, at most 2 MB", async () => {
    expect((await startRoute(req("POST", { size: 10, type: "application/pdf" }))).status).toBe(422);
    expect((await startRoute(req("POST", { size: 10, type: "image/svg+xml" }))).status).toBe(422);
    const big = await startRoute(req("POST", { size: 2 * 1024 * 1024 + 1, type: "image/webp" }));
    expect(big.status).toBe(422);
    expect((await json(big)).error.message).toContain("2 MB");
    expect((await startRoute(req("POST", { size: 2 * 1024 * 1024, type: "image/png" }))).status).toBe(201);
  });

  it("removes the picture when the file did not arrive, or is bigger than it said", async () => {
    const lost = await json(await startRoute(req("POST", { size: 100, type: "image/jpeg" })));
    const gone = await completeRoute(req("POST"), ctx(lost.image.id));
    expect(gone.status).toBe(422);
    expect(await rowOf(A, sql`select id from item_images where id = ${lost.image.id}`)).toEqual([]);
    const fat = await json(await startRoute(req("POST", { size: 100, type: "image/jpeg" })));
    files.set(keyOf(fat), 3 * 1024 * 1024);
    expect((await completeRoute(req("POST"), ctx(fat.image.id))).status).toBe(422);
    expect(removed).toContain(keyOf(fat));
  });

  it("shows only the person's own pictures, and does not say whether somebody else has one", async () => {
    const mine = await sendImage(A);
    const theirs = await sendImage(B);
    as(A);
    const res = await json(await urlsRoute(req("GET", undefined, `https://nexus.test/api/learn-images/urls?ids=${mine},${theirs}`)));
    expect(Object.keys(res.urls)).toEqual([mine]);
    // B cannot finish A's picture either
    as(B);
    expect((await completeRoute(req("POST"), ctx(mine))).status).toBe(404);
    expect((await urlsRoute(req("GET", undefined, "https://nexus.test/api/learn-images/urls?ids=nope"))).status).toBe(422);
  });

  it("keeps one person to 500 pictures", async () => {
    const C = await upsertUser(t.db, { email: "c@example.com", name: "C" });
    EMAIL[C] = "c@example.com";
    await withUser(t.db, C, async (tx) => {
      await tx.execute(sql`insert into item_images (user_id, storage_key, mime, size_bytes, status) select ${C}::uuid, 'u/c/img/' || g || '.webp', 'image/webp', 10, 'ready' from generate_series(1, ${MAX_ITEM_IMAGES}) g`);
    });
    as(C);
    const res = await startRoute(req("POST", { size: 10, type: "image/webp" }));
    expect(res.status).toBe(422);
    expect((await json(res)).error.message).toContain("500");
  });
});

describe("a question with a picture", () => {
  it("is made with its picture, comes back with it, and the picture can be taken away", async () => {
    const img = await sendImage(A);
    const { res, body } = await newDeck(A, [question({ img })]);
    expect(res.status).toBe(201);
    expect(body.deck.items[0].img).toBe(img);
    const listed = (await json(await decksRoute(req("GET", undefined, "https://nexus.test/api/decks")))).decks.find((d: { id: string }) => d.id === body.deck.id);
    expect(listed.items[0].img).toBe(img);
    // a question without a picture (leaving it out in a change keeps it, "" takes it away)
    const id = body.deck.items[0].id as string;
    const keep = await patchItemRoute(req("PATCH", { q: "Câu đã sửa" }, "https://nexus.test/x"), ctx(body.deck.id, id));
    expect((await json(keep)).item.img).toBe(img);
    const off = await patchItemRoute(req("PATCH", { img: "" }, "https://nexus.test/x"), ctx(body.deck.id, id));
    expect((await json(off)).item.img).toBeUndefined();
    // and another one can be put on it
    const second = await sendImage(A);
    const on = await patchItemRoute(req("PATCH", { img: second }, "https://nexus.test/x"), ctx(body.deck.id, id));
    expect((await json(on)).item.img).toBe(second);
  });

  it("is added to a deck that exists, with its picture", async () => {
    const { body } = await newDeck(A, [question()]);
    const img = await sendImage(A);
    const res = await itemsRoute(req("POST", question({ img, q: "Câu thêm" }), "https://nexus.test/x"), ctx(body.deck.id));
    expect(res.status).toBe(201);
    expect((await json(res)).item.img).toBe(img);
  });

  it("cannot name a picture that is not there, is not ready, or is somebody else's (422), nor put one on a card", async () => {
    const theirs = await sendImage(B);
    const bad = await newDeck(A, [question({ img: theirs })]);
    expect(bad.res.status).toBe(422);
    expect(bad.body.error.fields.img).toBeTruthy();
    expect((await newDeck(A, [question({ img: crypto.randomUUID() })])).res.status).toBe(422);
    as(A);
    const pending = await json(await startRoute(req("POST", { size: 100, type: "image/webp" })));
    expect((await newDeck(A, [question({ img: pending.image.id })])).res.status).toBe(422);
    const mine = await sendImage(A);
    const cards = await newDeck(A, [{ q: "dog", a: "chó", img: mine, ease: 2.5, ivl: 0, dueDate: "2030-01-01" }], "cards");
    expect(cards.res.status).toBe(422);
    const { body } = await newDeck(A, [question()]);
    const patch = await patchItemRoute(req("PATCH", { img: theirs }, "https://nexus.test/x"), ctx(body.deck.id, body.deck.items[0].id));
    expect(patch.status).toBe(422);
  });
});

describe("pictures that nothing uses any more", () => {
  // the table forces row level security, so a change is made as the person whose rows they are
  const backdate = (except?: string) => withUser(t.db, A, (tx) => tx.execute(sql`update item_images set created_at = now() - interval '3 days' where id <> ${except ?? crypto.randomUUID()}`));

  it("are swept after two days: the file is removed from the bucket, and a picture a question uses stays", async () => {
    const used = await sendImage(A);
    await newDeck(A, [question({ img: used })]);
    const unused = await sendImage(A);
    const youngUnused = await sendImage(A);
    await backdate(youngUnused);
    const keys = await sweepItemImages(t.db);
    expect(keys).toContain(`u/${A}/img/${unused}.webp`);
    expect(keys).not.toContain(`u/${A}/img/${used}.webp`);
    expect(keys).not.toContain(`u/${A}/img/${youngUnused}.webp`);
    expect(await rowOf(A, sql`select id from item_images where id in (${used}, ${youngUnused})`)).toHaveLength(2);
    expect(await rowOf(A, sql`select id from item_images where id = ${unused}`)).toEqual([]);
  });

  it("go when the cron runs, with the picture of a question that was taken out or a deck that was wiped", async () => {
    const img = await sendImage(A);
    const { body } = await newDeck(A, [question({ img })]);
    await backdate();
    process.env.CRON_SECRET = "s3cret";
    const run = () => purgeCron(new Request("https://nexus.test/api/cron/purge-deleted", { headers: { authorization: "Bearer s3cret" } }));
    // still used: kept
    await run();
    expect(removed).not.toContain(`u/${A}/img/${img}.webp`);
    // the deck is wiped for good; the picture is unused from then on and goes with the next run
    await withUser(t.db, A, (tx) => tx.execute(sql`delete from decks where id = ${body.deck.id}`));
    const swept = await json(await run());
    expect(swept.images).toBeGreaterThanOrEqual(1);
    expect(removed).toContain(`u/${A}/img/${img}.webp`);
    delete process.env.CRON_SECRET;
  });

  it("are kept while a share that holds them waits for an answer", async () => {
    const img = await sendImage(A);
    const { body } = await newDeck(A, [question({ img })]);
    as(A);
    const sent = await sendRoute(req("POST", { recipientId: B, kind: "deck", sourceId: body.deck.id }, "https://nexus.test/api/shares"));
    expect(sent.status).toBe(201);
    await withUser(t.db, A, (tx) => tx.execute(sql`delete from decks where id = ${body.deck.id}`));
    await backdate();
    expect(await sweepItemImages(t.db)).not.toContain(`u/${A}/img/${img}.webp`);
    expect(await rowOf(A, sql`select id from item_images where id = ${img}`)).toHaveLength(1);
  });
});

describe("a deck with pictures that is sent to somebody", () => {
  it("is copied with its pictures into the recipient's own folder, and the copy does not depend on the sender's files", async () => {
    const withPicture = await sendImage(A);
    const { body } = await newDeck(A, [question({ img: withPicture }), question({ q: "Không hình" })]);
    as(A);
    const sent = await json(await sendRoute(req("POST", { recipientId: B, kind: "deck", sourceId: body.deck.id }, "https://nexus.test/api/shares")));
    const payloadText = (await rowOf(A, sql`select payload::text as p from shares where id = ${sent.share.id}`))[0].p as string;
    expect(payloadText).toContain(`u/${A}/img/${withPicture}.webp`);

    as(B);
    copied.length = 0;
    const accepted = await acceptRoute(req("POST", undefined, `https://nexus.test/api/shares/${sent.share.id}/accept`), ctx(sent.share.id));
    expect(accepted.status).toBe(200);
    const made = await json(accepted);
    expect(copied).toHaveLength(1);
    expect(copied[0][0]).toBe(`u/${A}/img/${withPicture}.webp`);
    expect(copied[0][1]).toMatch(new RegExp(`^u/${B}/img/[0-9a-f-]{36}\\.webp$`));
    const items = await rowOf(B, sql`select question, image_id from deck_items where deck_id = ${made.id} order by position`);
    expect(items[0].image_id).toBeTruthy();
    expect(items[0].image_id).not.toBe(withPicture);
    expect(items[1].image_id).toBeNull();
    const mine = await rowOf(B, sql`select storage_key, status from item_images where id = ${items[0].image_id}`);
    expect(mine[0]).toMatchObject({ storage_key: copied[0][1], status: "ready" });
    // the recipient can show it; the sender's own picture is not in their reach
    const urls = await json(await urlsRoute(req("GET", undefined, `https://nexus.test/api/learn-images/urls?ids=${items[0].image_id},${withPicture}`)));
    expect(Object.keys(urls.urls)).toEqual([items[0].image_id]);
    // the sender's picture can go; the copy stays
    await withUser(t.db, A, (tx) => tx.execute(sql`update item_images set created_at = now() - interval '3 days'`));
    await withUser(t.db, A, (tx) => tx.execute(sql`delete from decks where id = ${body.deck.id}`));
    await sweepItemImages(t.db);
    expect(files.has(copied[0][1])).toBe(true);
    expect(await rowOf(B, sql`select id from item_images where id = ${items[0].image_id}`)).toHaveLength(1);
  });

  it("comes without a picture that is gone from the bucket, and the question is still there", async () => {
    const gone = await sendImage(A);
    const { body } = await newDeck(A, [question({ img: gone })]);
    as(A);
    const sent = await json(await sendRoute(req("POST", { recipientId: B, kind: "deck", sourceId: body.deck.id }, "https://nexus.test/api/shares")));
    files.delete(`u/${A}/img/${gone}.webp`);
    as(B);
    const accepted = await json(await acceptRoute(req("POST", undefined, "https://nexus.test/x"), ctx(sent.share.id)));
    const items = await rowOf(B, sql`select image_id from deck_items where deck_id = ${accepted.id}`);
    expect(items).toHaveLength(1);
    expect(items[0].image_id).toBeNull();
  });
});

describe("the account", () => {
  it("lists the pictures in the export (without their keys) and returns their files to remove when the account is deleted", async () => {
    const img = await sendImage(B);
    const data = (await exportAccount(t.db, B)) as unknown as { itemImages: { id: string; storageKey?: string }[] };
    expect(data.itemImages.map((x) => x.id)).toContain(img);
    expect(data.itemImages.every((x) => x.storageKey === undefined)).toBe(true);
    const out = await deleteAccount(t.db, B);
    expect(out.removed).toBe(true);
    expect(out.fileKeys).toContain(`u/${B}/img/${img}.webp`);
  });
});
