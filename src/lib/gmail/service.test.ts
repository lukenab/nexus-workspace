import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteNote, listCategories, listNotes } from "@/db/repos/notes";
import { countItems, getConnection } from "@/db/repos/gmail";
import { upsertUser } from "@/db/repos/users";
import { gmailItems } from "@/db/schema";
import { createTestDb, type TestDb } from "@/db/test-db";
import { withUser } from "@/db/with-user";
import type { GmailEnv } from "@/lib/gmail/env";
import {
  AUTO_SYNC_AFTER_MS,
  InvalidStateError,
  SYNC_MIN_GAP_MS,
  beginConnect,
  disconnectGmail,
  finishConnect,
  getGmailState,
  saveAllItems,
  saveItem,
  skipAllItems,
  skipItem,
  syncGmail,
  type GmailDeps,
} from "@/lib/gmail/service";
import { REFRESH_TOKEN, fakeGoogle, fakeMessage } from "@/lib/gmail/test-google";

const env: GmailEnv = {
  clientId: "client-id",
  clientSecret: "client-secret",
  redirectUri: "https://nexus.test/api/gmail/callback",
  tokenKey: Buffer.alloc(32, 9).toString("base64"),
  authSecret: "auth-secret-for-tests",
};

let t: TestDb;
let A: string;
let B: string;
let clockMs = Date.parse("2026-11-25T05:00:00Z");
const advance = (ms: number) => void (clockMs += ms);
const sleeps: number[] = [];
let google = fakeGoogle();

const deps = (userId: string): GmailDeps => ({
  db: t.db,
  userId,
  env,
  fetchImpl: google.fetchImpl,
  now: () => new Date(clockMs),
  sleep: async (ms) => void sleeps.push(ms),
});

/** The whole round trip: send to Google, come back with a good code. */
async function connect(userId: string) {
  const { url, nonce } = beginConnect(deps(userId));
  const state = new URL(url).searchParams.get("state");
  return finishConnect(deps(userId), { code: "good-code", state, cookieNonce: nonce });
}

beforeAll(async () => {
  t = await createTestDb();
  A = await upsertUser(t.db, { email: "a@example.com" });
  B = await upsertUser(t.db, { email: "b@example.com" });
}, 60_000);
afterAll(() => t.close());

beforeEach(async () => {
  google = fakeGoogle();
  sleeps.length = 0;
  clockMs = Date.parse("2026-11-25T05:00:00Z");
  // a clean slate for both people (as the owner, bypassing RLS only for cleanup)
  await t.asOwner();
  await t.raw.execute(sql`delete from gmail_items`);
  await t.raw.execute(sql`delete from gmail_connections`);
  await t.raw.execute(sql`delete from notes`);
  await t.raw.execute(sql`delete from note_categories`);
  await t.asApp();
});

describe("connecting", () => {
  it("sends the person to Google with read-only offline access and a state, and stores the token encrypted", async () => {
    const { url } = beginConnect(deps(A), "a@example.com");
    const q = new URL(url).searchParams;
    expect(q.get("scope")).toBe("https://www.googleapis.com/auth/gmail.readonly");
    expect(q.get("access_type")).toBe("offline");
    expect(q.get("prompt")).toBe("consent");
    expect(q.get("redirect_uri")).toBe(env.redirectUri);

    expect(await connect(A)).toBe("owner@gmail.com");
    const c = await getConnection(t.db, A);
    expect(c).toMatchObject({ googleEmail: "owner@gmail.com", status: "active", lastSyncAt: null });
    expect(c!.refreshTokenEnc.startsWith("v1.")).toBe(true);
    expect(c!.refreshTokenEnc).not.toContain(REFRESH_TOKEN);
    expect(await getGmailState(t.db, A)).toMatchObject({ connected: true, status: "active", items: [] });
  });

  it("refuses a state that does not match the cookie or the person, and stores nothing", async () => {
    const mine = beginConnect(deps(A));
    const state = new URL(mine.url).searchParams.get("state");
    await expect(finishConnect(deps(A), { code: "good-code", state, cookieNonce: "another-nonce" })).rejects.toBeInstanceOf(InvalidStateError);
    await expect(finishConnect(deps(B), { code: "good-code", state, cookieNonce: mine.nonce })).rejects.toBeInstanceOf(InvalidStateError); // A's state used by B
    await expect(finishConnect(deps(A), { code: "good-code", state: null, cookieNonce: mine.nonce })).rejects.toBeInstanceOf(InvalidStateError);
    expect(await getConnection(t.db, A)).toBeNull();
    expect(await getConnection(t.db, B)).toBeNull();
    expect(google.state.calls).toEqual([]); // Google was never even asked
  });

  it("a code Google rejects does not connect", async () => {
    const { url, nonce } = beginConnect(deps(A));
    await expect(finishConnect(deps(A), { code: "bad-code", state: new URL(url).searchParams.get("state"), cookieNonce: nonce })).rejects.toThrow();
    expect(await getConnection(t.db, A)).toBeNull();
  });
});

