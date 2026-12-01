import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { listDecks } from "@/db/repos/learn";
import { createNote, listNotes } from "@/db/repos/notes";
import { clearSample, hasSample, welcomeDay } from "@/db/repos/sample";
import { sampleRows } from "@/db/schema";
import { registerSignIn } from "@/db/sign-in";
import { createTestDb, type TestDb } from "@/db/test-db";
import { withUser } from "@/db/with-user";
import { studyModes } from "@/lib/learn";
import { listHabits } from "@/db/repos/habits";
import { listTasks } from "@/db/repos/plans";

let t: TestDb;
let A: string;
let B: string;
beforeAll(async () => {
  t = await createTestDb();
  A = await registerSignIn(t.db, { email: "sample.a@example.com", name: "A" });
  B = await registerSignIn(t.db, { email: "sample.b@example.com", name: "B" });
}, 60_000);
afterAll(() => t.close());

const count = async (who: string, table: string) => withUser(t.db, who, async (tx) => Number((await tx.execute(sql.raw(`select count(*) as n from ${table} where user_id = '${who}'`))).rows[0].n));

describe("the sample data of a new person", () => {
  it("is made when they first sign in: a note, three tasks, two habits, two decks", async () => {
    expect(await hasSample(t.db, A)).toBe(true);
    expect(await count(A, "notes")).toBe(1);
    expect(await count(A, "plan_tasks")).toBe(3);
    expect(await count(A, "plan_subtasks")).toBe(3);
    expect(await count(A, "task_note_links")).toBe(1);
    expect(await count(A, "habits")).toBe(2);
    expect(await count(A, "decks")).toBe(2);
    expect(await count(A, "deck_items")).toBe(13);
    expect(await count(A, "sample_rows")).toBe(8);
  });

  it("is not made again at the next sign-in", async () => {
    await registerSignIn(t.db, { email: "sample.a@example.com", name: "A again" });
    expect(await count(A, "notes")).toBe(1);
    expect(await count(A, "sample_rows")).toBe(8);
  });

  it("has no subjects, and its tasks are dated from today", async () => {
    expect(await count(A, "subjects")).toBe(0);
    const tasks = await listTasks(t.db, A);
    expect(tasks.every((x) => x.subjectId === null)).toBe(true);
    expect(tasks.map((x) => x.date).sort()).toEqual([welcomeDay(new Date()), welcomeDay(new Date()), welcomeDay(new Date(), 1)].sort());
  });

  it("gives a deck of flashcards that can also be studied as multiple choice, and a quiz whose right answer is one of its options", async () => {
    const decks = await listDecks(t.db, A);
    const cards = decks.find((d) => d.kind === "cards")!;
    const quiz = decks.find((d) => d.kind === "quiz")!;
    expect(studyModes({ ...cards, items: cards.items.map((i) => ({ ...i })) } as never)).toEqual(["flashcard", "quiz"]);
    expect(studyModes(quiz as never)).toEqual(["quiz"]);
    for (const i of quiz.items) expect(i.opts![i.ans!]).toBe(i.a);
    expect(cards.items.every((i) => i.dueDate === welcomeDay(new Date()))).toBe(true);
  });

  it("is the person's own and nobody else's", async () => {
    expect(await count(B, "notes")).toBe(1);
    const titles = (await listNotes(t.db, B)).map((n) => n.title);
    expect(titles).toEqual(["Mẫu · Chào mừng đến với Nexus"]);
  });
});

describe("Xóa dữ liệu mẫu", () => {
  it("puts away only the sample rows, and what the person made stays", async () => {
    const mine = await createNote(t.db, A, { title: "Của tôi", blocks: [] });
    expect(await clearSample(t.db, A)).toBe(8);
    expect(await hasSample(t.db, A)).toBe(false);
    expect((await listNotes(t.db, A)).map((n) => n.id)).toEqual([mine.id]);
    expect(await listDecks(t.db, A)).toEqual([]);
    expect(await listHabits(t.db, A)).toEqual([]);
    expect(await listTasks(t.db, A)).toEqual([]);
    expect(await count(A, "sample_rows")).toBe(0);
  });

  it("hides them the way a delete does: archived and deleted, wiped for good a day later", async () => {
    const all = await listDecks(t.db, A, { scope: "all" });
    expect(all).toHaveLength(2);
    expect(all.every((d) => d.archivedAt !== null && d.deletedAt !== null)).toBe(true);
  });

  it("answers ok when there is nothing left, and does not touch somebody else's samples", async () => {
    expect(await clearSample(t.db, A)).toBe(0);
    expect(await hasSample(t.db, B)).toBe(true);
    expect(await listDecks(t.db, B)).toHaveLength(2);
  });

  it("still counts as sample data while any of it is in use, and not once the person put all of it away themselves", async () => {
    const C = await registerSignIn(t.db, { email: "sample.c@example.com", name: "C" });
    const ids = await withUser(t.db, C, async (tx) => (await tx.select().from(sampleRows).where(eq(sampleRows.userId, C))).map((r) => [r.tableName, r.rowId] as const));
    const later = ids.filter(([table]) => table !== "notes");
    await withUser(t.db, C, async (tx) => {
      for (const [table, id] of later) await tx.execute(sql`update ${sql.raw(table)} set archived_at = now() where id = ${id}`);
    });
    expect(await hasSample(t.db, C)).toBe(true); // the note is still there
    await withUser(t.db, C, async (tx) => {
      await tx.execute(sql`update notes set deleted_at = now(), archived_at = now() where user_id = ${C}`);
    });
    expect(await hasSample(t.db, C)).toBe(false);
  });
});

describe("the admin numbers", () => {
  it("leave the sample rows out, and count what the person makes", async () => {
    const usage = async () => Object.fromEntries(((await t.db.execute(sql`select * from nexus_admin_usage()`)).rows as { feature: string; total: string; people: number }[]).map((r) => [r.feature, [Number(r.total), Number(r.people)]]));
    const D = await registerSignIn(t.db, { email: "sample.d@example.com", name: "D" });
    const before = await usage();
    await createNote(t.db, D, { title: "Thật", blocks: [] });
    const after = await usage();
    // B and D still have all their samples: they add nothing; D's own note adds one note and, being the first, one person
    expect(after.notes[0]).toBe(before.notes[0] + 1);
    expect(after.tasks).toEqual(before.tasks);
    expect(after.decks).toEqual(before.decks);
    expect(after.habits).toEqual(before.habits);
    expect(after.notes[1]).toBe(before.notes[1] + 1);
  });
});

describe("migrations 0034 to 0036", () => {
  it("are undone by the rollback script, which can be run twice, and the admin numbers still work", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    const exists = async () => ((await db.execute(sql`select to_regclass('sample_rows') as t`)).rows[0] as { t: string | null }).t;
    expect(await exists()).toBe("sample_rows");
    const down = fs.readFileSync(path.join(process.cwd(), "drizzle", "rollback", "0034_sample_rows.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(await exists()).toBeNull();
    expect((await db.execute(sql`select * from nexus_admin_usage()`)).rows).toHaveLength(6);
    await client.close();
  }, 60_000);
});
