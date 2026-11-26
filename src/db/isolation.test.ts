import { getTableName, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NotFoundError } from "@/db/errors";
import { onboardUser } from "@/db/onboarding";
import * as habitsRepo from "@/db/repos/habits";
import * as notesRepo from "@/db/repos/notes";
import * as plansRepo from "@/db/repos/plans";
import * as settingsRepo from "@/db/repos/settings";
import * as streakRepo from "@/db/repos/streak";
import * as subjectsRepo from "@/db/repos/subjects";
import { getUser, upsertUser } from "@/db/repos/users";
import { USER_TABLES, habits as habitsTable, planTasks, planSubtasks } from "@/db/schema";
import { createTestDb, type TestDb } from "@/db/test-db";
import { withUser } from "@/db/with-user";
import { INITIAL_STREAK } from "@/lib/streak";

let t: TestDb;
let A: string;
let B: string;
/** A's rows, created through the repositories. */
let a: { category: string; note: string; task: string; habit: string; subject: string };

beforeAll(async () => {
  t = await createTestDb();
  A = await upsertUser(t.db, { email: "A@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "b@example.com", name: "B" });

  const category = await notesRepo.createCategory(t.db, A, { name: "A-cat", color: "#111111" });
  const note = await notesRepo.createNote(t.db, A, { categoryId: category.id, title: "A secret note", blocks: [{ k: "p", text: "secret" }] });
  const task = await plansRepo.createTask(t.db, A, {
    title: "A secret task",
    subjectId: null,
    status: "todo",
    prio: "mid",
    date: "2026-11-25",
    time: "09:00",
    note: "secret",
    star: true,
    subs: [{ t: "A sub", done: false }],
    links: [note.id],
  });
  const habit = await habitsRepo.createHabit(t.db, A, { name: "A habit", color: "#1f6f78", days: [0, 2, 4], target: 0, unit: "" });
  await habitsRepo.setHabitLog(t.db, A, habit.id, "2026-11-24", 1);
  const subject = await subjectsRepo.createSubject(t.db, A, "A-subject");
  if (!subject.ok) throw new Error(subject.error);
  await streakRepo.saveStreak(t.db, A, { ...INITIAL_STREAK, count: 5, best: 9, lastCountedDay: "2026-11-24", day: "2026-11-25", todayTaskIds: ["x"] });
  await settingsRepo.saveSettings(t.db, A, { settings: { themeMode: "dark" }, quote: "A quote" });
  a = { category: category.id, note: note.id, task: task.id, habit: habit.id, subject: subject.subject.id };
}, 60_000);
afterAll(() => t.close());

const UNKNOWN = "00000000-0000-4000-8000-000000000000";

describe("people", () => {
  it("one id per email, whatever the case", async () => {
    expect(A).not.toBe(B);
    expect(await upsertUser(t.db, { email: "a@EXAMPLE.com", name: "A renamed" })).toBe(A);
  });
  it("a person reads only their own row", async () => {
    expect((await getUser(t.db, A))?.email).toBe("a@example.com");
    expect((await getUser(t.db, B))?.email).toBe("b@example.com");
    const visible = await withUser(t.db, B, async (tx) => (await tx.execute(sql`select email from users`)).rows);
    expect(visible).toEqual([{ email: "b@example.com" }]);
  });
  it("the app role cannot insert users or change an email", async () => {
    await expect(withUser(t.db, B, (tx) => tx.execute(sql`insert into users (email) values ('c@example.com')`))).rejects.toThrow();
    await expect(withUser(t.db, B, (tx) => tx.execute(sql`update users set email = 'x@example.com'`))).rejects.toThrow();
  });
  it("withUser refuses anything that is not a uuid", async () => {
    await expect(withUser(t.db, "1; drop table users", async () => 1)).rejects.toThrow();
    await expect(withUser(t.db, "", async () => 1)).rejects.toThrow();
  });
});

describe("B cannot reach A's data through any repository function", () => {
  it("plans: read, update, delete, link", async () => {
    expect(await plansRepo.getTask(t.db, B, a.task)).toBeNull();
    expect(await plansRepo.updateTask(t.db, B, a.task, { title: "hacked" })).toBeNull();
    expect(await plansRepo.updateTask(t.db, B, a.task, { subs: [] })).toBeNull();
    expect(await plansRepo.deleteTask(t.db, B, a.task)).toBe(false);
    expect(await plansRepo.listTasks(t.db, B)).toEqual([]);
    const mine: plansRepo.TaskInput = { title: "B task", subjectId: null, status: "todo", prio: "low", date: "", time: "", note: "", star: false, subs: [], links: [] };
    await expect(plansRepo.createTask(t.db, B, { ...mine, links: [a.note] })).rejects.toBeInstanceOf(NotFoundError);
    const own = await plansRepo.createTask(t.db, B, { ...mine });
    await expect(plansRepo.updateTask(t.db, B, own.id, { links: [a.note] })).rejects.toBeInstanceOf(NotFoundError);
    // a task cannot be given A's subject either
    await expect(plansRepo.createTask(t.db, B, { ...mine, subjectId: a.subject })).rejects.toBeInstanceOf(NotFoundError);
    await expect(plansRepo.updateTask(t.db, B, own.id, { subjectId: a.subject })).rejects.toBeInstanceOf(NotFoundError);
    await expect(plansRepo.updateTask(t.db, B, own.id, { subjectId: "not-a-uuid" })).rejects.toBeInstanceOf(NotFoundError);
  });
  it("subjects: read, rename, recolor, archive, delete", async () => {
    const gone = { ok: false, error: "Không tìm thấy môn này." };
    expect(await subjectsRepo.listSubjects(t.db, B)).toEqual([]);
    expect(await subjectsRepo.renameSubject(t.db, B, a.subject, "hacked")).toEqual(gone);
    expect(await subjectsRepo.setSubjectColor(t.db, B, a.subject, "#c2453c")).toEqual(gone);
    expect(await subjectsRepo.archiveSubject(t.db, B, a.subject)).toEqual(gone);
    expect(await subjectsRepo.unarchiveSubject(t.db, B, a.subject)).toEqual(gone);
    expect(await subjectsRepo.deleteSubject(t.db, B, a.subject)).toEqual(gone);
    // B may use the same name for their own subject: names are unique per person
    expect((await subjectsRepo.createSubject(t.db, B, "A-subject")).ok).toBe(true);
  });
  it("notes and categories: read, update, delete, file under A's category", async () => {
    expect(await notesRepo.getNote(t.db, B, a.note)).toBeNull();
    expect(await notesRepo.updateNote(t.db, B, a.note, { title: "hacked" })).toBeNull();
    expect(await notesRepo.deleteNote(t.db, B, a.note)).toBe(false);
    expect(await notesRepo.deleteCategory(t.db, B, a.category)).toBe(false);
    expect(await notesRepo.listNotes(t.db, B)).toEqual([]);
    expect(await notesRepo.listCategories(t.db, B)).toEqual([]);
    await expect(notesRepo.createNote(t.db, B, { title: "x", categoryId: a.category })).rejects.toBeInstanceOf(NotFoundError);
    const own = await notesRepo.createNote(t.db, B, { title: "B note" });
    await expect(notesRepo.updateNote(t.db, B, own.id, { categoryId: a.category })).rejects.toBeInstanceOf(NotFoundError);
  });
  it("habits: read, update, delete, record a day", async () => {
    expect(await habitsRepo.getHabit(t.db, B, a.habit)).toBeNull();
    expect(await habitsRepo.updateHabit(t.db, B, a.habit, { name: "hacked" })).toBeNull();
    expect(await habitsRepo.deleteHabit(t.db, B, a.habit)).toBe(false);
    expect(await habitsRepo.setHabitLog(t.db, B, a.habit, "2026-11-25", 1)).toBe(false);
    expect(await habitsRepo.setHabitLog(t.db, B, a.habit, "2026-11-24", 0)).toBe(false);
    expect(await habitsRepo.listHabits(t.db, B)).toEqual([]);
  });
  it("streak and settings are per person", async () => {
    expect(await streakRepo.getStreak(t.db, B)).toEqual(INITIAL_STREAK);
    expect(await settingsRepo.getSettings(t.db, B)).toEqual({ settings: {}, quote: "" });
    await streakRepo.saveStreak(t.db, B, { ...INITIAL_STREAK, count: 1 });
    await settingsRepo.saveSettings(t.db, B, { quote: "B quote" });
    expect((await streakRepo.getStreak(t.db, A)).count).toBe(5);
    expect(await settingsRepo.getSettings(t.db, A)).toEqual({ settings: { themeMode: "dark" }, quote: "A quote" });
  });
  it("ids that are not uuids are just \"not found\" (no 500)", async () => {
    expect(await plansRepo.getTask(t.db, A, "p1")).toBeNull();
    expect(await plansRepo.deleteTask(t.db, A, "../../etc")).toBe(false);
    expect(await notesRepo.getNote(t.db, A, "n1")).toBeNull();
    expect(await habitsRepo.updateHabit(t.db, A, "h1", { name: "x" })).toBeNull();
    expect(await habitsRepo.setHabitLog(t.db, A, a.habit, "yesterday", 1)).toBe(false);
    expect(await plansRepo.getTask(t.db, A, UNKNOWN)).toBeNull();
  });
  it("and A's data is exactly as A left it", async () => {
    const task = await plansRepo.getTask(t.db, A, a.task);
    expect(task).toMatchObject({ title: "A secret task", star: true, date: "2026-11-25", subs: [{ t: "A sub", done: false }], links: [a.note] });
    expect((await notesRepo.getNote(t.db, A, a.note))?.title).toBe("A secret note");
    expect((await habitsRepo.getHabit(t.db, A, a.habit))?.log).toEqual({ "2026-11-24": 1 });
    expect((await subjectsRepo.listSubjects(t.db, A)).map((x) => x.name)).toEqual(["A-subject"]);
  });
});

describe("the database itself (row level security), without the repositories", () => {
  /** Runs `query` as the app role with app.user_id set to `who`; a statement that must work. */
  const asUser = <R>(who: string, query: ReturnType<typeof sql>) => withUser(t.db, who, async (tx) => (await tx.execute(query)).rows as R[]);

  it("a query that forgets its WHERE still returns only the caller's rows", async () => {
    for (const table of USER_TABLES) {
      const name = getTableName(table);
      const forB = await asUser<{ user_id: string }>(B, sql.raw(`select user_id from ${name}`));
      expect(forB.every((r) => r.user_id === B), `${name}: B sees only B rows`).toBe(true);
    }
    // A has rows in each table that A used; B must not see them
    const aTasks = await asUser<{ n: string }>(A, sql`select count(*)::text as n from plan_tasks`);
    expect(Number(aTasks[0].n)).toBe(1);
    const bTasks = await asUser<{ id: string }>(B, sql`select id from plan_tasks where id = ${a.task}`);
    expect(bTasks).toEqual([]);
  });

  it("with no user set, nothing is visible and nothing can be written", async () => {
    for (const table of USER_TABLES) {
      const res = await t.raw.execute(sql.raw(`select count(*)::int as n from ${getTableName(table)}`));
      expect((res.rows[0] as { n: number }).n, getTableName(table)).toBe(0);
    }
    await expect(t.raw.execute(sql`insert into subjects (user_id, name, color) values (${A}, 'nope', '#7a56c4')`)).rejects.toThrow();
  });

  it("B cannot update, delete or insert as A", async () => {
    expect(await asUser(B, sql`update plan_tasks set title = 'hacked' where id = ${a.task} returning id`)).toEqual([]);
    expect(await asUser(B, sql`delete from notes where id = ${a.note} returning id`)).toEqual([]);
    await expect(asUser(B, sql`insert into habits (user_id, name, color, days) values (${A}, 'x', '#fff', '{1}')`)).rejects.toThrow();
    // B's own row cannot be handed to A either (the new row must still pass the policy)
    await expect(asUser(B, sql`update subjects set user_id = ${A} where user_id = ${B}`)).rejects.toThrow();
    expect(await asUser(B, sql`delete from subjects where id = ${a.subject} returning id`)).toEqual([]);
  });

  it("a child row cannot point to another person's parent (composite keys)", async () => {
    await expect(withUser(t.db, B, (tx) => tx.insert(planSubtasks).values({ userId: B, taskId: a.task, text: "sneaky" }))).rejects.toThrow();
    await expect(withUser(t.db, B, (tx) => tx.execute(sql`insert into habit_logs (user_id, habit_id, day, value) values (${B}, ${a.habit}, '2026-11-25', 1)`))).rejects.toThrow();
    await expect(withUser(t.db, B, (tx) => tx.execute(sql`insert into plan_tasks (user_id, subject_id) values (${B}, ${a.subject})`))).rejects.toThrow();
    // and the failed attempts left nothing behind
    const check = await withUser(t.db, A, async (tx) => (await tx.select().from(planSubtasks)).length);
    expect(check).toBe(1);
    void planTasks;
    void habitsTable;
  });
});

describe("first sign-in (onboarding)", () => {
  it("creates linked sample data once, only for that person", async () => {
    const C = await upsertUser(t.db, { email: "c@example.com", name: "C" });
    const before = (await plansRepo.listTasks(t.db, B)).length;
    expect(await onboardUser(t.db, C, new Date("2026-11-25T05:00:00Z"))).toBe(true);
    expect(await onboardUser(t.db, C)).toBe(false);
    expect((await getUser(t.db, C))?.onboardedAt).toBeInstanceOf(Date);

    const tasks = await plansRepo.listTasks(t.db, C);
    const notes = await notesRepo.listNotes(t.db, C);
    const cats = await notesRepo.listCategories(t.db, C);
    const habitsList = await habitsRepo.listHabits(t.db, C);
    expect(tasks).toHaveLength(12);
    expect(notes).toHaveLength(7);
    expect(cats).toHaveLength(8);
    expect(habitsList).toHaveLength(4);
    expect(habitsList.every((h) => Object.keys(h.log).length > 0)).toBe(true);
    // the sample task that linked to a sample note now links to C's own note
    const linked = tasks.filter((x) => x.links.length > 0);
    expect(linked.length).toBeGreaterThan(0);
    for (const task of linked) expect(task.links.every((id) => notes.some((n) => n.id === id))).toBe(true);
    expect((await settingsRepo.getSettings(t.db, C)).quote).toMatch(/consistency/);

    // nobody else got anything
    expect((await plansRepo.listTasks(t.db, B)).length).toBe(before);
    expect((await plansRepo.listTasks(t.db, A)).length).toBe(1);
  });

  it("two sign-ins at the same moment still create it once", async () => {
    const D = await upsertUser(t.db, { email: "d@example.com", name: "D" });
    const results = await Promise.all([onboardUser(t.db, D), onboardUser(t.db, D)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await plansRepo.listTasks(t.db, D)).toHaveLength(12);
  });
});
