import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as archive from "@/db/repos/archive";
import * as habitsRepo from "@/db/repos/habits";
import * as notesRepo from "@/db/repos/notes";
import * as plansRepo from "@/db/repos/plans";
import * as subjectsRepo from "@/db/repos/subjects";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";

let t: TestDb;
let A: string;
let B: string;

beforeAll(async () => {
  t = await createTestDb();
  A = await upsertUser(t.db, { email: "arch-a@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "arch-b@example.com", name: "B" });
}, 60_000);
afterAll(() => t.close());

const taskInput = (title: string, over: Partial<plansRepo.TaskInput> = {}): plansRepo.TaskInput => ({ title, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });
const newTask = async (who: string, title: string, over: Partial<plansRepo.TaskInput> = {}) => (await plansRepo.createTask(t.db, who, taskInput(title, over))).id;
const newNote = async (who: string, title: string) => (await notesRepo.createNote(t.db, who, { title })).id;
const newHabit = async (who: string, name: string, days = [0, 1, 2, 3, 4, 5, 6]) => (await habitsRepo.createHabit(t.db, who, { name, color: "#1f6f78", days, target: 0, unit: "" })).id;
const ok = { ok: true };
const nope = { ok: false, error: "Không tìm thấy mục này." };

/** Runs SQL as the owner (to set times that the app role cannot), then goes back to the app role. */
async function asOwner<T>(fn: () => Promise<T>): Promise<T> {
  await t.asOwner();
  try {
    return await fn();
  } finally {
    await t.asApp();
  }
}
const setTime = (table: string, id: string, col: "archived_at" | "deleted_at", expr: string) =>
  asOwner(() => t.raw.execute(sql.raw(`update ${table} set ${col} = ${expr} where id = '${id}'`)));

describe("archive, restore, delete, undo", () => {
  it("moves a task, note and habit through the states, and refuses what does not fit", async () => {
    for (const [type, make] of [
      ["task", () => newTask(A, "Việc")],
      ["note", () => newNote(A, "Ghi chú")],
      ["habit", () => newHabit(A, "Thói quen")],
    ] as const) {
      const id = await make();
      expect(await archive.deleteItem(t.db, A, type, id)).toEqual(nope); // only an archived item can be deleted
      expect(await archive.restoreItem(t.db, A, type, id)).toEqual(nope); // nothing to restore yet
      expect(await archive.archiveItem(t.db, A, type, id)).toEqual(ok);
      expect(await archive.archiveItem(t.db, A, type, id)).toEqual(nope); // already away
      expect(await archive.restoreItem(t.db, A, type, id)).toEqual(ok);
      expect(await archive.archiveItem(t.db, A, type, id)).toEqual(ok);
      expect(await archive.deleteItem(t.db, A, type, id)).toEqual(ok);
      expect(await archive.deleteItem(t.db, A, type, id)).toEqual(nope);
      expect(await archive.restoreItem(t.db, A, type, id)).toEqual(nope); // a deleted item is not restorable, only undoable
      expect(await archive.undoDelete(t.db, A, type, id)).toEqual(ok);
      expect(await archive.undoDelete(t.db, A, type, id)).toEqual(nope);
      expect(await archive.restoreItem(t.db, A, type, id)).toEqual(ok); // back in the archive after the undo, then out of it
    }
  });
  it("answers not found for an unknown kind, a non-uuid id or an id that is not there", async () => {
    expect(await archive.archiveItem(t.db, A, "deck", "00000000-0000-4000-8000-000000000000")).toEqual(nope);
    expect(await archive.archiveItem(t.db, A, "task", "p1")).toEqual(nope);
    expect(await archive.archiveItem(t.db, A, "task", "00000000-0000-4000-8000-000000000000")).toEqual(nope);
    expect(await archive.archiveItem(t.db, A, "plan_tasks; drop table users", "00000000-0000-4000-8000-000000000000")).toEqual(nope);
  });
  it("refuses an undo that comes more than 10 seconds late", async () => {
    const id = await newTask(A, "Muộn");
    await archive.archiveItem(t.db, A, "task", id);
    await archive.deleteItem(t.db, A, "task", id);
    await setTime("plan_tasks", id, "deleted_at", "now() - interval '11 seconds'");
    expect(await archive.undoDelete(t.db, A, "task", id)).toEqual(nope);
    await setTime("plan_tasks", id, "deleted_at", "now() - interval '9 seconds'");
    expect(await archive.undoDelete(t.db, A, "task", id)).toEqual(ok);
  });
});

describe("what is archived or deleted leaves every normal read", () => {
  it("hides a task, a note and a habit from lists, gets and updates until they are restored", async () => {
    const task = await newTask(A, "Ẩn việc");
    const note = await newNote(A, "Ẩn ghi chú");
    const habit = await newHabit(A, "Ẩn thói quen");
    await habitsRepo.setHabitLog(t.db, A, habit, "2026-11-25", 1);
    for (const [type, id] of [["task", task], ["note", note], ["habit", habit]] as const) await archive.archiveItem(t.db, A, type, id);

    expect((await plansRepo.listTasks(t.db, A)).some((x) => x.id === task)).toBe(false);
    expect(await plansRepo.getTask(t.db, A, task)).toBeNull();
    expect(await plansRepo.updateTask(t.db, A, task, { title: "x" })).toBeNull();
    expect((await notesRepo.listNotes(t.db, A)).some((x) => x.id === note)).toBe(false);
    expect(await notesRepo.getNote(t.db, A, note)).toBeNull();
    expect(await notesRepo.updateNote(t.db, A, note, { title: "x" })).toBeNull();
    expect((await habitsRepo.listHabits(t.db, A)).some((x) => x.id === habit)).toBe(false);
    expect(await habitsRepo.getHabit(t.db, A, habit)).toBeNull();
    expect(await habitsRepo.setHabitLog(t.db, A, habit, "2026-11-26", 1)).toBe(false);

    // a habit's history still counts for progress while it is archived
    const withArchived = await habitsRepo.listHabits(t.db, A, { includeArchived: true });
    expect(withArchived.find((x) => x.id === habit)?.log).toEqual({ "2026-11-25": 1 });

    for (const [type, id] of [["task", task], ["note", note], ["habit", habit]] as const) await archive.restoreItem(t.db, A, type, id);
    expect((await plansRepo.getTask(t.db, A, task))?.title).toBe("Ẩn việc");
    expect((await habitsRepo.getHabit(t.db, A, habit))?.log).toEqual({ "2026-11-25": 1 });
  });
  it("never returns a deleted habit, even when archived ones are asked for", async () => {
    const habit = await newHabit(A, "Đã xóa");
    await archive.archiveItem(t.db, A, "habit", habit);
    await archive.deleteItem(t.db, A, "habit", habit);
    expect((await habitsRepo.listHabits(t.db, A, { includeArchived: true })).some((x) => x.id === habit)).toBe(false);
  });
  it("keeps the task's subject when it is archived and restored", async () => {
    const s = await subjectsRepo.createSubject(t.db, A, "Môn lưu trữ");
    if (!s.ok) throw new Error(s.error);
    const id = await newTask(A, "Có môn", { subjectId: s.subject.id });
    await archive.archiveItem(t.db, A, "task", id);
    await archive.restoreItem(t.db, A, "task", id);
    expect((await plansRepo.getTask(t.db, A, id))?.subjectId).toBe(s.subject.id);
  });
});

describe("the archive list", () => {
  let C: string;
  const ids: Record<string, string> = {};
  beforeAll(async () => {
    C = await upsertUser(t.db, { email: "arch-c@example.com", name: "C" });
    const cat = await notesRepo.createCategory(t.db, C, { name: "Bài giảng" });
    const subj = await subjectsRepo.createSubject(t.db, C, "SWD392");
    if (!subj.ok) throw new Error(subj.error);
    ids.task = await newTask(C, "Nộp báo cáo", { subjectId: subj.subject.id });
    ids.done = await newTask(C, "Làm slide", { status: "done" });
    ids.note = (await notesRepo.createNote(t.db, C, { title: "Ôn thi", categoryId: cat.id })).id;
    ids.habit = await newHabit(C, "Chạy bộ", [0, 2, 4]);
    ids.every = await newHabit(C, "Uống nước");
    ids.pct = await newTask(C, "Giảm 50% chi phí");
    ids.under = await newTask(C, "file_final");
    ids.live = await newTask(C, "Vẫn dùng");
    const set: [string, string, string][] = [
      ["task", ids.task, "2026-11-20T10:00:00Z"],
      ["task", ids.done, "2026-11-25T10:00:00Z"],
      ["note", ids.note, "2026-11-23T10:00:00Z"],
      ["habit", ids.habit, "2026-11-24T10:00:00Z"],
      ["habit", ids.every, "2026-11-22T10:00:00Z"],
      ["task", ids.pct, "2026-11-21T10:00:00Z"],
      ["task", ids.under, "2026-11-19T10:00:00Z"],
    ];
    for (const [type, id, at] of set) {
      await archive.archiveItem(t.db, C, type, id);
      await setTime(type === "task" ? "plan_tasks" : type === "note" ? "notes" : "habits", id, "archived_at", `'${at}'`);
    }
  });

  it("lists the archived items, newest first, with the line under each title worked out now", async () => {
    const page = await archive.listArchive(t.db, C);
    expect(page.items.map((i) => i.title)).toEqual(["Làm slide", "Chạy bộ", "Ôn thi", "Uống nước", "Giảm 50% chi phí", "Nộp báo cáo", "file_final"]);
    const sub = (title: string) => page.items.find((i) => i.title === title)?.sub;
    expect(sub("Làm slide")).toBe("Việc · Đã hoàn thành");
    expect(sub("Nộp báo cáo")).toBe("SWD392");
    expect(sub("Ôn thi")).toBe("Ghi chú · Bài giảng");
    expect(sub("Chạy bộ")).toBe("Thói quen · 3 ngày/tuần");
    expect(sub("Uống nước")).toBe("Thói quen · Mỗi ngày");
    expect(page.counts).toEqual({ all: 7, task: 4, note: 1, habit: 2, deck: 0 });
    expect(page.nextCursor).toBeNull();
    expect(page.items[0].archivedAt).toBe("2026-11-25T10:00:00.000Z");
  });
  it("shows a renamed subject straight away", async () => {
    const [s] = await subjectsRepo.listSubjects(t.db, C);
    await subjectsRepo.renameSubject(t.db, C, s.id, "Kỹ thuật phần mềm");
    expect((await archive.listArchive(t.db, C, { q: "báo cáo" })).items[0].sub).toBe("Kỹ thuật phần mềm");
  });
  it("filters by kind and keeps the counts of every kind", async () => {
    const page = await archive.listArchive(t.db, C, { type: "habit" });
    expect(page.items.map((i) => i.title)).toEqual(["Chạy bộ", "Uống nước"]);
    expect(page.counts.all).toBe(7);
  });
  it("searches titles (ILIKE), treating % and _ as plain characters", async () => {
    expect((await archive.listArchive(t.db, C, { q: "THI" })).items.map((i) => i.title)).toEqual(["Ôn thi"]);
    expect((await archive.listArchive(t.db, C, { q: "%" })).items.map((i) => i.title)).toEqual(["Giảm 50% chi phí"]);
    expect((await archive.listArchive(t.db, C, { q: "_" })).items.map((i) => i.title)).toEqual(["file_final"]);
    expect((await archive.listArchive(t.db, C, { q: "\\" })).items).toEqual([]);
    expect((await archive.listArchive(t.db, C, { q: "'; drop table notes; --" })).items).toEqual([]);
    expect((await archive.listArchive(t.db, C, { q: "zzz" })).counts.all).toBe(7);
  });
  it("pages through everything with the cursor, with no repeats and no gaps", async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const page: archive.ArchivePage = await archive.listArchive(t.db, C, { limit: 3, cursor });
      seen.push(...page.items.map((i) => i.id));
      cursor = page.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);
    expect(pages).toBe(3);
    expect(seen).toHaveLength(7);
    expect(new Set(seen).size).toBe(7);
    const all = (await archive.listArchive(t.db, C)).items.map((i) => i.id);
    expect(seen).toEqual(all);
  });
  it("ignores a cursor that is not one of ours", async () => {
    const page = await archive.listArchive(t.db, C, { cursor: "x|y|z" });
    expect(page.items).toHaveLength(7);
  });
  it("leaves out deleted items and items in use", async () => {
    await archive.deleteItem(t.db, C, "task", ids.under);
    const page = await archive.listArchive(t.db, C);
    expect(page.items.some((i) => i.id === ids.under || i.id === ids.live)).toBe(false);
    expect(page.counts.all).toBe(6);
    await archive.undoDelete(t.db, C, "task", ids.under);
  });
});

