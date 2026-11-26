import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as plansRepo from "@/db/repos/plans";
import * as subjectsRepo from "@/db/repos/subjects";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { SUBJECT_PALETTE } from "@/config/subjects";

let t: TestDb;
let A: string;
beforeAll(async () => {
  t = await createTestDb();
  A = await upsertUser(t.db, { email: "subjects-a@example.com", name: "A" });
}, 60_000);
afterAll(() => t.close());

const created = async (name: string) => {
  const r = await subjectsRepo.createSubject(t.db, A, name);
  if (!r.ok) throw new Error(r.error);
  return r.subject;
};
const task = (subjectId: string | null): plansRepo.TaskInput => ({ title: "t", subjectId, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [] });

describe("creating and renaming", () => {
  it("starts with nothing: nobody gets ready-made subjects", async () => {
    expect(await subjectsRepo.listSubjects(t.db, A)).toEqual([]);
  });
  it("trims and collapses the name, and takes the palette in turn for the color", async () => {
    const a = await created("  Toán   rời  rạc ");
    const b = await created("Vật lý");
    expect(a.name).toBe("Toán rời rạc");
    expect(a.color).toBe(SUBJECT_PALETTE[0]);
    expect(b.color).toBe(SUBJECT_PALETTE[1]);
    expect(a.archivedAt).toBeNull();
  });
  it("is checked on the server: empty, too long, Cá nhân, and the same name in another case", async () => {
    expect(await subjectsRepo.createSubject(t.db, A, "   ")).toEqual({ ok: false, error: "Hãy nhập tên môn." });
    expect(await subjectsRepo.createSubject(t.db, A, "x".repeat(31))).toEqual({ ok: false, error: "Tên môn tối đa 30 ký tự." });
    expect((await subjectsRepo.createSubject(t.db, A, "cá nhân")).ok).toBe(false);
    expect(await subjectsRepo.createSubject(t.db, A, "VẬT   LÝ")).toEqual({ ok: false, error: "Đã có môn trùng tên." });
  });
  it("lets only one of two requests at once win a name (the unique index backs the check up)", async () => {
    const results = await Promise.all([subjectsRepo.createSubject(t.db, A, "Race"), subjectsRepo.createSubject(t.db, A, "race")]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "Đã có môn trùng tên." }]);
  });
  it("renames (keeping its own name in another case is fine, taking another subject's is not)", async () => {
    const s = await created("Hóa");
    expect(await subjectsRepo.renameSubject(t.db, A, s.id, "hóa")).toMatchObject({ ok: true, subject: { name: "hóa" } });
    expect(await subjectsRepo.renameSubject(t.db, A, s.id, "Vật lý")).toEqual({ ok: false, error: "Đã có môn trùng tên." });
    expect(await subjectsRepo.renameSubject(t.db, A, "not-a-uuid", "x")).toEqual({ ok: false, error: "Không tìm thấy môn này." });
  });
  it("accepts only palette colors", async () => {
    const s = await created("Sinh");
    expect(await subjectsRepo.setSubjectColor(t.db, A, s.id, "#000000")).toMatchObject({ ok: false });
    expect(await subjectsRepo.setSubjectColor(t.db, A, s.id, SUBJECT_PALETTE[4])).toMatchObject({ ok: true, subject: { color: SUBJECT_PALETTE[4] } });
  });
});

describe("renaming reaches every task at once (they point by id, not by name)", () => {
  it("shows the new name through the subject the task points to", async () => {
    const s = await created("Địa lý");
    const own = await plansRepo.createTask(t.db, A, task(s.id));
    await subjectsRepo.renameSubject(t.db, A, s.id, "Địa lý 2");
    const reread = await plansRepo.getTask(t.db, A, own.id);
    expect(reread?.subjectId).toBe(s.id);
    expect((await subjectsRepo.listSubjects(t.db, A)).find((x) => x.id === s.id)?.name).toBe("Địa lý 2");
  });
});

