import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ saveStreakRemote: vi.fn() }));
vi.mock("@/lib/habits-api", () => api);

import { ApiClientError } from "@/lib/api/client";
import { INITIAL_STREAK, type StreakState } from "@/lib/streak";
import { applyServerStreak, hasUnsyncedStreak, resetStreakSync, startStreakSync } from "@/lib/streak-sync-run";
import { useStreak } from "@/stores/streak-store";
import { useUi } from "@/stores/ui-store";

const state = (over: Partial<StreakState> = {}): StreakState => ({ ...INITIAL_STREAK, count: 5, best: 9, lastCountedDay: "2026-11-25", day: "2026-11-26", todayTaskIds: ["t1"], history: { "2026-11-25": "done" }, restoreMonth: "2026-11", ...over });
const store = () => useStreak.getState();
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
const apply = (over: { owner?: boolean; state?: StreakState; updatedAt?: string | null } = {}) =>
  applyServerStreak({ userId: "me", owner: over.owner ?? false, state: over.state ?? INITIAL_STREAK, updatedAt: over.updatedAt === undefined ? null : over.updatedAt });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  saved = null;
  vi.stubGlobal("document", { addEventListener: vi.fn(), documentElement: { dataset: { db: "on" } } });
  vi.stubGlobal("window", {
    localStorage: {
      setItem: (k: string, v: string) => {
        backup(k, v);
        if (k === "nexus-streak-base") saved = v;
      },
      getItem: (k: string) => (k === "nexus-streak-base" ? saved : null),
    },
  });
  resetStreakSync();
  useStreak.setState({ ...INITIAL_STREAK, syncedFor: null, remote: false });
  useUi.setState({ toast: null });
  api.saveStreakRemote.mockResolvedValue({ updatedAt: "2026-11-26T09:00:00.000Z" });
  startStreakSync();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the first sync as a person", () => {
  it("sends the owner's streak when the server has none yet", async () => {
    useStreak.setState(state());
    await apply({ owner: true, updatedAt: null });
    await advance(100);
    expect(api.saveStreakRemote).toHaveBeenCalledTimes(1);
    expect(api.saveStreakRemote.mock.calls[0][0]).toMatchObject({ count: 5, best: 9 });
    expect(store()).toMatchObject({ count: 5, syncedFor: "me", remote: true });
  });
  it("sends nothing for an owner who has no streak yet, and for a streak that is still empty", async () => {
    await apply({ owner: true, updatedAt: null });
    await advance(100);
    expect(api.saveStreakRemote).not.toHaveBeenCalled();
    expect(store().remote).toBe(true);
  });
  it("takes the server's streak when it has one (the owner on a second browser), keeping this browser's aside", async () => {
    useStreak.setState(state({ count: 2 }));
    await apply({ owner: true, state: state({ count: 8 }), updatedAt: "2026-11-25T10:00:00.000Z" });
    expect(store().count).toBe(8);
    expect(backup).toHaveBeenCalledWith("nexus-streak-backup-unsynced", expect.stringContaining('"count":2'));
    await advance(100);
    expect(api.saveStreakRemote).not.toHaveBeenCalled();
  });
  it("never sends the streak of somebody who is not the owner: it is kept aside and the server's is taken", async () => {
    useStreak.setState(state());
    await apply({ owner: false, updatedAt: null });
    expect(store().count).toBe(0);
    expect(backup).toHaveBeenCalledWith("nexus-streak-backup-unsynced", expect.stringContaining('"count":5'));
    await advance(100);
    expect(api.saveStreakRemote).not.toHaveBeenCalled();
  });
  it("never sends what the browser held for somebody else, even for the owner", async () => {
    useStreak.setState({ ...state(), syncedFor: "someone-else" });
    await apply({ owner: true, updatedAt: null });
    expect(store()).toMatchObject({ count: 0, syncedFor: "me" });
    expect(backup).toHaveBeenCalledWith("nexus-streak-backup-someone-else", expect.anything());
    await advance(100);
    expect(api.saveStreakRemote).not.toHaveBeenCalled();
  });
});

