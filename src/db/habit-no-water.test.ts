import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";

/** drizzle/0056: habits counted in ml (500 ml a tap) become plain counts; the rollback puts them back. */

let t: TestDb;
const read = (...file: string[]) => fs.readFileSync(path.join(process.cwd(), "drizzle", ...file), "utf8");
const run = async (file: string) => {
  await t.asOwner();
  await t.client.exec(file);
  await t.asApp();
};
const habits = async () => {
  await t.asOwner();
  const out = (await t.raw.execute(sql`select name, unit, target, step from habits order by name`)).rows;
  await t.asApp();
  return out;
};
const BEFORE = [
  { name: "a nước", unit: "ml", target: 4, step: 500 },
  { name: "b viết hoa", unit: " ML ", target: 2, step: 500 },
  { name: "c tự gõ ml", unit: "ml", target: 10, step: 1 },
  { name: "d ly", unit: "ly", target: 8, step: 1 },
];

beforeAll(async () => {
  t = await createTestDb();
  const people = [await upsertUser(t.db, { email: "h1@example.com", name: "A" }), await upsertUser(t.db, { email: "h2@example.com", name: "B" })];
  await t.asOwner();
  for (const [i, h] of BEFORE.entries()) {
    await t.raw.execute(sql`insert into habits (user_id, name, color, days, target, unit, step) values (${people[i % 2]}, ${h.name}, '#1f6f78', '{0}', ${h.target}, ${h.unit}, ${h.step})`);
  }
  await t.asApp();
}, 60_000);
afterAll(() => t.close());

describe("migration 0056: no more counting in ml", () => {
  it("turns every habit counted in ml into a count of lần, for everybody, and can be run twice", async () => {
    await run(read("0056_habit_no_water.sql"));
    await run(read("0056_habit_no_water.sql"));
    expect(await habits()).toEqual([{ ...BEFORE[0], unit: "lần" }, { ...BEFORE[1], unit: "lần" }, BEFORE[2], BEFORE[3]]);
  });
  it("is undone by the rollback script, which can be run twice", async () => {
    await run(read("rollback", "0056_habit_no_water.down.sql"));
    await run(read("rollback", "0056_habit_no_water.down.sql"));
    expect(await habits()).toEqual([BEFORE[0], { ...BEFORE[1], unit: "ml" }, BEFORE[2], BEFORE[3]]);
  });
});