describe("archiving and deleting", () => {
  it("archives and unarchives without touching the data, and keeps the first archive time", async () => {
    const s = await created("Lịch sử");
    const own = await plansRepo.createTask(t.db, A, task(s.id));
    const first = await subjectsRepo.archiveSubject(t.db, A, s.id);
    expect(first.ok && first.subject.archivedAt).toBeTruthy();
    const again = await subjectsRepo.archiveSubject(t.db, A, s.id);
    expect(again.ok && again.subject.archivedAt).toBe(first.ok && first.subject.archivedAt);
    expect((await plansRepo.getTask(t.db, A, own.id))?.subjectId).toBe(s.id);
    const back = await subjectsRepo.unarchiveSubject(t.db, A, s.id);
    expect(back.ok && back.subject.archivedAt).toBeNull();
  });
  it("refuses to delete a subject that still has data (the API itself, not only the button)", async () => {
    const s = await created("Giữ lại");
    await plansRepo.createTask(t.db, A, task(s.id));
    expect(await subjectsRepo.deleteSubject(t.db, A, s.id)).toEqual({ ok: false, error: "Môn đang có dữ liệu. Hãy lưu trữ thay vì xóa." });
    expect((await subjectsRepo.listSubjects(t.db, A)).some((x) => x.id === s.id)).toBe(true);
  });
  it("deletes an unused subject, once", async () => {
    const s = await created("Dùng xong");
    expect(await subjectsRepo.deleteSubject(t.db, A, s.id)).toEqual({ ok: true });
    expect(await subjectsRepo.deleteSubject(t.db, A, s.id)).toEqual({ ok: false, error: "Không tìm thấy môn này." });
  });
  it("lists how many tasks use each subject in one go", async () => {
    const s = await created("Đếm");
    await plansRepo.createTask(t.db, A, task(s.id));
    await plansRepo.createTask(t.db, A, task(s.id));
    const row = (await subjectsRepo.listSubjects(t.db, A)).find((x) => x.id === s.id);
    expect(row?.usage).toEqual({ tasks: 2, decks: 0, documents: 0 });
  });
});

/* ---------- the migration from plain-text courses ---------- */

const MIGRATIONS = path.join(process.cwd(), "drizzle");

/** A migrations folder holding only the first `count` migrations of the project. */
function folderWith(count: number): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nexus-migrations-"));
  fs.mkdirSync(path.join(dir, "meta"));
  const journal = JSON.parse(fs.readFileSync(path.join(MIGRATIONS, "meta", "_journal.json"), "utf8"));
  journal.entries = journal.entries.slice(0, count);
  fs.writeFileSync(path.join(dir, "meta", "_journal.json"), JSON.stringify(journal));
  for (const e of journal.entries) fs.copyFileSync(path.join(MIGRATIONS, `${e.tag}.sql`), path.join(dir, `${e.tag}.sql`));
  return dir;
}
function grow(dir: string, count: number) {
  const journal = JSON.parse(fs.readFileSync(path.join(MIGRATIONS, "meta", "_journal.json"), "utf8"));
  journal.entries = journal.entries.slice(0, count);
  fs.writeFileSync(path.join(dir, "meta", "_journal.json"), JSON.stringify(journal));
  for (const e of journal.entries) fs.copyFileSync(path.join(MIGRATIONS, `${e.tag}.sql`), path.join(dir, `${e.tag}.sql`));
}

