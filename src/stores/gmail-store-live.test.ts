import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGmail } from "@/stores/gmail-store";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";

type Reply = { status: number; body?: unknown };
type Route = Reply | ((call: { path: string; method: string }) => Reply);

/** Answers our own /api/gmail/* calls and remembers them; the store is in "live" mode (<html data-gmail="on">). */
function stubApi(routes: Record<string, Route>) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const key = `${method} ${input}`;
    calls.push(key);
    const route = routes[key];
    if (!route) return new Response("{}", { status: 404 });
    const reply = typeof route === "function" ? route({ path: input, method }) : route;
    return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status });
  });
  return calls;
}

const item = (n: number) => ({ id: `id-${n}`, messageId: `msg-${n}`, from: `Sender ${n}`, subject: `Subject ${n}`, snippet: `Snippet ${n}`, receivedAt: "2026-11-25T01:30:00Z" });
const state = (items = [item(1), item(2)], extra: Partial<{ status: "active" | "reauth"; lastSyncAt: string | null; connected: boolean; googleEmail: string | null }> = {}) => ({
  connected: true,
  status: "active" as const,
  googleEmail: "owner@gmail.com",
  lastSyncAt: "2026-11-25T01:00:00Z",
  items,
  ...extra,
});

const g = () => useGmail.getState();
const toast = () => useUi.getState().toast?.message;
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.stubGlobal("document", { documentElement: { dataset: { gmail: "on" } } });
  vi.stubGlobal("window", { location: { href: "" } });
  useGmail.setState({ loaded: false, live: false, connected: false, status: null, busy: false, lastSyncAt: 0, seen: 0, inbox: [] });
  useNotes.setState({ notes: [] });
  useUi.setState({ toast: null });
});
afterEach(() => vi.unstubAllGlobals());

describe("live: opening Hộp thư", () => {
  it("loads the connection, then asks the server to sync, and shows what it returns", async () => {
    const calls = stubApi({
      "GET /api/gmail": { status: 200, body: state([item(1), item(2)]) },
      "POST /api/gmail/sync?auto=1": { status: 200, body: { outcome: "synced", added: 1, state: state([item(1), item(2), item(3)]) } },
    });
    g().autoSync();
    await vi.waitFor(() => expect(g().inbox).toHaveLength(3));
    expect(calls).toEqual(["GET /api/gmail", "POST /api/gmail/sync?auto=1"]);
    expect(g()).toMatchObject({ loaded: true, live: true, connected: true, status: "active", busy: false });
    expect(g().lastSyncAt).toBe(Date.parse("2026-11-25T01:00:00Z"));
    expect(g().inbox[0]).toMatchObject({ id: "id-1", messageId: "msg-1", from: "Sender 1", subject: "Subject 1", snippet: "Snippet 1" });
    expect(g().googleEmail).toBe("owner@gmail.com");
    expect(toast()).toBe("Đã lấy 1 email mới.");
  });

  it("says nothing when the server skips the sync, and never marks itself busy for it", async () => {
    stubApi({
      "GET /api/gmail": { status: 200, body: state() },
      "POST /api/gmail/sync?auto=1": { status: 200, body: { outcome: "skipped", added: 0, state: state() } },
    });
    const busySeen: boolean[] = [];
    const stop = useGmail.subscribe((s) => busySeen.push(s.busy));
    g().autoSync();
    await vi.waitFor(() => expect(g().loaded).toBe(true));
    await settle();
    stop();
    expect(busySeen.every((b) => !b)).toBe(true);
    expect(toast()).toBeUndefined();
  });

  it("not connected: shows the connect state and does not sync", async () => {
    const calls = stubApi({ "GET /api/gmail": { status: 200, body: { connected: false, status: null, lastSyncAt: null, items: [] } } });
    g().autoSync();
    await vi.waitFor(() => expect(g().loaded).toBe(true));
    expect(g().connected).toBe(false);
    expect(calls).toEqual(["GET /api/gmail"]);
  });

  it("needs reconnecting: shows it and does not sync", async () => {
    const calls = stubApi({ "GET /api/gmail": { status: 200, body: state([], { status: "reauth" }) } });
    g().autoSync();
    await vi.waitFor(() => expect(g().status).toBe("reauth"));
    expect(calls).toEqual(["GET /api/gmail"]);
  });

  it("a session without a person id (signed in before the database) is told to sign in again", async () => {
    stubApi({ "GET /api/gmail": { status: 401, body: { error: "unauthorized" } } });
    g().autoSync();
    await vi.waitFor(() => expect(g().loaded).toBe(true));
    expect(toast()).toBe("Hãy đăng xuất rồi đăng nhập lại để dùng Gmail.");
  });

  it("opening Hộp thư twice quickly loads once", async () => {
    const calls = stubApi({ "GET /api/gmail": { status: 200, body: { connected: false, status: null, lastSyncAt: null, items: [] } } });
    g().autoSync();
    g().autoSync();
    await vi.waitFor(() => expect(g().loaded).toBe(true));
    expect(calls).toEqual(["GET /api/gmail"]);
  });
});

