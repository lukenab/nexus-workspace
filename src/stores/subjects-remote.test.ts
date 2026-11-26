import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  createSubjectRemote: vi.fn(),
  updateSubjectRemote: vi.fn(),
  deleteSubjectRemote: vi.fn(),
  importSubjectsRemote: vi.fn(),
  fetchSubjects: vi.fn(),
}));
vi.mock("@/lib/subjects-api", () => api);

import { applyServerSubjects } from "@/lib/subjects-sync-run";
import { ApiClientError } from "@/lib/api/client";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";
import { useSubjects } from "@/stores/subjects-store";
import { useUi } from "@/stores/ui-store";
import type { PlanTask } from "@/types/nexus";
import type { Subject } from "@/types/subjects";

const sub = (id: string, name: string, over: Partial<Subject> = {}): Subject => ({ id, name, color: "#7a56c4", archivedAt: null, createdAt: "2026-11-01T00:00:00Z", ...over });
const task = (id: string, subjectId: string | null): PlanTask => ({ id, title: id, subjectId, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [] });
const s = () => useSubjects.getState();
const names = () => s().subjects.map((x) => x.name);
/** Lets the chain of requests (and their .catch/.finally) run. */
const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
};

beforeEach(() => {
  vi.clearAllMocks();
  api.createSubjectRemote.mockResolvedValue({});
  api.updateSubjectRemote.mockResolvedValue({});
  api.deleteSubjectRemote.mockResolvedValue({ ok: true });
  useSubjects.setState({ subjects: [], migrated: true, syncedFor: null, remote: false, pending: 0 });
  usePlan.setState({ tasks: [] });
  useLearn.setState({ decks: [], docs: [], log: {} });
  useUi.setState({ toast: null });
});