describe("another person cannot reach any of it", () => {
  it("B cannot archive, restore, delete, undo or list A's items", async () => {
    const task = await newTask(A, "Của A");
    const note = await newNote(A, "Của A");
    const habit = await newHabit(A, "Của A");
    for (const [type, id] of [["task", task], ["note", note], ["habit", habit]] as const) {
      expect(await archive.archiveItem(t.db, B, type, id)).toEqual(nope);
      await archive.archiveItem(t.db, A, type, id);
      expect(await archive.restoreItem(t.db, B, type, id)).toEqual(nope);
      expect(await archive.deleteItem(t.db, B, type, id)).toEqual(nope);
      await archive.deleteItem(t.db, A, type, id);
      expect(await archive.undoDelete(t.db, B, type, id)).toEqual(nope);
    }
    expect((await archive.listArchive(t.db, B)).items).toEqual([]);
    expect((await archive.listArchive(t.db, B)).counts).toEqual({ all: 0, task: 0, note: 0, habit: 0, deck: 0 });
    // and A's items are exactly where A left them (deleted, still within the undo window)
    expect(await archive.undoDelete(t.db, A, "task", task)).toEqual(ok);
  });
});

describe("wiping what was deleted long ago", () => {
  it("removes only rows deleted more than 24 hours ago, with what depends on them, for every person", async () => {
    const mk = async (who: string) => ({
      oldTask: await newTask(who, "cũ", { subs: [{ t: "bước", done: false }] }),
      freshTask: await newTask(who, "mới"),
      archivedOnly: await newTask(who, "chỉ lưu trữ"),
      untouched: await newTask(who, "đang dùng"),
      oldNote: await newNote(who, "ghi chú cũ"),
      oldHabit: await newHabit(who, "thói quen cũ"),
    });
    const a = await mk(A);
    const b = await mk(B);
    for (const [who, x] of [[A, a], [B, b]] as const) {
      await habitsRepo.setHabitLog(t.db, who, x.oldHabit, "2026-11-20", 1);
      for (const [type, id] of [["task", x.oldTask], ["task", x.freshTask], ["task", x.archivedOnly], ["note", x.oldNote], ["habit", x.oldHabit]] as const) await archive.archiveItem(t.db, who, type, id);
      for (const [type, id] of [["task", x.oldTask], ["task", x.freshTask], ["note", x.oldNote], ["habit", x.oldHabit]] as const) await archive.deleteItem(t.db, who, type, id);
    }
    for (const x of [a, b]) {
      await setTime("plan_tasks", x.oldTask, "deleted_at", "now() - interval '25 hours'");
      await setTime("notes", x.oldNote, "deleted_at", "now() - interval '30 hours'");
      await setTime("habits", x.oldHabit, "deleted_at", "now() - interval '48 hours'");
      await setTime("plan_tasks", x.freshTask, "deleted_at", "now() - interval '23 hours'");
    }

    const removed = await archive.purgeDeleted(t.db);
    expect(removed).toBe(6); // an old task, note and habit for each of the two people

    const exists = async (table: string, id: string) =>
      ((await asOwner(() => t.raw.execute(sql.raw(`select count(*)::int as n from ${table} where id = '${id}'`)))).rows[0] as { n: number }).n === 1;
    for (const x of [a, b]) {
      expect(await exists("plan_tasks", x.oldTask)).toBe(false);
      expect(await exists("notes", x.oldNote)).toBe(false);
      expect(await exists("habits", x.oldHabit)).toBe(false);
      expect(await exists("plan_tasks", x.freshTask)).toBe(true); // 23 hours: still waiting
      expect(await exists("plan_tasks", x.archivedOnly)).toBe(true); // archived long ago but not deleted
      expect(await exists("plan_tasks", x.untouched)).toBe(true);
    }
    // children went with their parents, nobody's other rows were touched
    const rest = (await asOwner(() => t.raw.execute(sql`select (select count(*) from plan_subtasks where text = 'bước')::int as subs, (select count(*) from habit_logs where day = '2026-11-20')::int as logs`))).rows[0] as { subs: number; logs: number };
    expect(rest).toEqual({ subs: 0, logs: 0 });
    expect(await archive.purgeDeleted(t.db)).toBe(0); // nothing left to wipe
  });
  it("needs at least an hour (the function refuses less, so it cannot be used to clear the undo window)", async () => {
    await expect(t.db.execute(sql`select nexus_purge_deleted(interval '1 minute')`)).rejects.toThrow();
  });
  it("is not callable by anybody but the app role", async () => {
    const res = await asOwner(() => t.raw.execute(sql`select has_function_privilege('public', 'nexus_purge_deleted(interval)', 'execute') as p`));
    expect((res.rows[0] as { p: boolean }).p).toBe(false);
  });
});

