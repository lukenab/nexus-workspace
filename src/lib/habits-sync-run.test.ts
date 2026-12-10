import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  fetchAllHabits: vi.fn(),
  createHabitRemote: vi.fn(),
  patchHabitRemote: vi.fn(),
  deleteHabitRemote: vi.fn(),
  lifecycleHabitRemote: vi.fn(),
  setLogRemote: vi.fn(),
  importHabitsRemote: vi.fn(),
  fetchStreak: vi.fn(),
  saveStreakRemote: vi.fn(),
}));
vi.mock("@/lib/habits-api", () => api);

import { ApiClientError } from "@/lib/api/client";
import type { ServerHabit } from "@/lib/habits-api";
import { applyServerHabits, hasUnsyncedHabits, resetHabitSync, setHabitsResyncHandler, startHabitSync } from "@/lib/habits-sync-run";
import { INITIAL_STREAK } from "@/lib/streak";
import { useHabits } from "@/stores/habits-store";
import { useStreak } from "@/stores/streak-store";
import { useUi } from "@/stores/ui-store";
import type { Habit } from "@/types/habits";

const habit = (id: string, over: Partial<Habit> = {}): Habit => ({ id, name: id, color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", log: {}, ...over });
const server = (id: string, over: Partial<ServerHabit> = {}): ServerHabit => ({ id, name: id, color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", step: 1, log: {}, ...over });
const store = () => useHabits.getState();
const ids = () => store().habits.map((h) => h.id);
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};
const backup = vi.fn();
const apply = (over: { owner?: boolean; habits?: ServerHabit[] } = {}) => applyServerHabits({ userId: "me", owner: over.owner ?? false, habits: over.habits ?? [] });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.stubGlobal("document", { addEventListener: vi.fn(), documentElement: { dataset: { db: "on" } } });
  vi.stubGlobal("window", { localStorage: { setItem: backup, getItem: () => null } });
  resetHabitSync();
  setHabitsResyncHandler(null);
  useHabits.setState({ habits: [], syncedFor: null, remote: false, seeded: true, selectedId: "" });
  useStreak.setState({ ...INITIAL_STREAK, syncedFor: null, remote: false });
  useUi.setState({ toast: null });
  for (const k of ["createHabitRemote", "patchHabitRemote", "setLogRemote", "lifecycleHabitRemote", "deleteHabitRemote"] as const) api[k].mockResolvedValue({ ok: true });
  startHabitSync();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function connected(...habits: ServerHabit[]) {
  useHabits.setState({ syncedFor: "me" });
  await apply({ habits });
}

describe("the first sync as a person", () => {
  it("sends the owner's habits once with their history, adopts the server's ids, and re-points the streak's list of habits done today", async () => {
    useHabits.setState({ habits: [habit("h1", { log: { "2026-11-25": 1 } }), habit("h2", { target: 8, unit: "ly", archivedAt: "2026-11-25T01:00:00.000Z" })] });
    useStreak.setState({ todayTaskIds: ["habit:h1", "some-task", "habit:ghost"] });
    api.importHabitsRemote.mockResolvedValue({ habits: [{ localId: "h1", id: "srv-1" }, { localId: "h2", id: "srv-2" }] });
    api.fetchAllHabits.mockResolvedValue([server("srv-1", { name: "h1", log: { "2026-11-25": 1 } }), server("srv-2", { name: "h2", target: 8, unit: "ly", archivedAt: "2026-11-25T01:00:00.000Z" })]);

    await apply({ owner: true });

    const sent = api.importHabitsRemote.mock.calls[0][0];
    expect(sent.map((h: { localId: string }) => h.localId)).toEqual(["h1", "h2"]);
    expect(sent[0].log).toEqual({ "2026-11-25": 1 });
    expect(sent[1].archivedAt).toBe("2026-11-25T01:00:00.000Z");
    expect(ids()).toEqual(["srv-1", "srv-2"]);
    expect(store()).toMatchObject({ syncedFor: "me", remote: true });
    expect(useStreak.getState().todayTaskIds).toEqual(["habit:srv-1", "some-task", "habit:ghost"]);
    expect(hasUnsyncedHabits()).toBe(false);
  });
  it("imports nothing when the server already has habits (another browser did it): the old copy is kept aside, so nothing is made twice", async () => {
    useHabits.setState({ habits: [habit("same"), habit("new-local")] });
    await apply({ owner: true, habits: [server("srv-1")] });
    expect(api.importHabitsRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-habits-backup-unsynced", expect.stringContaining("new-local"));
    expect(ids()).toEqual(["srv-1"]);
  });
  it("sends nothing for somebody who is not the owner: their old copy is kept aside and they start with the server's list", async () => {
    useHabits.setState({ habits: [habit("old-1")] });
    await apply({ habits: [server("srv-1")] });
    expect(api.importHabitsRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-habits-backup-unsynced", expect.stringContaining("old-1"));
    expect(ids()).toEqual(["srv-1"]);
  });
  it("never sends what the browser held for somebody else, even for the owner", async () => {
    useHabits.setState({ habits: [habit("theirs")], syncedFor: "someone-else" });
    await apply({ owner: true });
    expect(api.importHabitsRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-habits-backup-someone-else", expect.stringContaining("theirs"));
    expect(ids()).toEqual([]);
  });
  it("makes no backup when there was nothing to keep", async () => {
    await apply({ habits: [server("srv-1")] });
    expect(backup).not.toHaveBeenCalledWith(expect.stringContaining("nexus-habits-backup"), expect.anything());
  });
});

describe("later refreshes", () => {
  it("replaces the browser's list with the server's without sending anything back", async () => {
    await connected(server("a", { name: "Cũ" }));
    await apply({ habits: [server("a", { name: "Sửa ở máy khác", log: { "2026-11-26": 1 } }), server("b")] });
    expect(store().habits.map((h) => [h.id, h.name])).toEqual([["a", "Sửa ở máy khác"], ["b", "b"]]);
    await advance(2000);
    expect(api.patchHabitRemote).not.toHaveBeenCalled();
    expect(api.setLogRemote).not.toHaveBeenCalled();
  });
  it("keeps the days the person ticked here, and sends them right away", async () => {
    await connected(server("a"));
    useHabits.getState().setLog("a", "2026-11-25", 1);
    await apply({ habits: [server("a", { log: { "2026-11-26": 1 } })] });
    expect(store().habits[0].log).toEqual({ "2026-11-25": 1, "2026-11-26": 1 });
    await advance(100);
    expect(api.setLogRemote).toHaveBeenCalledWith("a", "2026-11-25", 1);
    expect(api.setLogRemote).toHaveBeenCalledTimes(1);
  });
});

describe("sending changes", () => {
  it("sends a new habit with the id it already has", async () => {
    await connected();
    const id = useHabits.getState().addHabit("Đọc sách");
    await advance(700);
    expect(api.createHabitRemote).toHaveBeenCalledWith(id, expect.objectContaining({ name: "Đọc sách", target: 0, days: [0, 1, 2, 3, 4, 5, 6] }), {});
    expect(id).toMatch(/^[0-9a-f]{8}-/);
  });
  it("sends a tick as one small request for that day, and a cleared tick as 0", async () => {
    await connected(server("a"));
    useHabits.getState().setLog("a", "2026-11-26", 1);
    await advance(700);
    expect(api.setLogRemote).toHaveBeenLastCalledWith("a", "2026-11-26", 1);
    useHabits.getState().toggleDay("a", "2026-11-26");
    await advance(700);
    expect(api.setLogRemote).toHaveBeenLastCalledWith("a", "2026-11-26", 0);
    expect(api.patchHabitRemote).not.toHaveBeenCalled();
  });
  it("sends an old day filled in later", async () => {
    await connected(server("a"));
    useHabits.getState().setLog("a", "2025-03-01", 1);
    await advance(700);
    expect(api.setLogRemote).toHaveBeenCalledWith("a", "2025-03-01", 1);
  });
  it("sends one patch with only what changed after a pause in typing", async () => {
    await connected(server("a", { name: "Cũ" }));
    for (const n of ["M", "Mớ", "Mới"]) {
      useHabits.getState().updateHabit("a", { name: n });
      await advance(200);
    }
    expect(api.patchHabitRemote).not.toHaveBeenCalled();
    await advance(500);
    expect(api.patchHabitRemote).toHaveBeenCalledTimes(1);
    expect(api.patchHabitRemote).toHaveBeenCalledWith("a", { name: "Mới" });
  });
  it("puts a habit away and brings it back through the Lưu trữ calls, keeping its history", async () => {
    await connected(server("a", { log: { "2026-11-25": 1 } }));
    useHabits.getState().setLifecycle("a", { archivedAt: "2026-11-26T05:00:00.000Z" });
    await advance(700);
    useHabits.getState().setLifecycle("a", { archivedAt: null });
    await advance(700);
    expect(api.lifecycleHabitRemote.mock.calls.map((c) => c[1])).toEqual(["archive", "restore"]);
    expect(api.setLogRemote).not.toHaveBeenCalled();
    expect(api.patchHabitRemote).not.toHaveBeenCalled();
  });
  it("treats 'already gone' as done when a habit is wiped", async () => {
    await connected(server("a"));
    api.deleteHabitRemote.mockRejectedValueOnce(new ApiClientError(404, "not_found", "Không tìm thấy."));
    useHabits.getState().removeHabit("a");
    useUi.setState({ toast: null });
    await advance(700);
    expect(api.deleteHabitRemote).toHaveBeenCalledWith("a");
    expect(useUi.getState().toast).toBeNull();
  });
  it("sends nothing before the server has been reached", async () => {
    useHabits.getState().addHabit("chỉ ở máy");
    await advance(2000);
    expect(api.createHabitRemote).not.toHaveBeenCalled();
  });
});

describe("when the server does not take a change", () => {
  it("tells the person why, and asks for the server's version (a refusal)", async () => {
    const resync = vi.fn();
    setHabitsResyncHandler(resync);
    await connected(server("a"));
    api.patchHabitRemote.mockRejectedValueOnce(new ApiClientError(422, "validation", "Giá trị không hợp lệ."));
    useHabits.getState().updateHabit("a", { name: "x" });
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Giá trị không hợp lệ.");
    expect(resync).toHaveBeenCalledTimes(1);
  });
  it("keeps the tick and tries again later when the server cannot be reached, telling the person only once", async () => {
    await connected(server("a"));
    api.setLogRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    useUi.setState({ toast: null });
    useHabits.getState().setLog("a", "2026-11-26", 1);
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Chưa lưu được thói quen lên máy chủ. Nexus sẽ thử lại.");
    expect(hasUnsyncedHabits()).toBe(true);
    expect(store().habits[0].log).toEqual({ "2026-11-26": 1 });
    await advance(15_500);
    expect(api.setLogRemote).toHaveBeenCalledTimes(2);
    expect(hasUnsyncedHabits()).toBe(false);
  });
});