describe("while the server has not been reached", () => {
  it("keeps everything local and sends nothing", async () => {
    const r = s().create("Toán");
    expect(r.ok).toBe(true);
    s().rename(r.ok ? r.subject.id : "", "Toán 2");
    await settle();
    expect(names()).toEqual(["Toán 2"]);
    for (const fn of [api.createSubjectRemote, api.updateSubjectRemote, api.deleteSubjectRemote]) expect(fn).not.toHaveBeenCalled();
  });
  it("makes uuids, which the server accepts as ids", () => {
    const r = s().create("Toán");
    expect(r.ok && r.subject.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});

describe("once connected, every change is also sent", () => {
  beforeEach(() => useSubjects.setState({ remote: true }));

  it("sends a new subject with the id it already shows", async () => {
    const r = s().create("  Toán  ");
    expect(names()).toEqual(["Toán"]); // shown at once
    await settle();
    expect(api.createSubjectRemote).toHaveBeenCalledWith(expect.objectContaining({ id: r.ok && r.subject.id, name: "Toán", color: "#7a56c4" }));
    expect(s().pending).toBe(0);
  });
  it("takes the new subject back, and says why, when the server refuses it", async () => {
    api.createSubjectRemote.mockRejectedValueOnce(new ApiClientError(409, "conflict", "Đã có môn trùng tên."));
    s().create("Toán");
    await settle();
    expect(names()).toEqual([]);
    expect(useUi.getState().toast?.message).toBe("Đã có môn trùng tên.");
  });
  it("uses a generic message when the failure has none", async () => {
    api.createSubjectRemote.mockRejectedValueOnce(new Error("boom"));
    s().create("Toán");
    await settle();
    expect(useUi.getState().toast?.message).toBe("Không lưu được thay đổi. Hãy thử lại.");
  });
  it("renames, recolors and archives through the server, and puts back only that subject when one is refused", async () => {
    useSubjects.setState({ subjects: [sub("a", "A"), sub("b", "B")] });
    s().rename("a", "A mới");
    s().setColor("b", "#3a73b8");
    s().archive("b");
    await settle();
    expect(api.updateSubjectRemote).toHaveBeenCalledWith("a", { name: "A mới" });
    expect(api.updateSubjectRemote).toHaveBeenCalledWith("b", { color: "#3a73b8" });
    expect(api.updateSubjectRemote).toHaveBeenCalledWith("b", { archived: true });

    api.updateSubjectRemote.mockRejectedValueOnce(new ApiClientError(409, "conflict", "Đã có môn trùng tên."));
    s().rename("a", "Tên bị từ chối"); // fine here, refused by the server (say, another browser took the name)
    s().setColor("a", "#3a8a5a"); // made after the refused rename: must survive its undo
    await settle();
    expect(s().subjects.find((x) => x.id === "a")).toMatchObject({ name: "A mới", color: "#3a8a5a" });
  });
  it("does not call the server for an archive that changes nothing", async () => {
    useSubjects.setState({ subjects: [sub("a", "A", { archivedAt: "2026-11-02T00:00:00Z" })] });
    s().archive("a");
    s().unarchive("a");
    s().unarchive("a");
    await settle();
    expect(api.updateSubjectRemote).toHaveBeenCalledTimes(1);
    expect(api.updateSubjectRemote).toHaveBeenCalledWith("a", { archived: false });
  });
  it("deletes through the server, and puts the subject back in its place when the server refuses", async () => {
    useSubjects.setState({ subjects: [sub("a", "A"), sub("b", "B"), sub("c", "C")] });
    api.deleteSubjectRemote.mockRejectedValueOnce(new ApiClientError(409, "conflict", "Môn đang có dữ liệu. Hãy lưu trữ thay vì xóa."));
    expect(s().remove("b").ok).toBe(true);
    expect(names()).toEqual(["A", "C"]);
    await settle();
    expect(names()).toEqual(["A", "B", "C"]);
    expect(useUi.getState().toast?.message).toContain("Môn đang có dữ liệu");
  });
  it("does not even ask the server to delete a subject that something here still uses", async () => {
    useSubjects.setState({ subjects: [sub("a", "A")] });
    usePlan.setState({ tasks: [task("t", "a")] });
    expect(s().remove("a").ok).toBe(false);
    await settle();
    expect(api.deleteSubjectRemote).not.toHaveBeenCalled();
  });
  it("undoing a delete creates the subject again with the same id, color and archived state", async () => {
    const removed = sub("a", "A", { color: "#c2453c", archivedAt: "2026-11-02T00:00:00Z" });
    s().restore(removed, 0);
    await settle();
    expect(api.createSubjectRemote).toHaveBeenCalledWith({ id: "a", name: "A", color: "#c2453c", archived: true });
  });
  it("sends changes one after another, so a rename cannot overtake the create it depends on", async () => {
    const order: string[] = [];
    let finishCreate: () => void = () => undefined;
    api.createSubjectRemote.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          order.push("create started");
          finishCreate = () => (order.push("create done"), resolve());
        }),
    );
    api.updateSubjectRemote.mockImplementationOnce(async () => void order.push("rename sent"));
    const r = s().create("Toán");
    s().rename(r.ok ? r.subject.id : "", "Toán 2");
    await settle();
    expect(order).toEqual(["create started"]);
    expect(s().pending).toBe(2);
    finishCreate();
    await settle();
    expect(order).toEqual(["create started", "create done", "rename sent"]);
    expect(s().pending).toBe(0);
  });
});

