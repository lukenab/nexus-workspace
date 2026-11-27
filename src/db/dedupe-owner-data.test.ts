import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as habitsRepo from "@/db/repos/habits";
import * as learnRepo from "@/db/repos/learn";
import * as notesRepo from "@/db/repos/notes";
import * as plansRepo from "@/db/repos/plans";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";

let t: TestDb;
let A: string;
let B: string;
const script = readFileSync(path.join(process.cwd(), "scripts", "dedupe-owner-data.sql"), "utf8");
const run = async (user: string, commit: boolean) => {
  await t.asOwner();
  const body = script.replace("PASTE-USER-ID-HERE", user).replace(/rollback;\s*$/, commit ? "commit;" : "rollback;");
  const results = await t.client.exec(body);
  await t.asApp();
  const last = results.filter((r) => r.fields.length).pop();
  return Object.fromEntries((last?.rows ?? []).map((r) => [(r as { kind: string }).kind, r as { copies_removed: number; kept: number }]));
};
const TASK = { title: "Review assignment 3", subjectId: null, status: "todo" as const, prio: "mid" as const, date: "2026-11-27", time: "09:00", note: "Mô tả", star: false, subs: [{ t: "bước 1", done: false }], links: [] as string[] };

beforeAll(async () => {
  t = await createTestDb();
  A = await upsertUser(t.db, { email: "dedupe-a@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "dedupe-b@example.com", name: "B" });
}, 60_000);
afterAll(() => t.close());

describe("scripts/dedupe-owner-data.sql", () => {
  it("shows what it would remove and changes nothing while it ends with rollback", async () => {
    // the same material imported twice: first from one origin, then from another
    const firstNote = await notesRepo.createNote(t.db, A, { title: "Xem lại OAuth", blocks: [{ k: "p", text: "refresh token" }] });
    const firstTask = await plansRepo.createTask(t.db, A, { ...TASK, links: [firstNote.id] });
    const secondNote = await notesRepo.createNote(t.db, A, { title: "Xem lại OAuth", blocks: [{ k: "p", text: "refresh token" }] });
    const secondTask = await plansRepo.createTask(t.db, A, { ...TASK, links: [secondNote.id] });
    await notesRepo.createNote(t.db, A, { title: "Ghi chú riêng" });
    await plansRepo.createTask(t.db, A, { ...TASK, title: "Việc riêng" });
    // another person with the same titles is never touched
    await notesRepo.createNote(t.db, B, { title: "Xem lại OAuth", blocks: [{ k: "p", text: "refresh token" }] });
    await notesRepo.createNote(t.db, B, { title: "Xem lại OAuth", blocks: [{ k: "p", text: "refresh token" }] });

    const preview = await run(A, false);
    expect(preview.tasks).toMatchObject({ copies_removed: 1, kept: 2 });
    expect(preview.notes).toMatchObject({ copies_removed: 1, kept: 2 });
    expect((await plansRepo.listTasks(t.db, A)).map((x) => x.id)).toEqual(expect.arrayContaining([firstTask.id, secondTask.id])); // rolled back
    expect(await notesRepo.listNotes(t.db, A)).toHaveLength(3);

    const done = await run(A, true);
    expect(done.tasks.copies_removed).toBe(1);
    const tasks = await plansRepo.listTasks(t.db, A);
    expect(tasks.map((x) => x.title).sort()).toEqual(["Review assignment 3", "Việc riêng"]);
    expect(tasks.find((x) => x.title === "Review assignment 3")).toMatchObject({ id: firstTask.id, subs: [{ t: "bước 1", done: false }], links: [firstNote.id] }); // the oldest is kept, with its link
    expect((await notesRepo.listNotes(t.db, A)).map((n) => n.title).sort()).toEqual(["Ghi chú riêng", "Xem lại OAuth"]);
    expect(await notesRepo.listNotes(t.db, B)).toHaveLength(2); // somebody else's copies stay
  });
  it("moves the links of a removed copy to the kept one, and the ticked days of a removed habit", async () => {
    const C = await upsertUser(t.db, { email: "dedupe-c@example.com", name: "C" });
    const n1 = await notesRepo.createNote(t.db, C, { title: "Ghi chú", draft: "" });
    const n2 = await notesRepo.createNote(t.db, C, { title: "Ghi chú", draft: "" });
    const tk = await plansRepo.createTask(t.db, C, { ...TASK, links: [] }); // the first copy has no link (it was made before notes were synced)
    const tk2 = await plansRepo.createTask(t.db, C, { ...TASK, links: [n2.id] }); // the second one points to the second copy of the note
    const h1 = await habitsRepo.createHabit(t.db, C, { name: "Đọc sách", color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "" }, { log: { "2026-11-24": 1 } });
    const h2 = await habitsRepo.createHabit(t.db, C, { name: "Đọc sách", color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "" }, { log: { "2026-11-24": 1, "2026-11-25": 1 } });

    await run(C, true);
    const tasks = await plansRepo.listTasks(t.db, C);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].id).toBe(tk.id);
    expect(tasks[0].links).toEqual([n1.id]); // the link was carried over to the kept copies of both the task and the note
    expect(tk2.id).not.toBe(tasks[0].id);
    const habits = await habitsRepo.listHabits(t.db, C);
    expect(habits).toHaveLength(1);
    expect(habits[0].id).toBe(h1.id);
    expect(habits[0].log).toEqual({ "2026-11-24": 1, "2026-11-25": 1 }); // a day ticked only on the removed copy is kept
    expect(h2.id).not.toBe(h1.id);
  });
  it("removes copies of decks and documents the same way, and is a no-op when there are none", async () => {
    const D = await upsertUser(t.db, { email: "dedupe-d@example.com", name: "D" });
    const items = [{ q: "q", a: "a", ease: 2.5, ivl: 0, dueDate: "2026-11-27" }];
    const d1 = await learnRepo.createDeck(t.db, D, { subjectId: null, title: "Design Pattern", kind: "cards", items });
    await learnRepo.createDeck(t.db, D, { subjectId: null, title: "Design Pattern", kind: "cards", items });
    await learnRepo.createDeck(t.db, D, { subjectId: null, title: "Bộ khác", kind: "cards", items });
    await learnRepo.importDocuments(t.db, D, [{ localId: "1", name: "Đề cương.pdf", ext: "PDF", subjectId: null }, { localId: "2", name: "Đề cương.pdf", ext: "PDF", subjectId: null }]);
    const done = await run(D, true);
    expect(done.decks).toMatchObject({ copies_removed: 1, kept: 2 });
    expect(done.documents).toMatchObject({ copies_removed: 1, kept: 1 });
    expect((await learnRepo.listDecks(t.db, D)).map((d) => d.title).sort()).toEqual(["Bộ khác", "Design Pattern"]);
    expect((await learnRepo.listDecks(t.db, D)).find((d) => d.title === "Design Pattern")?.id).toBe(d1.id);
    expect(await learnRepo.listDocuments(t.db, D)).toHaveLength(1);
    const again = await run(D, true);
    expect(Object.values(again).every((r) => r.copies_removed === 0)).toBe(true);
  });
});
