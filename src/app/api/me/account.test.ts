import { eq, getTableName, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => true }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { POST as deleteRoute } from "@/app/api/me/delete/route";
import { GET as exportRoute } from "@/app/api/me/export/route";
import { deleteAccount, exportAccount } from "@/db/repos/account";
import * as habitsRepo from "@/db/repos/habits";
import * as learnRepo from "@/db/repos/learn";
import * as notesRepo from "@/db/repos/notes";
import * as plansRepo from "@/db/repos/plans";
import * as subjectsRepo from "@/db/repos/subjects";
import { upsertUser } from "@/db/repos/users";
import { documents, gmailConnections, USER_TABLES, users } from "@/db/schema";
import { createTestDb, type TestDb } from "@/db/test-db";
import { withUser } from "@/db/with-user";
import { MemoryLimiter } from "@/lib/api/rate-limit";
import { setObjectStoreForTests, type ObjectStore } from "@/lib/object-store";

let t: TestDb;
let A: string;
let B: string;
const removedKeys: string[] = [];
const store: ObjectStore = {
  presignUpload: async () => "",
  presignDownload: async () => "",
  presignView: async () => "",
  copy: async () => undefined,
  head: async () => null,
  remove: async (key) => void removedKeys.push(key),
};

const SECRET = "ENCRYPTED-REFRESH-TOKEN";
const taskInput = (title: string): plansRepo.TaskInput => ({ title, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [{ t: "bước", done: false }], links: [] });

/** One of everything for a person, so that nothing is forgotten by the export or the deletion. */
async function fill(who: string, tag: string) {
  const subject = await subjectsRepo.createSubject(t.db, who, `Môn ${tag}`);
  const subjectId = subject.ok ? subject.subject.id : null;
  await plansRepo.createTask(t.db, who, taskInput(`Việc ${tag}`));
  await notesRepo.createNote(t.db, who, { title: `Ghi chú ${tag}` });
  await habitsRepo.createHabit(t.db, who, { name: `Thói quen ${tag}`, color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "" });
  await learnRepo.createDeck(t.db, who, { subjectId, title: `Bộ ${tag}`, kind: "cards", items: [{ q: "Hỏi", a: "Đáp", ease: 2.5, ivl: 0, dueDate: "2026-01-01" }] });
  await learnRepo.setTally(t.db, who, { day: "2026-01-01", n: 3, right: 2, subjectId });
  await withUser(t.db, who, async (tx) => {
    await tx.insert(documents).values({ userId: who, name: `${tag}.pdf`, ext: "PDF", sizeBytes: 10, storageKey: `docs/${tag}/file`, status: "ready" });
    await tx.insert(gmailConnections).values({ userId: who, googleEmail: `${tag}@gmail.test`, refreshTokenEnc: SECRET, scope: "gmail.readonly" });
  });
}

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "acct-a@example.com", name: "An" });
  B = await upsertUser(t.db, { email: "acct-b@example.com", name: "Bình" });
  await fill(A, "A");
  await fill(B, "B");
  setObjectStoreForTests(store);
}, 60_000);
afterAll(() => {
  setObjectStoreForTests(null);
  return t.close();
});
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  process.env.GMAIL_ENABLED = "false";
  session.value = { user: { id: A, email: "acct-a@example.com" } };
  removedKeys.length = 0;
});

const req = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://nexus.test${path}`, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });

/** How many rows a person has in all personal tables (counted as the owner, to see what is really stored). */
const count = async (who: string) => {
  await t.asOwner();
  try {
    let n = 0;
    for (const table of USER_TABLES) n += Number((await t.raw.execute(sql.raw(`select count(*) as n from ${getTableName(table)} where user_id = '${who}'`))).rows[0].n);
    return n;
  } finally {
    await t.asApp();
  }
};
const usersLeft = async (...ids: string[]) => {
  await t.asOwner();
  try {
    return Number((await t.raw.execute(sql.raw(`select count(*) as n from users where id in (${ids.map((i) => `'${i}'`).join(",")})`))).rows[0].n);
  } finally {
    await t.asApp();
  }
};