describe("the first sync as a person", () => {
  it("sends the subjects this browser made, re-points the data at the server's ids, and adopts the server's list", async () => {
    useSubjects.setState({ subjects: [sub("local-1", "Toán"), sub("local-2", "Vật lý")] });
    usePlan.setState({ tasks: [task("t1", "local-1"), task("t2", "local-2"), task("t3", null)] });
    useLearn.setState({ decks: [{ id: "d", subjectId: "local-1", title: "d", kind: "cards", items: [], lastAt: 0 }], docs: [], log: { "50": { "local-1": { n: 2, right: 1 } } } });
    api.importSubjectsRemote.mockResolvedValue({ subjects: [{ name: "Toán", id: "srv-1" }, { name: "Vật lý", id: "srv-2" }] });
    api.fetchSubjects.mockResolvedValue({ userId: "me", subjects: [sub("srv-1", "Toán"), sub("srv-2", "Vật lý")] });

    await applyServerSubjects({ userId: "me", subjects: [] });

    expect(api.importSubjectsRemote).toHaveBeenCalledWith([
      { name: "Toán", color: "#7a56c4", archived: false },
      { name: "Vật lý", color: "#7a56c4", archived: false },
    ]);
    expect(usePlan.getState().tasks.map((t) => t.subjectId)).toEqual(["srv-1", "srv-2", null]);
    expect(useLearn.getState().decks[0].subjectId).toBe("srv-1");
    expect(useLearn.getState().log).toEqual({ "50": { "srv-1": { n: 2, right: 1 } } });
    expect(s().subjects.map((x) => x.id)).toEqual(["srv-1", "srv-2"]);
    expect(s()).toMatchObject({ syncedFor: "me", remote: true });
  });
  it("matches by name when the server already has the subject, and imports only the rest", async () => {
    useSubjects.setState({ subjects: [sub("local-1", "Toán"), sub("local-2", "Hóa mới")] });
    usePlan.setState({ tasks: [task("t1", "local-1")] });
    api.importSubjectsRemote.mockResolvedValue({ subjects: [{ name: "Hóa mới", id: "srv-5" }] });
    api.fetchSubjects.mockResolvedValue({ userId: "me", subjects: [sub("srv-1", "toán"), sub("srv-5", "Hóa mới")] });
    await applyServerSubjects({ userId: "me", subjects: [sub("srv-1", "toán")] });
    expect(api.importSubjectsRemote).toHaveBeenCalledWith([{ name: "Hóa mới", color: "#7a56c4", archived: false }]);
    expect(usePlan.getState().tasks[0].subjectId).toBe("srv-1");
  });
  it("sends nothing and keeps nothing of what the browser held for somebody else", async () => {
    useSubjects.setState({ subjects: [sub("local-1", "Của người trước")], syncedFor: "someone-else" });
    usePlan.setState({ tasks: [task("t1", "local-1")] });
    await applyServerSubjects({ userId: "me", subjects: [sub("srv-1", "Của tôi")] });
    expect(api.importSubjectsRemote).not.toHaveBeenCalled();
    expect(names()).toEqual(["Của tôi"]);
    expect(s().syncedFor).toBe("me");
  });
  it("does not import again once the browser is synced with this person; the server's list simply wins", async () => {
    useSubjects.setState({ subjects: [sub("srv-1", "Cũ")], syncedFor: "me", remote: true });
    await applyServerSubjects({ userId: "me", subjects: [sub("srv-1", "Cũ"), sub("srv-2", "Mới từ máy khác")] });
    expect(api.importSubjectsRemote).not.toHaveBeenCalled();
    expect(names()).toEqual(["Cũ", "Mới từ máy khác"]);
  });
  it("waits while a change of the person's is still on its way", async () => {
    useSubjects.setState({ subjects: [sub("a", "A")], syncedFor: "me", remote: true, pending: 1 });
    await applyServerSubjects({ userId: "me", subjects: [] });
    expect(names()).toEqual(["A"]);
  });
  it("does not run two syncs at once", async () => {
    useSubjects.setState({ subjects: [], syncedFor: null });
    const a = applyServerSubjects({ userId: "me", subjects: [sub("x", "X")] });
    const b = applyServerSubjects({ userId: "me", subjects: [sub("y", "Y")] });
    await Promise.all([a, b]);
    expect(names()).toEqual(["X"]);
  });
});
