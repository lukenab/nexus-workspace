import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  fetchMe: vi.fn(),
  fetchAllTasks: vi.fn(),
  createTaskRemote: vi.fn(),
  patchTaskRemote: vi.fn(),
  deleteTaskRemote: vi.fn(),
  lifecycleRemote: vi.fn(),
  importTasksRemote: vi.fn(),
}));
vi.mock("@/lib/tasks-api", () => api);

import { ApiClientError } from "@/lib/api/client";
import { applyServerTasks, flush, hasUnsyncedChanges, pendingRequests, resetTaskSync, setResyncHandler, startTaskSync } from "@/lib/tasks-sync-run";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { PlanTask } from "@/types/nexus";

const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: id, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });
const server = (id: string, over: Partial<PlanTask> = {}, updatedAt = "2026-11-26T10:00:00.000Z") => ({ ...task(id, over), updatedAt, archivedAt: null, deletedAt: null, ...over });
const store = () => usePlan.getState();
const ids = () => store().tasks.map((t) => t.id);
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};
const backup = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.stubGlobal("document", { addEventListener: vi.fn(), documentElement: { dataset: { db: "on" } } });
  vi.stubGlobal("window", { localStorage: { setItem: backup } });
  resetTaskSync();
  setResyncHandler(null);
  usePlan.setState({ tasks: [], syncedFor: null, remote: false, seeded: true });
  useUi.setState({ toast: null });
  api.createTaskRemote.mockImplementation(async (id: string) => ({ task: server(id, {}, "2026-11-26T11:00:00.000Z") }));
  api.patchTaskRemote.mockImplementation(async (id: string) => ({ task: server(id, {}, "2026-11-26T12:00:00.000Z") }));
  api.deleteTaskRemote.mockResolvedValue({ ok: true });
  api.lifecycleRemote.mockResolvedValue({ ok: true });
  startTaskSync();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The browser is synced with a server that holds these tasks. */
async function connected(...tasks: ReturnType<typeof server>[]) {
  usePlan.setState({ syncedFor: "me" });
  await applyServerTasks({ userId: "me", owner: false, tasks });
  api.createTaskRemote.mockClear();
  api.patchTaskRemote.mockClear();
}

