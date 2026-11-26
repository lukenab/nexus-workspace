import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedDevData } from "@/db/dev-seed";
import * as habitsRepo from "@/db/repos/habits";
import * as notesRepo from "@/db/repos/notes";
import * as plansRepo from "@/db/repos/plans";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
}, 60_000);
afterAll(() => t.close());

describe("sample data for development", () => {
  it("creates linked sample data for the one person it is given, and nobody else", async () => {
    const C = await upsertUser(t.db, { email: "seed-c@example.com", name: "C" });
    const B = await upsertUser(t.db, { email: "seed-b@example.com", name: "B" });
    await seedDevData(t.db, C, new Date("2026-11-25T05:00:00Z"));

    const tasks = await plansRepo.listTasks(t.db, C);
    const notes = await notesRepo.listNotes(t.db, C);
    expect(tasks).toHaveLength(12);
    expect(notes).toHaveLength(7);
    expect(await notesRepo.listCategories(t.db, C)).toHaveLength(8);
    const habitsList = await habitsRepo.listHabits(t.db, C);
    expect(habitsList).toHaveLength(4);
    expect(habitsList.every((h) => Object.keys(h.log).length > 0)).toBe(true);
    expect(tasks.every((x) => x.subjectId === null)).toBe(true);
    // a sample task that links to a sample note links to this person's own note
    const linked = tasks.filter((x) => x.links.length > 0);
    expect(linked.length).toBeGreaterThan(0);
    for (const task of linked) expect(task.links.every((id) => notes.some((n) => n.id === id))).toBe(true);

    expect(await plansRepo.listTasks(t.db, B)).toEqual([]);
  });
});