describe("syncing", () => {
  it("brings the 10 latest emails, and a second sync does not duplicate them", async () => {
    await connect(A);
    const first = await syncGmail(deps(A));
    expect(first).toMatchObject({ outcome: "synced", added: 10 });
    expect(first.state.items).toHaveLength(10);
    expect(first.state.items[0].subject).toBe("Subject of email 12"); // newest first
    expect(first.state.items[0].messageId).toBe("m12"); // Gmail's own id, for "Mở trong Gmail"
    expect(first.state.googleEmail).toBe("owner@gmail.com");
    expect(first.state.lastSyncAt).not.toBeNull();

    advance(SYNC_MIN_GAP_MS + 1000);
    expect(await syncGmail(deps(A))).toMatchObject({ outcome: "synced", added: 0 });
    expect((await getGmailState(t.db, A)).items).toHaveLength(10);
    expect(await countItems(t.db, A)).toEqual({ pending: 10, saved: 0, skipped: 0 });
  });

  it("new emails are added, and a saved or skipped one never comes back", async () => {
    await connect(A);
    await syncGmail(deps(A));
    const [first, second] = (await getGmailState(t.db, A)).items;
    await saveItem(deps(A), first.id);
    await skipItem(deps(A), second.id);
    google.state.messages.push(fakeMessage(13), fakeMessage(14));
    advance(SYNC_MIN_GAP_MS + 1000);
    const again = await syncGmail(deps(A));
    expect(again.added).toBe(2); // only 13 and 14; the saved 12 and skipped 11 are not re-added
    const ids = again.state.items.map((i) => i.subject);
    expect(ids).not.toContain(first.subject);
    expect(ids).not.toContain(second.subject);
    expect(await countItems(t.db, A)).toEqual({ pending: 10, saved: 1, skipped: 1 });
  });

  it("opening Hộp thư (auto) only calls Gmail when the last good sync is older than 15 minutes", async () => {
    await connect(A);
    await syncGmail(deps(A));
    const calls = google.state.calls.length;
    advance(AUTO_SYNC_AFTER_MS - 60_000);
    expect(await syncGmail(deps(A), { auto: true })).toMatchObject({ outcome: "skipped", added: 0 });
    expect(google.state.calls.length).toBe(calls); // no Google call at all
    advance(120_000);
    expect(await syncGmail(deps(A), { auto: true })).toMatchObject({ outcome: "synced" });
    expect(google.state.calls.length).toBeGreaterThan(calls);
  });

  it("a person may start a sync once every 15 seconds; sooner is refused without calling Google", async () => {
    await connect(A);
    await syncGmail(deps(A));
    const calls = google.state.calls.length;
    advance(5_000);
    expect(await syncGmail(deps(A))).toMatchObject({ outcome: "rate_limited" });
    expect(google.state.calls.length).toBe(calls);
    advance(SYNC_MIN_GAP_MS);
    expect((await syncGmail(deps(A))).outcome).toBe("synced");
  });

  it("two syncs at the same moment make one call to Gmail (the claim is atomic)", async () => {
    await connect(A);
    const results = await Promise.all([syncGmail(deps(A)), syncGmail(deps(A))]);
    expect(results.map((r) => r.outcome).sort()).toEqual(["rate_limited", "synced"]);
  });

  it("not connected: nothing to do", async () => {
    expect(await syncGmail(deps(A))).toMatchObject({ outcome: "not_connected", added: 0, state: { connected: false } });
    expect(google.state.calls).toEqual([]);
  });

  it("Google rejecting the token turns the connection to reauth, and nothing is called again until reconnecting", async () => {
    await connect(A);
    google.state.refreshValid = false;
    const result = await syncGmail(deps(A));
    expect(result).toMatchObject({ outcome: "reauth", state: { connected: true, status: "reauth", items: [] } });
    expect((await getConnection(t.db, A))?.status).toBe("reauth");
    const calls = google.state.calls.length;
    advance(SYNC_MIN_GAP_MS + 1000);
    expect((await syncGmail(deps(A))).outcome).toBe("reauth");
    expect(google.state.calls.length).toBe(calls);
    // reconnecting makes it active again
    google.state.refreshValid = true;
    await connect(A);
    advance(SYNC_MIN_GAP_MS + 1000);
    expect(await syncGmail(deps(A))).toMatchObject({ outcome: "synced", added: 10 });
  });

  it("a rate limit or an outage is retried with growing pauses, then reported without losing anything", async () => {
    await connect(A);
    google.state.listFailures.push(429, 503);
    expect(await syncGmail(deps(A))).toMatchObject({ outcome: "synced", added: 10 });
    expect(sleeps).toEqual([400, 1200]);

    sleeps.length = 0;
    advance(SYNC_MIN_GAP_MS + 1000);
    google.state.listFailures.push(503, 503, 503);
    const failed = await syncGmail(deps(A));
    expect(failed.outcome).toBe("unavailable");
    expect(failed.state.items).toHaveLength(10); // what was there is still there
    expect(sleeps).toEqual([400, 1200]);
    expect((await getConnection(t.db, A))?.status).toBe("active"); // an outage is not a reason to reconnect
  });
});