describe("migration 0004-0006: plain-text courses become subjects", () => {
  it("copies the names each person used, points their tasks at them, drops the old column, and can be run again", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    const dir = folderWith(4); // up to the Gmail tables: the database as it was before subjects
    await migrate(db, { migrationsFolder: dir });

    const uid = async (email: string) => ((await db.execute(sql`select nexus_upsert_user(${email}, ${email}, '') as id`)).rows[0] as { id: string }).id;
    const [u1, u2, u3] = [await uid("one@example.com"), await uid("two@example.com"), await uid("three@example.com")];
    const insertTask = (user: string, course: string) => db.execute(sql`insert into plan_tasks (user_id, title, course) values (${user}, 't', ${course})`);
    // person 1: a default course twice, the same name in lower case with extra spaces, a made-up one, and "no subject"
    await insertTask(u1, "SWD392");
    await insertTask(u1, "swd392");
    await insertTask(u1, "  Triết   học ");
    await insertTask(u1, "");
    await db.execute(sql`insert into plan_courses (user_id, name) values (${u1}, 'ABC123'), (${u1}, 'Cá nhân')`);
    // person 2: the same name as person 1 (it must become their own subject), and a name longer than 30 characters
    await insertTask(u2, "SWD392");
    await insertTask(u2, "x".repeat(40));
    // person 3: no courses at all

    grow(dir, 7);
    await migrate(db, { migrationsFolder: dir });

    const subjectsOf = async (user: string) =>
      (await db.execute(sql`select name, color from subjects where user_id = ${user} order by created_at, name`)).rows as { name: string; color: string }[];
    const one = await subjectsOf(u1);
    expect(one.map((s) => s.name).sort()).toEqual(["ABC123", "SWD392", "Triết học"]);
    expect(one.find((s) => s.name === "SWD392")?.color).toBe("#7a56c4"); // the old color of that default course
    expect(new Set(one.map((s) => s.color)).size).toBe(3);
    expect(one.every((s) => (SUBJECT_PALETTE as readonly string[]).includes(s.color))).toBe(true);
    const two = await subjectsOf(u2);
    expect(two.map((s) => s.name).sort()).toEqual(["SWD392", "x".repeat(30)]);
    expect(await subjectsOf(u3)).toEqual([]); // nothing invented

    const linked = (await db.execute(sql`select t.user_id, s.name from plan_tasks t left join subjects s on s.id = t.subject_id order by t.created_at`)).rows as { user_id: string; name: string | null }[];
    expect(linked.filter((r) => r.user_id === u1).map((r) => r.name)).toEqual(["SWD392", "SWD392", "Triết học", null]);
    expect(linked.filter((r) => r.user_id === u2).map((r) => r.name)).toEqual(["SWD392", "x".repeat(30)]);

    const columns = (await db.execute(sql`select column_name from information_schema.columns where table_name = 'plan_tasks'`)).rows as { column_name: string }[];
    expect(columns.map((c) => c.column_name)).not.toContain("course");
    expect(((await db.execute(sql`select to_regclass('public.plan_courses') as r`)).rows[0] as { r: string | null }).r).toBeNull();

    // running everything again changes nothing: the migrator skips what is applied...
    await migrate(db, { migrationsFolder: dir });
    // ...and the statements themselves can be run again by hand (rollback then re-apply, or a half-finished run)
    for (const file of ["0004_subjects", "0005_drop_legacy_course", "0006_subjects_rls"]) {
      for (const statement of fs.readFileSync(path.join(MIGRATIONS, `${file}.sql`), "utf8").split("--> statement-breakpoint")) {
        if (statement.replace(/--.*$/gm, "").trim()) await db.execute(sql.raw(statement));
      }
    }
    expect((await subjectsOf(u1)).length).toBe(3);
    await client.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }, 60_000);

  it("is undone by the rollback script, which brings the names back", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: MIGRATIONS });
    const [{ id: user }] = (await db.execute(sql`select nexus_upsert_user('rb@example.com', 'rb', '') as id`)).rows as { id: string }[];
    const [{ id: subject }] = (await db.execute(sql`insert into subjects (user_id, name, color) values (${user}, 'Môn cũ', '#3a73b8') returning id`)).rows as { id: string }[];
    await db.execute(sql`insert into plan_tasks (user_id, title, subject_id) values (${user}, 't', ${subject})`);

    const down = fs.readFileSync(path.join(MIGRATIONS, "rollback", "0004_subjects.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down); // twice is fine
    const back = (await db.execute(sql`select course from plan_tasks`)).rows as { course: string }[];
    expect(back).toEqual([{ course: "Môn cũ" }]);
    expect(((await db.execute(sql`select count(*)::int as n from plan_courses`)).rows[0] as { n: number }).n).toBe(1);
    expect(((await db.execute(sql`select to_regclass('public.subjects') as r`)).rows[0] as { r: string | null }).r).toBeNull();
    await client.close();
  }, 60_000);
});