describe("export", () => {
  it("holds all of the data of the person and nobody else's", async () => {
    const data = await exportAccount(t.db, A);
    expect(data.account).toMatchObject({ email: "acct-a@example.com", name: "An" });
    expect(data.tasks.map((x) => x.title)).toEqual(["Việc A"]);
    expect(data.subtasks).toHaveLength(1);
    expect(data.notes.map((x) => x.title)).toEqual(["Ghi chú A"]);
    expect(data.habits.map((x) => x.name)).toEqual(["Thói quen A"]);
    expect(data.decks.map((x) => x.title)).toEqual(["Bộ A"]);
    expect(data.deckItems).toHaveLength(1);
    expect(data.documents.map((x) => x.name)).toEqual(["A.pdf"]);
    expect(data.reviewTally).toHaveLength(1);
    expect(data.subjects.map((x) => x.name)).toEqual(["Môn A"]);
    expect(data.gmail?.connection.googleEmail).toBe("A@gmail.test");
    expect(JSON.stringify(data)).not.toMatch(/Việc B|Bộ B|acct-b|B@gmail/);
  });

  it("never carries the Gmail token or where a file is kept in the bucket", async () => {
    const text = JSON.stringify(await exportAccount(t.db, A));
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain("refreshTokenEnc");
    expect(text).not.toContain("docs/A/file");
    expect(text).not.toContain("storageKey");
  });

  it("is a download from the route: attachment, JSON, 401 without a session", async () => {
    const res = await exportRoute(req("GET", "/api/me/export"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toMatch(/^attachment; filename="nexus-data-\d{4}-\d{2}-\d{2}\.json"$/);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(JSON.parse(await res.text()).app).toBe("nexus");
    session.value = null;
    expect((await exportRoute(req("GET", "/api/me/export"))).status).toBe(401);
  });
});

describe("delete account", () => {
  it("the app role cannot delete a user directly, and the function refuses to delete somebody else", async () => {
    await expect(t.db.delete(users).where(eq(users.id, B))).rejects.toThrow(); // the app role has no DELETE right on users
    expect(await usersLeft(A, B)).toBe(2);
    await expect(withUser(t.db, A, (tx) => tx.execute(sql`select nexus_delete_user(${B}::uuid)`))).rejects.toThrow();
    expect(await usersLeft(A, B)).toBe(2);
    expect(await count(B)).toBeGreaterThan(0);
  });

  it("is refused without the typed word, from another site, and without a session", async () => {
    expect((await deleteRoute(req("POST", "/api/me/delete", { confirm: "" }))).status).toBe(422);
    expect((await deleteRoute(req("POST", "/api/me/delete", { confirm: "không" }))).status).toBe(422);
    expect((await deleteRoute(req("POST", "/api/me/delete", { confirm: "XÓA" }, { origin: "https://evil.example" }))).status).toBe(403);
    session.value = null;
    expect((await deleteRoute(req("POST", "/api/me/delete", { confirm: "XÓA" }))).status).toBe(401);
    expect(await count(A)).toBeGreaterThan(0);
  });

  it("removes every row of the person and their files, and leaves everybody else alone", async () => {
    const before = await count(B);
    const res = await deleteRoute(req("POST", "/api/me/delete", { confirm: "xóa" })); // case does not matter
    expect(res.status).toBe(200);
    expect(await count(A)).toBe(0);
    expect(await count(B)).toBe(before);
    expect(removedKeys).toEqual(["docs/A/file"]);
    expect(await usersLeft(A)).toBe(0);
  });

  it("deleting twice answers not found, never an error", async () => {
    const res = await deleteRoute(req("POST", "/api/me/delete", { confirm: "XÓA" }));
    expect(res.status).toBe(404);
  });

  it("the repo function reports the files that were there", async () => {
    expect(await deleteAccount(t.db, B)).toEqual({ removed: true, fileKeys: ["docs/B/file"] });
    expect(await count(B)).toBe(0);
  });
});