describe("what to do with an email", () => {
  async function withEmails() {
    await connect(A);
    await syncGmail(deps(A));
    return (await getGmailState(t.db, A)).items;
  }

  it("saving makes a note in Hộp thư and marks the email saved, together", async () => {
    const [email] = await withEmails();
    const note = await saveItem(deps(A), email.id);
    expect(note).toMatchObject({ title: "Subject of email 12" });
    expect(note!.blocks).toEqual([
      { k: "p", text: expect.stringMatching(/^Từ Sender 12 · /) },
      { k: "quote", text: "Extract of email 12 & more" },
    ]);
    const [stored] = (await listNotes(t.db, A)).filter((n) => n.id === note!.id);
    expect(stored).toMatchObject({ source: "gmail", title: "Subject of email 12" });
    const inbox = (await listCategories(t.db, A)).find((c) => c.name === "Hộp thư");
    expect(inbox?.id).toBe(stored.categoryId);
    expect(await countItems(t.db, A)).toEqual({ pending: 9, saved: 1, skipped: 0 });
    // saving it again is a 404 (it is not pending any more)
    expect(await saveItem(deps(A), email.id)).toBeNull();
  });

  it("the Hộp thư category is created once, however many emails are saved", async () => {
    const items = await withEmails();
    await saveItem(deps(A), items[0].id);
    await saveItem(deps(A), items[1].id);
    expect((await listCategories(t.db, A)).filter((c) => c.name === "Hộp thư")).toHaveLength(1);
  });

  it("skip, save all and skip all stay inside the person's own emails", async () => {
    const items = await withEmails();
    expect(await skipItem(deps(A), items[0].id)).toBe(true);
    expect(await skipItem(deps(A), items[0].id)).toBe(false); // already skipped
    expect(await saveAllItems(deps(A))).toBe(9);
    expect((await listNotes(t.db, A)).filter((n) => n.source === "gmail")).toHaveLength(9);
    expect(await countItems(t.db, A)).toEqual({ pending: 0, saved: 9, skipped: 1 });
    advance(SYNC_MIN_GAP_MS + 1000);
    google.state.messages.push(fakeMessage(20), fakeMessage(21));
    await syncGmail(deps(A));
    expect(await skipAllItems(deps(A))).toBe(2);
    expect(await countItems(t.db, A)).toEqual({ pending: 0, saved: 9, skipped: 3 });
  });

  it("deleting the note made from an email is allowed (the link is just cleared)", async () => {
    const [email] = await withEmails();
    const note = await saveItem(deps(A), email.id);
    expect(await deleteNote(t.db, A, note!.id)).toBe(true);
    const rows = await withUser(t.db, A, (tx) => tx.select({ noteId: gmailItems.noteId, status: gmailItems.status }).from(gmailItems));
    expect(rows.filter((r) => r.status === "saved")).toEqual([{ noteId: null, status: "saved" }]);
  });
});

