import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as notesRepo from "@/db/repos/notes";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";

let t: TestDb;
let A: string;
let B: string;
const migration = readFileSync(path.join(process.cwd(), "drizzle", "0013_inbox_is_no_category.sql"), "utf8");
const rows = async <R>(q: ReturnType<typeof sql>) => (await t.raw.execute(q)).rows as R[];

beforeAll(async () => {
  t = await createTestDb();
  A = await upsertUser(t.db, { email: "inbox-a@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "inbox-b@example.com", name: "B" });
}, 60_000);
afterAll(() => t.close());

describe("0013: Hộp thư is no category", () => {
  it("puts the notes of a category named Hộp thư back to no category and removes the category, for every person, and keeps the others", async () => {
    // the old way: saving an email made a real category named "Hộp thư"
    await t.asOwner();
    for (const user of [A, B]) {
      await t.raw.execute(sql`insert into note_categories (user_id, name, color, position) values (${user}, 'Hộp thư', '#8a9592', 0), (${user}, 'Môn khác', '#3a73b8', 1)`);
    }
    await t.asApp();
    const cats = await notesRepo.listCategories(t.db, A);
    const ghost = cats.find((c) => c.name === "Hộp thư")!;
    const other = cats.find((c) => c.name === "Môn khác")!;
    const inInbox = await notesRepo.createNote(t.db, A, { title: "Email đã lưu", categoryId: ghost.id, source: "gmail" });
    const inOther = await notesRepo.createNote(t.db, A, { title: "Ghi chú môn", categoryId: other.id });
    const bNote = await notesRepo.createNote(t.db, B, { title: "Của B", categoryId: (await notesRepo.listCategories(t.db, B)).find((c) => c.name === "Hộp thư")!.id });

    await t.asOwner();
    await t.raw.execute(sql.raw(migration));
    await t.asApp();

    expect((await notesRepo.listCategories(t.db, A)).map((c) => c.name)).toEqual(["Môn khác"]);
    expect((await notesRepo.listCategories(t.db, B)).map((c) => c.name)).toEqual(["Môn khác"]);
    expect((await notesRepo.getNote(t.db, A, inInbox.id))?.categoryId).toBeNull();
    expect((await notesRepo.getNote(t.db, A, inOther.id))?.categoryId).toBe(other.id);
    expect((await notesRepo.getNote(t.db, B, bNote.id))?.categoryId).toBeNull();
  });
  it("can be run again with nothing left to change", async () => {
    await t.asOwner();
    await t.raw.execute(sql.raw(migration));
    const left = await rows<{ n: number }>(sql`select count(*)::int as n from note_categories where lower(name) = lower('Hộp thư')`);
    await t.asApp();
    expect(left[0].n).toBe(0);
    expect((await notesRepo.listCategories(t.db, A)).map((c) => c.name)).toEqual(["Môn khác"]);
  });
});