describe("the first sync as a person", () => {
  it("sends the owner's tasks once, with their links, and adopts the server's list", async () => {
    usePlan.setState({ tasks: [task("p1", { title: "Một", links: ["00000000-0000-4000-8000-000000000001"] }), task("p2", { subs: [{ t: "x", done: true }] })] });
    api.importTasksRemote.mockResolvedValue({ tasks: [{ localId: "p1", id: "srv-1" }, { localId: "p2", id: "srv-2" }] });
    api.fetchAllTasks.mockResolvedValue([server("srv-1", { title: "Một", links: ["00000000-0000-4000-8000-000000000001"] }), server("srv-2", { subs: [{ t: "x", done: true }] })]);

    await applyServerTasks({ userId: "me", owner: true, tasks: [] });

    expect(api.importTasksRemote).toHaveBeenCalledTimes(1);
    expect(api.importTasksRemote.mock.calls[0][0].map((t: { localId: string }) => t.localId)).toEqual(["p1", "p2"]);
    expect(ids()).toEqual(["srv-1", "srv-2"]);
    expect(api.importTasksRemote.mock.calls[0][0][0].links).toEqual(["00000000-0000-4000-8000-000000000001"]);
    expect(store().tasks[0].links).toEqual(["00000000-0000-4000-8000-000000000001"]);
    expect(store()).toMatchObject({ syncedFor: "me", remote: true });
    expect(backup).not.toHaveBeenCalledWith(expect.stringContaining("nexus-plan-backup"), expect.anything());
    expect(hasUnsyncedChanges()).toBe(false);
  });
  it("imports nothing when the server already has tasks (another browser did it): the old copy is kept aside, so nothing is made twice", async () => {
    usePlan.setState({ tasks: [task("same-id"), task("new-local")] });
    await applyServerTasks({ userId: "me", owner: true, tasks: [server("srv-1")] });
    expect(api.importTasksRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-plan-backup-unsynced", expect.stringContaining("new-local"));
    expect(ids()).toEqual(["srv-1"]);
    expect(store().syncedFor).toBe("me");
  });
  it("sends nothing for somebody who is not the owner: their old browser copy is kept aside and they start with the server's list", async () => {
    usePlan.setState({ tasks: [task("old-1"), task("old-2")] });
    await applyServerTasks({ userId: "me", owner: false, tasks: [server("srv-1")] });
    expect(api.importTasksRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-plan-backup-unsynced", expect.stringContaining("old-1"));
    expect(ids()).toEqual(["srv-1"]);
  });
  it("never sends what the browser held for somebody else, even for the owner, and keeps it aside under their id", async () => {
    usePlan.setState({ tasks: [task("theirs")], syncedFor: "someone-else" });
    await applyServerTasks({ userId: "me", owner: true, tasks: [] });
    expect(api.importTasksRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-plan-backup-someone-else", expect.stringContaining("theirs"));
    expect(ids()).toEqual([]);
    expect(store().syncedFor).toBe("me");
  });
  it("makes no backup when there was nothing to keep", async () => {
    await applyServerTasks({ userId: "me", owner: false, tasks: [server("srv-1")] });
    expect(backup).not.toHaveBeenCalledWith(expect.stringContaining("nexus-plan-backup"), expect.anything());
  });
});

describe("later refreshes", () => {
  it("replaces the browser's list with the server's", async () => {
    await connected(server("a", { title: "Cũ" }));
    usePlan.setState({ tasks: [task("a", { title: "Cũ" })] });
    await applyServerTasks({ userId: "me", owner: false, tasks: [server("a", { title: "Đã sửa ở máy khác", links: ["00000000-0000-4000-8000-000000000001"] }), server("b")] });
    expect(store().tasks.map((t) => [t.id, t.title])).toEqual([["a", "Đã sửa ở máy khác"], ["b", "b"]]);
    expect(store().tasks[0].links).toEqual(["00000000-0000-4000-8000-000000000001"]);
    expect(api.patchTaskRemote).not.toHaveBeenCalled(); // adopting the server's list is not a change to send
    await advance(2000);
    expect(api.patchTaskRemote).not.toHaveBeenCalled();
    expect(api.createTaskRemote).not.toHaveBeenCalled();
  });
  it("keeps what the person changed here, and sends it right away", async () => {
    await connected(server("a", { title: "Cũ" }));
    usePlan.getState().updateTask("a", { title: "Mới" });
    await applyServerTasks({ userId: "me", owner: false, tasks: [server("a", { title: "Cũ" })] });
    expect(store().tasks[0].title).toBe("Mới");
    await advance(100);
    expect(api.patchTaskRemote).toHaveBeenCalledWith("a", { title: "Mới" }, "2026-11-26T10:00:00.000Z");
  });
});

describe("sending changes", () => {
  it("sends a new task with the id it already has", async () => {
    await connected();
    const id = usePlan.getState().addTask("Việc mới");
    await advance(700);
    expect(api.createTaskRemote).toHaveBeenCalledWith(id, expect.objectContaining({ title: "Việc mới", status: "todo", subs: [] }));
    expect(id).toMatch(/^[0-9a-f]{8}-/);
  });
  it("waits for a pause in typing and sends one patch with only what changed, and the version it last saw", async () => {
    await connected(server("a", { title: "Cũ", note: "n" }, "2026-11-26T10:00:00.000Z"));
    for (const t of ["M", "Mớ", "Mới"]) {
      usePlan.getState().updateTask("a", { title: t });
      await advance(200);
    }
    expect(api.patchTaskRemote).not.toHaveBeenCalled();
    await advance(500);
    expect(api.patchTaskRemote).toHaveBeenCalledTimes(1);
    expect(api.patchTaskRemote).toHaveBeenCalledWith("a", { title: "Mới" }, "2026-11-26T10:00:00.000Z");
    // the answer's version is used for the next change
    usePlan.getState().updateTask("a", { note: "ghi chú" });
    await advance(700);
    expect(api.patchTaskRemote).toHaveBeenLastCalledWith("a", { note: "ghi chú" }, "2026-11-26T12:00:00.000Z");
  });
  it("sends the ticks, status and subtasks of the task dialog as patches", async () => {
    await connected(server("a", { subs: [{ t: "x", done: false }] }));
    usePlan.getState().setStatus("a", "done");
    usePlan.getState().toggleSub("a", 0);
    usePlan.getState().toggleStar("a");
    await advance(700);
    expect(api.patchTaskRemote).toHaveBeenCalledTimes(1);
    expect(api.patchTaskRemote.mock.calls[0][1]).toEqual({ status: "done", star: true, subs: [{ t: "x", done: true }], doneAt: expect.any(String) });
  });
  it("sends a delete, treats 'already gone' as done, and sends nothing when the task came back before the pause (Hoàn tác)", async () => {
    await connected(server("a"), server("b"));
    const removed = usePlan.getState().removeTask("a");
    usePlan.getState().restoreTask(removed!);
    await advance(700);
    expect(api.deleteTaskRemote).not.toHaveBeenCalled();

    api.deleteTaskRemote.mockRejectedValueOnce(new ApiClientError(404, "not_found", "Không tìm thấy."));
    usePlan.getState().removeTask("b");
    await advance(700);
    expect(api.deleteTaskRemote).toHaveBeenCalledWith("b");
    expect(useUi.getState().toast).toBeNull();
    expect(pendingRequests()).toBe(0);
  });
  it("puts a task away and brings it back through the Lưu trữ calls, in order", async () => {
    await connected(server("a"));
    usePlan.getState().setLifecycle("a", { archivedAt: "2026-11-26T05:00:00.000Z" });
    await advance(700);
    expect(api.lifecycleRemote).toHaveBeenCalledWith("a", "archive");
    usePlan.getState().setLifecycle("a", { archivedAt: "2026-11-26T05:00:00.000Z", deletedAt: "2026-11-26T05:01:00.000Z" });
    await advance(700);
    expect(api.lifecycleRemote).toHaveBeenLastCalledWith("a", "delete");
    usePlan.getState().setLifecycle("a", { deletedAt: null });
    await advance(700);
    expect(api.lifecycleRemote).toHaveBeenLastCalledWith("a", "undo");
    usePlan.getState().setLifecycle("a", { archivedAt: null });
    await advance(700);
    expect(api.lifecycleRemote.mock.calls.map((c) => c[1])).toEqual(["archive", "delete", "undo", "restore"]);
    expect(api.patchTaskRemote).not.toHaveBeenCalled();
  });
  it("sends the requests one after another: a create before the change that depends on it", async () => {
    await connected();
    const order: string[] = [];
    let release: () => void = () => undefined;
    api.createTaskRemote.mockImplementationOnce(
      (id: string) =>
        new Promise((resolve) => {
          order.push("create started");
          release = () => (order.push("create done"), resolve({ task: server(id) }));
        }),
    );
    api.patchTaskRemote.mockImplementationOnce(async (id: string) => (order.push("patch sent"), { task: server(id) }));
    const id = usePlan.getState().addTask("x");
    await advance(700);
    usePlan.getState().updateTask(id, { note: "n" });
    await advance(700);
    expect(order).toEqual(["create started"]);
    release();
    await advance(10);
    expect(order).toEqual(["create started", "create done", "patch sent"]);
  });
  it("sends nothing before the server has been reached", async () => {
    usePlan.getState().addTask("local only");
    await advance(2000);
    expect(api.createTaskRemote).not.toHaveBeenCalled();
    await flush();
    expect(api.createTaskRemote).not.toHaveBeenCalled();
  });
});

describe("when the server does not take a change", () => {
  it("tells the person why, and asks for the server's version (a refusal)", async () => {
    const resync = vi.fn();
    setResyncHandler(resync);
    await connected(server("a"));
    api.patchTaskRemote.mockRejectedValueOnce(new ApiClientError(422, "validation", "Giá trị không hợp lệ."));
    usePlan.getState().updateTask("a", { title: "x" });
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Giá trị không hợp lệ.");
    expect(resync).toHaveBeenCalledTimes(1);
  });
  it("says the task was changed elsewhere for a conflict (two tabs)", async () => {
    const resync = vi.fn();
    setResyncHandler(resync);
    await connected(server("a"));
    api.patchTaskRemote.mockRejectedValueOnce(new ApiClientError(409, "conflict", "Dữ liệu đã được sửa ở nơi khác."));
    usePlan.getState().updateTask("a", { title: "x" });
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Việc này đã được sửa ở nơi khác. Đã tải bản mới nhất.");
    expect(resync).toHaveBeenCalled();
  });
  it("keeps the change and tries again later when the server cannot be reached, telling the person only once", async () => {
    await connected(server("a"));
    api.patchTaskRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    usePlan.getState().updateTask("a", { title: "x" });
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Chưa lưu được lên máy chủ. Nexus sẽ thử lại.");
    expect(hasUnsyncedChanges()).toBe(true);
    expect(store().tasks[0].title).toBe("x"); // not undone
    useUi.setState({ toast: null });
    await advance(15_500);
    expect(api.patchTaskRemote).toHaveBeenCalledTimes(2);
    expect(hasUnsyncedChanges()).toBe(false);
    expect(useUi.getState().toast).toBeNull();
  });
  it("tries again after 'too fast' instead of giving up", async () => {
    await connected(server("a"));
    api.patchTaskRemote.mockRejectedValueOnce(new ApiClientError(429, "rate_limited", "Bạn thao tác quá nhanh."));
    usePlan.getState().updateTask("a", { title: "x" });
    await advance(700);
    expect(api.patchTaskRemote).toHaveBeenCalledTimes(1);
    await advance(2100);
    expect(api.patchTaskRemote).toHaveBeenCalledTimes(2);
    expect(useUi.getState().toast).toBeNull();
  });
});