describe("disconnecting", () => {
  it("revokes at Google, removes the connection and the waiting emails, and keeps saved notes", async () => {
    await connect(A);
    await syncGmail(deps(A));
    const [first] = (await getGmailState(t.db, A)).items;
    await saveItem(deps(A), first.id);

    expect(await disconnectGmail(deps(A))).toEqual({ removed: true, revoked: true });
    expect(google.state.revokedTokens).toEqual([REFRESH_TOKEN]);
    expect(await getConnection(t.db, A)).toBeNull();
    expect(await getGmailState(t.db, A)).toEqual({ connected: false, status: null, googleEmail: null, lastSyncAt: null, items: [] });
    expect((await listNotes(t.db, A)).filter((n) => n.source === "gmail")).toHaveLength(1); // the saved note is still there
    expect(await countItems(t.db, A)).toEqual({ pending: 0, saved: 1, skipped: 0 });

    // after reconnecting, the email that was saved does not come back
    await connect(A);
    advance(SYNC_MIN_GAP_MS + 1000);
    const again = await syncGmail(deps(A));
    expect(again.added).toBe(9);
    expect(again.state.items.map((i) => i.subject)).not.toContain(first.subject);
  });

  it("works even when Google cannot be reached", async () => {
    await connect(A);
    const offline = { ...deps(A), fetchImpl: (async () => Promise.reject(new TypeError("down"))) as typeof fetch };
    expect(await disconnectGmail(offline)).toEqual({ removed: true, revoked: false });
    expect(await getConnection(t.db, A)).toBeNull();
  });

  it("when nothing is connected there is nothing to remove", async () => {
    expect(await disconnectGmail(deps(A))).toEqual({ removed: false, revoked: false });
  });
});

describe("person B and person A", () => {
  it("B sees nothing of A's connection or emails, and cannot act on them", async () => {
    await connect(A);
    await syncGmail(deps(A));
    const aItems = (await getGmailState(t.db, A)).items;
    await saveItem(deps(A), aItems[0].id); // one saved note for A

    expect(await getGmailState(t.db, B)).toEqual({ connected: false, status: null, googleEmail: null, lastSyncAt: null, items: [] });
    expect(await getConnection(t.db, B)).toBeNull();
    expect((await syncGmail(deps(B))).outcome).toBe("not_connected");
    expect(await saveItem(deps(B), aItems[1].id)).toBeNull();
    expect(await skipItem(deps(B), aItems[1].id)).toBe(false);
    expect(await saveAllItems(deps(B))).toBe(0);
    expect(await skipAllItems(deps(B))).toBe(0);
    expect(await disconnectGmail(deps(B))).toEqual({ removed: false, revoked: false });
    expect(google.state.revokedTokens).toEqual([]);

    // A is exactly as it was
    expect(await countItems(t.db, A)).toEqual({ pending: 9, saved: 1, skipped: 0 });
    expect((await getConnection(t.db, A))?.status).toBe("active");
  });

  it("the database itself shows B none of A's rows, and refuses B writing as A", async () => {
    await connect(A);
    await syncGmail(deps(A));
    const asB = <R>(q: ReturnType<typeof sql>) => withUser(t.db, B, async (tx) => (await tx.execute(q)).rows as R[]);
    expect(await asB(sql`select id from gmail_items`)).toEqual([]);
    expect(await asB(sql`select user_id from gmail_connections`)).toEqual([]);
    await expect(asB(sql`insert into gmail_items (user_id, gmail_message_id, received_at) values (${A}, 'x', now())`)).rejects.toThrow();
    await expect(asB(sql`update gmail_connections set status = 'reauth' where user_id = ${A}`)).resolves.toEqual([]);
    expect((await getConnection(t.db, A))?.status).toBe("active");
  });

  it("each person connects their own account", async () => {
    await connect(A);
    google.state.profileEmail = "second@gmail.com";
    await connect(B);
    expect((await getConnection(t.db, A))?.googleEmail).toBe("owner@gmail.com");
    expect((await getConnection(t.db, B))?.googleEmail).toBe("second@gmail.com");
    await syncGmail(deps(A));
    await syncGmail(deps(B));
    expect(await countItems(t.db, A)).toEqual({ pending: 10, saved: 0, skipped: 0 });
    expect(await countItems(t.db, B)).toEqual({ pending: 10, saved: 0, skipped: 0 }); // same message ids, kept apart per person
  });
});

describe("nothing sensitive leaves the server", () => {
  const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
  afterEach(() => spies.forEach((s) => s.mockClear()));

  it("the responses carry no token, and nothing is logged during the whole life of a connection", async () => {
    await connect(A);
    google.state.listFailures.push(503);
    const synced = await syncGmail(deps(A));
    const items = synced.state.items;
    await saveItem(deps(A), items[0].id);
    google.state.refreshValid = false;
    advance(SYNC_MIN_GAP_MS + 1000);
    const reauth = await syncGmail(deps(A));
    await disconnectGmail(deps(A));

    const everything = JSON.stringify([synced, reauth, await getGmailState(t.db, A)]);
    expect(everything).not.toContain(REFRESH_TOKEN);
    expect(everything).not.toContain("refresh");
    expect(everything).not.toContain("v1.");
    const logged = spies.flatMap((s) => s.mock.calls.flat().map(String)).join("\n");
    expect(logged).toBe("");
  });
});
