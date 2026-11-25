import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { listHabits } from "@/db/repos/habits";
import { getUser } from "@/db/repos/users";
import { registerSignIn } from "@/db/sign-in";
import { createTestDb, type TestDb } from "@/db/test-db";
import { isUuid } from "@/db/with-user";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
}, 60_000);
afterAll(() => t.close());

describe("registerSignIn", () => {
  it("creates the person, sets up their data once and returns the same id on the next sign-in", async () => {
    const first = await registerSignIn(t.db, { email: "New.Person@Example.com", name: "New Person", picture: "https://example.com/p.png" });
    expect(isUuid(first)).toBe(true);
    const user = await getUser(t.db, first);
    expect(user).toMatchObject({ email: "new.person@example.com", name: "New Person", image: "https://example.com/p.png" });
    expect(user?.onboardedAt).toBeInstanceOf(Date);
    expect(await listHabits(t.db, first)).toHaveLength(4);

    const again = await registerSignIn(t.db, { email: "new.person@example.com", name: "Renamed", picture: null });
    expect(again).toBe(first);
    expect((await getUser(t.db, first))?.name).toBe("Renamed");
    expect(await listHabits(t.db, first)).toHaveLength(4); // not created a second time
  });

  it("two different people never share an id or data", async () => {
    const x = await registerSignIn(t.db, { email: "x@example.com" });
    const y = await registerSignIn(t.db, { email: "y@example.com" });
    expect(x).not.toBe(y);
    const hx = await listHabits(t.db, x);
    const hy = await listHabits(t.db, y);
    expect(hx.map((h) => h.id).filter((id) => hy.some((o) => o.id === id))).toEqual([]);
  });
});
