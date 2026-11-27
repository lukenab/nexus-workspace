import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ fetchFocus: vi.fn(), putFocusRemote: vi.fn() }));
vi.mock("@/lib/focus-api", () => api);

import { ApiClientError } from "@/lib/api/client";
import { applyServerFocus, hasUnsyncedFocus, resetFocusSync, startFocusSync } from "@/lib/focus-sync-run";
import { useFocusLog } from "@/stores/focus-store";
import { useUi } from "@/stores/ui-store";

const store = () => useFocusLog.getState();
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};
const backup = vi.fn();
let saved: string | null = null;
const apply = (entries: { day: string; minutes: number }[] = []) => applyServerFocus({ userId: "me", entries });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  saved = null;
  vi.stubGlobal("document", { addEventListener: vi.fn(), documentElement: { dataset: { db: "on" } } });
  vi.stubGlobal("window", {
    localStorage: {
      setItem: (k: string, v: string) => {
        backup(k, v);
        if (k === "nexus-focus-base") saved = v;
      },
      getItem: (k: string) => (k === "nexus-focus-base" ? saved : null),
    },
  });
  resetFocusSync();
  useFocusLog.setState({ minutes: {}, carry: 0, openSince: null, syncedFor: null, remote: false });
  useUi.setState({ toast: null });
  api.putFocusRemote.mockResolvedValue({ ok: true });
  startFocusSync();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the first sync as a person", () => {
  it("keeps this browser's minutes, adds them to the server's for a day it has none, and sends them", async () => {
    useFocusLog.setState({ minutes: { "2026-11-25": 40 } });
    await apply([{ day: "2026-11-24", minutes: 25 }]);
    expect(store().minutes).toEqual({ "2026-11-24": 25, "2026-11-25": 40 });
    expect(store()).toMatchObject({ syncedFor: "me", remote: true });
    await advance(100);
    expect(api.putFocusRemote).toHaveBeenCalledTimes(1);
    expect(api.putFocusRemote).toHaveBeenCalledWith({ day: "2026-11-25", minutes: 40 });
  });
  it("sends nothing when the server already agrees, and when there is nothing", async () => {
    await apply([{ day: "2026-11-25", minutes: 30 }]);
    await advance(100);
    expect(api.putFocusRemote).not.toHaveBeenCalled();
    expect(store().minutes).toEqual({ "2026-11-25": 30 });
  });
  it("never sends what the browser held for somebody else: it is kept aside under their id", async () => {
    useFocusLog.setState({ minutes: { "2026-11-25": 90 }, syncedFor: "someone-else", openSince: 123, carry: 30 });
    await apply([]);
    expect(store().minutes).toEqual({});
    expect(store()).toMatchObject({ syncedFor: "me", openSince: null, carry: 0 });
    expect(backup).toHaveBeenCalledWith("nexus-focus-backup-someone-else", expect.stringContaining("90"));
    await advance(100);
    expect(api.putFocusRemote).not.toHaveBeenCalled();
  });
});

describe("later refreshes", () => {
  it("takes the server's minutes when the person focused nowhere else here", async () => {
    await apply([{ day: "2026-11-25", minutes: 30 }]);
    await apply([{ day: "2026-11-25", minutes: 75 }]);
    expect(store().minutes).toEqual({ "2026-11-25": 75 });
    await advance(100);
    expect(api.putFocusRemote).not.toHaveBeenCalled();
  });
  it("adds what this browser focused to what another browser focused, and sends the sum", async () => {
    await apply([{ day: "2026-11-25", minutes: 30 }]);
    useFocusLog.setState({ minutes: { "2026-11-25": 50 } }); // +20 here
    await advance(700);
    expect(api.putFocusRemote).toHaveBeenLastCalledWith({ day: "2026-11-25", minutes: 50 });
    await apply([{ day: "2026-11-25", minutes: 65 }]); // 30 + 20 here + 15 elsewhere
    expect(store().minutes).toEqual({ "2026-11-25": 65 });
  });
});

describe("sending changes", () => {
  it("sends the total of a day a moment after it changes, once for a burst", async () => {
    await apply([]);
    useFocusLog.setState({ minutes: { "2026-11-25": 10 } });
    useFocusLog.setState({ minutes: { "2026-11-25": 20 } });
    await advance(700);
    expect(api.putFocusRemote).toHaveBeenCalledTimes(1);
    expect(api.putFocusRemote).toHaveBeenCalledWith({ day: "2026-11-25", minutes: 20 });
    expect(hasUnsyncedFocus()).toBe(false);
  });
  it("sends nothing before the server has been reached", async () => {
    useFocusLog.setState({ minutes: { "2026-11-25": 10 } });
    await advance(2000);
    expect(api.putFocusRemote).not.toHaveBeenCalled();
  });
  it("keeps the minutes and tries again later when the server cannot be reached, telling the person only once", async () => {
    await apply([]);
    api.putFocusRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    useFocusLog.setState({ minutes: { "2026-11-25": 10 } });
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Chưa lưu được thời gian tập trung lên máy chủ. Nexus sẽ thử lại.");
    expect(hasUnsyncedFocus()).toBe(true);
    await advance(15_500);
    expect(api.putFocusRemote).toHaveBeenCalledTimes(2);
    expect(hasUnsyncedFocus()).toBe(false);
  });
});
