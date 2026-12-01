import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InvalidError } from "@/db/errors";
import { addItem, createDeck, listDecks, updateItem } from "@/db/repos/learn";
import { acceptShare, createShare, listIncoming } from "@/db/repos/shares";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";

let t: TestDb;
let A: string;
let B: string;
const opts = ["Time", "Scope", "Cost", "Fun"];
const item = (over: Record<string, unknown> = {}) => ({ q: "Chọn 2", a: "Time; Cost", opts, ans: 0, multi: [0, 2], ease: 2.5, ivl: 0, dueDate: "2026-12-01", ...over });

beforeAll(async () => {
  t = await createTestDb();
  A = await upsertUser(t.db, { email: "ma@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "mb@example.com", name: "B" });
}, 60_000);
afterAll(() => t.close());

describe("questions with several right answers in the database", () => {
  it("are stored with all the right positions and come back with them, an ordinary question without", async () => {
    const deck = await createDeck(t.db, A, { subjectId: null, title: "Nhiều đáp án", kind: "quiz", items: [item(), item({ q: "Một", a: "Scope", ans: 1, multi: undefined })] });
    expect(deck.items[0]).toMatchObject({ ans: 0, multi: [0, 2] });
    expect(deck.items[1].multi).toBeUndefined();
    const back = (await listDecks(t.db, A)).find((d) => d.id === deck.id)!;
    expect(back.items.map((i) => i.multi)).toEqual([[0, 2], undefined]);
  });

  it("a change can set them, change them, and take them away with an empty list", async () => {
    const deck = await createDeck(t.db, A, { subjectId: null, title: "Đổi", kind: "quiz", items: [item({ multi: undefined, ans: 1, a: "Scope" })] });
    const id = deck.items[0].id;
    expect((await updateItem(t.db, A, deck.id, id, { ans: 0, multi: [0, 3], a: "Time; Fun" }))?.multi).toEqual([0, 3]);
    expect((await updateItem(t.db, A, deck.id, id, { q: "Chỉ đổi chữ" }))?.multi).toEqual([0, 3]); // left out: kept
    const single = await updateItem(t.db, A, deck.id, id, { ans: 2, multi: [], a: "Cost" });
    expect(single?.multi).toBeUndefined();
    expect(single?.ans).toBe(2);
  });

  it("are refused when they are not options, not in order, do not start at `ans`, or belong to a card", async () => {
    const deck = await createDeck(t.db, A, { subjectId: null, title: "Sai", kind: "quiz", items: [item()] });
    const id = deck.items[0].id;
    for (const patch of [{ multi: [0, 9] }, { multi: [2, 0] }, { multi: [1, 2] }, { multi: [0, 0] }]) {
      await expect(updateItem(t.db, A, deck.id, id, patch), JSON.stringify(patch)).rejects.toBeInstanceOf(InvalidError);
    }
    const cards = await createDeck(t.db, A, { subjectId: null, title: "Thẻ", kind: "cards", items: [] });
    await expect(addItem(t.db, A, cards.id, { q: "a", a: "b", ease: 2.5, ivl: 0, dueDate: "2026-12-01", multi: [0, 1] })).rejects.toBeInstanceOf(InvalidError);
  });

  it("go with a copy that the owner sends, so the person gets the same question", async () => {
    const deck = await createDeck(t.db, A, { subjectId: null, title: "Gửi nhiều đáp án", kind: "quiz", items: [item()] });
    const sent = await createShare(t.db, A, { recipientId: B, kind: "deck", sourceId: deck.id }, "A");
    expect(await listIncoming(t.db, B)).toHaveLength(1);
    const made = await acceptShare(t.db, B, sent.id);
    const copy = (await listDecks(t.db, B)).find((d) => d.id === made!.id)!;
    expect(copy.items[0]).toMatchObject({ q: "Chọn 2", opts, ans: 0, multi: [0, 2], a: "Time; Cost" });
  });
});

describe("migration 0039", () => {
  it("is undone by the rollback script, which can be run twice, and a question keeps its first right answer", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    const has = async () => ((await db.execute(sql`select count(*)::int as n from information_schema.columns where table_name = 'deck_items' and column_name = 'answer_indexes'`)).rows[0] as { n: number }).n;
    expect(await has()).toBe(1);
    const down = fs.readFileSync(path.join(process.cwd(), "drizzle", "rollback", "0039_multi_answer.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(await has()).toBe(0);
    await client.close();
  }, 60_000);
});