describe("live: Đồng bộ ngay", () => {
  beforeEach(() => useGmail.setState({ loaded: true, live: true, connected: true, status: "active", lastSyncAt: 1, inbox: [] }));

  it("is busy while the server works, then shows the new emails", async () => {
    stubApi({ "POST /api/gmail/sync": { status: 200, body: { outcome: "synced", added: 2, state: state() } } });
    g().sync();
    expect(g().busy).toBe(true);
    await vi.waitFor(() => expect(g().busy).toBe(false));
    expect(g().inbox).toHaveLength(2);
    expect(toast()).toBe("Đã lấy 2 email mới.");
  });

  it("tells when there is nothing new", async () => {
    stubApi({ "POST /api/gmail/sync": { status: 200, body: { outcome: "synced", added: 0, state: state([]) } } });
    g().sync();
    await vi.waitFor(() => expect(g().busy).toBe(false));
    expect(toast()).toBe("Không có email mới.");
  });

  it("asks to wait after a 429, and reports an outage or a lost connection", async () => {
    for (const [status, outcome, message] of [
      [429, "rate_limited", "Vui lòng đợi vài giây rồi đồng bộ lại."],
      [502, "unavailable", "Gmail tạm thời không phản hồi. Hãy thử lại sau."],
      [200, "reauth", "Cần kết nối lại Gmail."],
    ] as const) {
      useUi.setState({ toast: null });
      stubApi({ "POST /api/gmail/sync": { status, body: { outcome, added: 0, state: state([], outcome === "reauth" ? { status: "reauth" } : {}) } } });
      useGmail.setState({ busy: false });
      g().sync();
      await vi.waitFor(() => expect(toast()).toBe(message));
      expect(g().busy).toBe(false);
    }
    expect(g().status).toBe("reauth");
  });

  it("a second press while syncing does nothing", async () => {
    const calls = stubApi({ "POST /api/gmail/sync": { status: 200, body: { outcome: "synced", added: 0, state: state() } } });
    g().sync();
    g().sync();
    await vi.waitFor(() => expect(g().busy).toBe(false));
    expect(calls).toEqual(["POST /api/gmail/sync"]);
  });
});

describe("live: saving, skipping, disconnecting", () => {
  beforeEach(() => {
    useGmail.setState({ loaded: true, live: true, connected: true, status: "active", lastSyncAt: 1, inbox: [item(1), item(2), item(3)].map((i) => ({ id: i.id, from: i.from, subject: i.subject, snippet: i.snippet, time: "08:30" })) });
  });

  it("save: the email leaves at once, and once the server agrees a note appears in the app", async () => {
    stubApi({ "POST /api/gmail/items/id-2/save": { status: 200, body: { note: { id: "n", title: "Subject 2" } } } });
    g().save("id-2");
    expect(g().inbox.map((m) => m.id)).toEqual(["id-1", "id-3"]);
    await vi.waitFor(() => expect(useNotes.getState().notes).toHaveLength(1));
    expect(useNotes.getState().notes[0]).toMatchObject({ cat: "inbox", src: "gmail", title: "Subject 2" });
    expect(useNotes.getState().notes[0].blocks).toEqual([
      { k: "p", text: "Từ Sender 2 · 08:30" },
      { k: "quote", text: "Snippet 2" },
    ]);
    expect(toast()).toBe("Đã lưu vào Hộp thư.");
  });

  it("save refused by the server: the email goes back where it was and no note is made", async () => {
    stubApi({ "POST /api/gmail/items/id-2/save": { status: 500 } });
    g().save("id-2");
    await vi.waitFor(() => expect(toast()).toBe("Chưa làm được. Hãy thử lại."));
    expect(g().inbox.map((m) => m.id)).toEqual(["id-1", "id-2", "id-3"]);
    expect(useNotes.getState().notes).toHaveLength(0);
  });

  it("save of an email the server no longer has (404): it stays gone and no note is made", async () => {
    stubApi({ "POST /api/gmail/items/id-2/save": { status: 404 } });
    g().save("id-2");
    await settle();
    await settle();
    expect(g().inbox.map((m) => m.id)).toEqual(["id-1", "id-3"]);
    expect(useNotes.getState().notes).toHaveLength(0);
  });

  it("skip: gone at once; restored in place if the server refuses; not restored on a 404", async () => {
    stubApi({ "POST /api/gmail/items/id-1/skip": { status: 200, body: { ok: true } }, "POST /api/gmail/items/id-2/skip": { status: 503 }, "POST /api/gmail/items/id-3/skip": { status: 404 } });
    g().skip("id-1");
    expect(g().inbox.map((m) => m.id)).toEqual(["id-2", "id-3"]);
    g().skip("id-2");
    await vi.waitFor(() => expect(g().inbox.map((m) => m.id)).toEqual(["id-2", "id-3"]));
    g().skip("id-3");
    await settle();
    await settle();
    expect(g().inbox.map((m) => m.id)).toEqual(["id-2"]);
  });

  it("disconnect: back to the connect state after the server confirms, notes untouched", async () => {
    useNotes.setState({ notes: [{ id: "n1", cat: "inbox", src: "gmail", title: "kept", edited: "", pinned: false, draft: "", blocks: [] }] });
    stubApi({ "POST /api/gmail/disconnect": { status: 200, body: { removed: true, revoked: true } } });
    g().disconnect();
    await vi.waitFor(() => expect(g().connected).toBe(false));
    expect(g()).toMatchObject({ loaded: true, live: true, inbox: [] });
    expect(toast()).toBe("Đã ngắt kết nối Gmail. Ghi chú đã lưu vẫn được giữ.");
    expect(useNotes.getState().notes).toHaveLength(1);
  });

  it("disconnect that fails leaves everything as it was", async () => {
    stubApi({ "POST /api/gmail/disconnect": { status: 500 } });
    g().disconnect();
    await vi.waitFor(() => expect(toast()).toBe("Chưa làm được. Hãy thử lại."));
    expect(g().connected).toBe(true);
    expect(g().inbox).toHaveLength(3);
  });
});

describe("live: connecting", () => {
  it("goes to the server, which sends the person to Google", () => {
    g().connect();
    expect((window as unknown as { location: { href: string } }).location.href).toBe("/api/gmail/connect");
    expect(g().connected).toBe(false); // nothing is pretended: the person is not connected until they come back
  });
});
