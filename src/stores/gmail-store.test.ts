import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GMAIL_AUTO_MS, GMAIL_RUN_MS } from "@/config/gmail";
import { useGmail } from "@/stores/gmail-store";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-25T05:00:00Z"));
  useGmail.getState().disconnect();
  useNotes.setState({ notes: [] });
  useUi.setState({ toast: null });
});
afterEach(() => vi.useRealTimers());

const finishSync = () => vi.advanceTimersByTime(GMAIL_RUN_MS + 10);
const g = () => useGmail.getState();

describe("connect and sync (preview)", () => {
  it("connecting shows a sync in progress, then the 10 most recent emails", () => {
    g().connect();
    expect(g()).toMatchObject({ connected: true, busy: true, inbox: [] });
    finishSync();
    expect(g().busy).toBe(false);
    expect(g().inbox).toHaveLength(10);
    expect(g().lastSyncAt).toBeGreaterThan(0);
    expect(useUi.getState().toast?.message).toBe("Đã lấy 10 email gần nhất.");
  });
  it("a later sync adds two more and never repeats an email", () => {
    g().connect();
    finishSync();
    g().sync();
    finishSync();
    expect(g().inbox).toHaveLength(12);
    expect(new Set(g().inbox.map((m) => m.id)).size).toBe(12);
    g().sync();
    finishSync();
    expect(g().inbox).toHaveLength(12);
    expect(useUi.getState().toast?.message).toBe("Không có email mới.");
  });
  it("a second press while syncing does nothing", () => {
    g().connect();
    finishSync();
    g().sync();
    g().sync();
    finishSync();
    expect(g().inbox).toHaveLength(12);
  });
});

describe("syncing when Hộp thư opens", () => {
  it("only when the last sync is old enough", () => {
    g().connect();
    finishSync();
    g().autoSync();
    expect(g().busy).toBe(false);
    vi.advanceTimersByTime(GMAIL_AUTO_MS + 1);
    g().autoSync();
    expect(g().busy).toBe(true);
  });
  it("never when not connected", () => {
    g().autoSync();
    expect(g().busy).toBe(false);
  });
});

describe("saving, skipping, disconnecting", () => {
  it("saving makes a Gmail note in Hộp thư and removes the email from the waiting list", () => {
    g().connect();
    finishSync();
    const email = g().inbox[0];
    g().save(email.id);
    expect(g().inbox).toHaveLength(9);
    const [note] = useNotes.getState().notes;
    expect(note).toMatchObject({ cat: "inbox", src: "gmail", title: email.subject, pinned: false });
    expect(note.blocks).toEqual([
      { k: "p", text: `Từ ${email.from} · ${email.time}` },
      { k: "quote", text: email.snippet },
    ]);
    expect(useUi.getState().toast?.message).toBe("Đã lưu vào Hộp thư.");
  });
  it("skipping only removes it", () => {
    g().connect();
    finishSync();
    g().skip(g().inbox[0].id);
    expect(g().inbox).toHaveLength(9);
    expect(useNotes.getState().notes).toHaveLength(0);
  });
  it("disconnecting drops the emails still waiting but keeps the notes already saved", () => {
    g().connect();
    finishSync();
    g().save(g().inbox[0].id);
    g().disconnect();
    expect(g()).toMatchObject({ connected: false, busy: false, inbox: [], seen: 0 });
    expect(useNotes.getState().notes).toHaveLength(1);
    expect(useUi.getState().toast?.message).toBe("Đã ngắt kết nối Gmail. Ghi chú đã lưu vẫn được giữ.");
  });
  it("a sync that was running when disconnecting does not bring emails back", () => {
    g().connect();
    g().disconnect();
    finishSync();
    expect(g().inbox).toEqual([]);
  });
});
