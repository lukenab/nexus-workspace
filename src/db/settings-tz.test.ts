import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InvalidError } from "@/db/errors";
import * as settingsRepo from "@/db/repos/settings";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";

let t: TestDb;
let A: string;
let B: string;
beforeAll(async () => {
  t = await createTestDb();
  A = await upsertUser(t.db, { email: "tz-a@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "tz-b@example.com", name: "B" });
}, 60_000);
afterAll(() => t.close());

describe("each person's time zone", () => {
  it("is Vietnam until they change it, and is kept when other settings change", async () => {
    expect((await settingsRepo.getSettings(t.db, A)).tz).toBe("Asia/Ho_Chi_Minh");
    expect((await settingsRepo.saveSettings(t.db, A, { tz: "America/New_York" })).tz).toBe("America/New_York");
    const after = await settingsRepo.saveSettings(t.db, A, { quote: "hello" });
    expect(after).toMatchObject({ quote: "hello", tz: "America/New_York" });
  });
  it("is per person", async () => {
    expect((await settingsRepo.getSettings(t.db, B)).tz).toBe("Asia/Ho_Chi_Minh");
  });
  it("refuses a zone that does not exist", async () => {
    await expect(settingsRepo.saveSettings(t.db, A, { tz: "Mars/Olympus" })).rejects.toBeInstanceOf(InvalidError);
    expect((await settingsRepo.getSettings(t.db, A)).tz).toBe("America/New_York");
  });
});