describe("later refreshes", () => {
  it("takes the server's streak when the person changed nothing here", async () => {
    await apply({ owner: false, state: state({ count: 3 }), updatedAt: "2026-11-25T10:00:00.000Z" });
    await apply({ owner: false, state: state({ count: 4 }), updatedAt: "2026-11-26T10:00:00.000Z" });
    expect(store().count).toBe(4);
    await advance(100);
    expect(api.saveStreakRemote).not.toHaveBeenCalled();
  });
  it("keeps a change made here that was not sent yet, and sends it", async () => {
    await apply({ owner: false, state: state({ count: 3 }), updatedAt: "2026-11-25T10:00:00.000Z" });
    useStreak.setState({ count: 4, todayTaskIds: ["t1", "t2"] });
    await apply({ owner: false, state: state({ count: 3 }), updatedAt: "2026-11-25T10:00:00.000Z" });
    expect(store().count).toBe(4);
    await advance(700);
    expect(api.saveStreakRemote).toHaveBeenCalledTimes(1);
    expect(api.saveStreakRemote.mock.calls[0][0]).toMatchObject({ count: 4 });
  });
  it("after a reload tells a change made here (kept) from one made elsewhere (taken), by the copy it saved", async () => {
    await apply({ owner: false, state: state({ count: 3 }), updatedAt: "2026-11-25T10:00:00.000Z" });
    expect(saved).toContain('"count":3');
    // reload: the engine forgets everything but what is in the browser's storage
    resetStreakSync();
    useStreak.setState({ remote: false });
    await apply({ owner: false, state: state({ count: 7 }), updatedAt: "2026-11-26T10:00:00.000Z" });
    expect(store().count).toBe(7);
    resetStreakSync();
    useStreak.setState({ remote: false, count: 9 });
    await apply({ owner: false, state: state({ count: 7 }), updatedAt: "2026-11-26T10:00:00.000Z" });
    expect(store().count).toBe(9);
    await advance(100);
    expect(api.saveStreakRemote).toHaveBeenCalledWith(expect.objectContaining({ count: 9 }));
  });
});

describe("sending changes", () => {
  it("sends the whole streak a moment after it changed, once for a burst of changes", async () => {
    await apply({ owner: false, state: state(), updatedAt: "2026-11-25T10:00:00.000Z" });
    useStreak.setState({ count: 6 });
    useStreak.setState({ count: 7 });
    await advance(700);
    expect(api.saveStreakRemote).toHaveBeenCalledTimes(1);
    expect(api.saveStreakRemote.mock.calls[0][0].count).toBe(7);
    expect(hasUnsyncedStreak()).toBe(false);
  });
  it("sends nothing for a change that is not part of the streak (the break dialog)", async () => {
    await apply({ owner: false, state: state(), updatedAt: "2026-11-25T10:00:00.000Z" });
    useStreak.setState({ breakDialogOpen: true });
    await advance(700);
    expect(api.saveStreakRemote).not.toHaveBeenCalled();
  });
  it("sends nothing before the server has been reached", async () => {
    useStreak.setState({ count: 6 });
    await advance(2000);
    expect(api.saveStreakRemote).not.toHaveBeenCalled();
  });
  it("keeps the change and tries again later when the server cannot be reached, telling the person only once", async () => {
    await apply({ owner: false, state: state(), updatedAt: "2026-11-25T10:00:00.000Z" });
    api.saveStreakRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    useStreak.setState({ count: 6 });
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Chưa lưu được chuỗi lên máy chủ. Nexus sẽ thử lại.");
    expect(hasUnsyncedStreak()).toBe(true);
    await advance(15_500);
    expect(api.saveStreakRemote).toHaveBeenCalledTimes(2);
    expect(hasUnsyncedStreak()).toBe(false);
  });
});