/* ---------- the migrations can be run again, and rolled back ---------- */

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import fs from "node:fs";
import path from "node:path";

const MIGRATIONS = path.join(process.cwd(), "drizzle");
const statements = (file: string) => fs.readFileSync(path.join(MIGRATIONS, file), "utf8").split("--> statement-breakpoint").filter((x) => x.replace(/--.*$/gm, "").trim());

describe("migrations 0007-0008", () => {
  it("can be run again by hand without error", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: MIGRATIONS });
    for (const file of ["0007_archive.sql", "0008_purge_deleted.sql"]) for (const statement of statements(file)) await db.execute(sql.raw(statement));
    await client.close();
  }, 60_000);

  it("are undone by the rollback script, which keeps archived items and drops deleted ones, and can be run twice", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: MIGRATIONS });
    const [{ id: user }] = (await db.execute(sql`select nexus_upsert_user('rb2@example.com', 'rb', '') as id`)).rows as { id: string }[];
    await db.execute(sql`insert into plan_tasks (user_id, title, archived_at) values (${user}, 'archived', now()), (${user}, 'gone', now()), (${user}, 'plain', null)`);
    await db.execute(sql`update plan_tasks set deleted_at = now() where title = 'gone'`);

    const down = fs.readFileSync(path.join(MIGRATIONS, "rollback", "0007_archive.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    const left = (await db.execute(sql`select title from plan_tasks order by title`)).rows as { title: string }[];
    expect(left.map((r) => r.title)).toEqual(["archived", "plain"]);
    const cols = (await db.execute(sql`select column_name from information_schema.columns where table_name in ('plan_tasks', 'notes', 'habits') and column_name in ('archived_at', 'deleted_at')`)).rows as { column_name: string }[];
    expect(cols.map((c) => c.column_name)).toEqual(["archived_at"]); // only habits.archived_at is left
    expect(((await db.execute(sql`select to_regproc('nexus_purge_deleted') as f`)).rows[0] as { f: string | null }).f).toBeNull();
    await client.close();
  }, 60_000);
});
