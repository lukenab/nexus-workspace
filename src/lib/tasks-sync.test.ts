import { describe, expect, it } from "vitest";
import { diffTasks, fieldsOf, isEmptyOps, lifecycleSteps, mergeTasks, opCount } from "@/lib/tasks-sync";
import type { PlanTask } from "@/types/nexus";

const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: id, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });
const known = (...tasks: PlanTask[]) => new Map(tasks.map((t) => [t.id, t]));

describe("what to send to the server", () => {
  it("sends nothing when the browser and the server agree, whatever the order of the links", () => {
    const a = task("a", { subs: [{ t: "x", done: true }], links: ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"] });
    expect(isEmptyOps(diffTasks(known(a), [{ ...a, links: ["00000000-0000-4000-8000-000000000002", "00000000-0000-4000-8000-000000000001"] }]))).toBe(true);
    expect(isEmptyOps(diffTasks(known(), []))).toBe(true);
  });
  it("never sends a link that is not a note id from the server, so one old id cannot block a task", () => {
    expect(fieldsOf(task("a", { links: ["n1", "00000000-0000-4000-8000-000000000002"] })).links).toEqual(["00000000-0000-4000-8000-000000000002"]);
    expect(isEmptyOps(diffTasks(known(task("a")), [task("a", { links: ["n1"] })]))).toBe(true);
  });
  it("creates the tasks the server does not know", () => {
    const ops = diffTasks(known(task("a")), [task("a"), task("b"), task("c")]);
    expect(ops.create.map((t) => t.id)).toEqual(["b", "c"]);
    expect(opCount(ops)).toBe(2);
  });
  it("patches only the fields that changed", () => {
    const ops = diffTasks(known(task("a", { title: "Cũ", note: "n" })), [task("a", { title: "Mới", note: "n", status: "done" })]);
    expect(ops.patch).toEqual([{ id: "a", fields: { title: "Mới", status: "done" } }]);
    expect(ops.create).toEqual([]);
  });
  it("sees a change inside the subtasks and sends the whole list", () => {
    const ops = diffTasks(known(task("a", { subs: [{ t: "1", done: false }, { t: "2", done: false }] })), [task("a", { subs: [{ t: "1", done: true }, { t: "2", done: false }] })]);
    expect(ops.patch).toEqual([{ id: "a", fields: { subs: [{ t: "1", done: true }, { t: "2", done: false }] } }]);
  });
  it("sends a cleared date and a removed subject as empty values, not as nothing", () => {
    const ops = diffTasks(known(task("a", { date: "2026-11-27", subjectId: "s1" })), [task("a", { date: "", subjectId: null })]);
    expect(ops.patch[0].fields).toEqual({ date: "", subjectId: null });
  });
  it("removes the tasks that are gone", () => {
    const ops = diffTasks(known(task("a"), task("b")), [task("a")]);
    expect(ops.remove).toEqual(["b"]);
  });
  it("does nothing for a task that was removed and put back before it was sent (Hoàn tác)", () => {
    const a = task("a");
    expect(isEmptyOps(diffTasks(known(a), [a]))).toBe(true);
  });
  it("makes the calls of Lưu trữ in the steps the server allows", () => {
    const live = task("a");
    const archived = task("a", { archivedAt: "2026-11-25T01:00:00Z" });
    const deleted = task("a", { archivedAt: "2026-11-25T01:00:00Z", deletedAt: "2026-11-25T02:00:00Z" });
    expect(lifecycleSteps(live, archived)).toEqual(["archive"]);
    expect(lifecycleSteps(live, deleted)).toEqual(["archive", "delete"]); // put away and deleted before the sync ran
    expect(lifecycleSteps(archived, live)).toEqual(["restore"]);
    expect(lifecycleSteps(archived, deleted)).toEqual(["delete"]);
    expect(lifecycleSteps(deleted, archived)).toEqual(["undo"]);
    expect(lifecycleSteps(deleted, live)).toEqual(["undo", "restore"]);
    expect(lifecycleSteps(live, live)).toEqual([]);
    expect(lifecycleSteps(archived, archived)).toEqual([]);
    expect(lifecycleSteps(deleted, deleted)).toEqual([]);
  });
  it("puts a task away through the lifecycle calls, not through a field patch", () => {
    const ops = diffTasks(known(task("a")), [task("a", { archivedAt: "2026-11-25T01:00:00Z" })]);
    expect(ops.lifecycle).toEqual([{ id: "a", steps: ["archive"] }]);
    expect(ops.patch).toEqual([]);
    expect(opCount(ops)).toBe(1);
  });
  it("creates a task and then puts it away when it was made and archived before the sync", () => {
    const ops = diffTasks(known(), [task("a", { archivedAt: "2026-11-25T01:00:00Z" })]);
    expect(ops.create.map((t) => t.id)).toEqual(["a"]);
    expect(ops.lifecycle).toEqual([{ id: "a", steps: ["archive"] }]);
  });
  it("copies the subtasks, so the request does not change when the screen does", () => {
    const a = task("a", { subs: [{ t: "x", done: false }] });
    const f = fieldsOf(a);
    a.subs[0].done = true;
    expect(f.subs[0].done).toBe(false);
  });
});

describe("meeting the server again after a while (three-way merge)", () => {
  const merge = (base: PlanTask[], local: PlanTask[], server: PlanTask[]) => mergeTasks(known(...base), local, server);

  it("takes the server's version of a task the person did not touch", () => {
    const out = merge([task("a", { title: "Cũ" })], [task("a", { title: "Cũ" })], [task("a", { title: "Sửa ở máy khác", status: "done", links: ["00000000-0000-4000-8000-000000000001"] })]);
    expect(out).toEqual([task("a", { title: "Sửa ở máy khác", status: "done", links: ["00000000-0000-4000-8000-000000000001"] })]);
  });
  it("keeps what the person changed, field by field, on top of what changed elsewhere", () => {
    const base = task("a", { title: "Cũ", note: "n", star: false });
    const local = task("a", { title: "Tôi sửa tiêu đề", note: "n", star: false });
    const server = task("a", { title: "Cũ", note: "Họ sửa ghi chú", star: true });
    expect(merge([base], [local], [server])[0]).toMatchObject({ title: "Tôi sửa tiêu đề", note: "Họ sửa ghi chú", star: true });
  });
  it("lets the person win a field both changed", () => {
    const out = merge([task("a", { title: "Cũ" })], [task("a", { title: "Của tôi" })], [task("a", { title: "Của họ" })]);
    expect(out[0].title).toBe("Của tôi");
  });
  it("keeps a task the person made offline and adds one made elsewhere", () => {
    const out = merge([task("a")], [task("a"), task("offline")], [task("a"), task("elsewhere")]);
    expect(out.map((t) => t.id).sort()).toEqual(["a", "elsewhere", "offline"]);
  });
  it("keeps a task the person removed removed, and drops one that was removed elsewhere", () => {
    const out = merge([task("a"), task("b"), task("c")], [task("a"), task("c")], [task("a"), task("b")]);
    // b: removed here (stays removed); c: removed on the server (gone), whatever the person did to it
    expect(out.map((t) => t.id)).toEqual(["a"]);
  });
  it("keeps the links the person added, next to the ones added elsewhere only when the person did not touch them", () => {
    const out = merge([task("a", { links: ["00000000-0000-4000-8000-000000000001"] })], [task("a", { links: ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"] })], [task("a", { links: ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000003"] })]);
    expect(out[0].links.sort()).toEqual(["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"]); // the person's list wins as a whole
    expect(merge([task("a", { links: ["00000000-0000-4000-8000-000000000001"] })], [task("a", { links: ["00000000-0000-4000-8000-000000000001"] })], [task("a", { links: ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000003"] })])[0].links).toEqual(["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000003"]);
  });
  it("keeps what the person did in Lưu trữ", () => {
    const archivedHere = task("a", { archivedAt: "2026-11-25T01:00:00Z" });
    expect(merge([task("a")], [archivedHere], [task("a")])[0].archivedAt).toBe("2026-11-25T01:00:00Z");
    const archivedThere = task("a", { archivedAt: "2026-11-25T02:00:00Z" });
    expect(merge([task("a")], [task("a")], [archivedThere])[0].archivedAt).toBe("2026-11-25T02:00:00Z");
  });
  it("trusts the server when nothing is known about the browser's earlier state", () => {
    const out = merge([], [task("a", { title: "Cũ trong trình duyệt", links: ["00000000-0000-4000-8000-000000000001"] }), task("only-here")], [task("a", { title: "Của server" }), task("b")]);
    expect(out.find((t) => t.id === "a")).toMatchObject({ title: "Của server", links: [] });
    expect(out.map((t) => t.id).sort()).toEqual(["a", "b", "only-here"]);
  });
  it("sends nothing afterwards when the person changed nothing", () => {
    const server = [task("a", { title: "Mới ở server" }), task("b")];
    const out = merge([task("a"), task("b")], [task("a"), task("b")], server);
    expect(isEmptyOps(diffTasks(known(...server), out))).toBe(true);
  });
});

describe("the status and priority a task uses (statusKey, prioKey)", () => {
  const KEY = "00000000-0000-4000-8000-0000000000a1";
  it("sends them as null when the task uses a built-in one, whether the key is missing or null", () => {
    expect(fieldsOf(task("a")).statusKey).toBeNull();
    expect(fieldsOf(task("a", { statusKey: null, prioKey: null })).prioKey).toBeNull();
    expect(isEmptyOps(diffTasks(known(task("a", { statusKey: null })), [task("a")]))).toBe(true); // null and missing are the same
  });
  it("patches them when the task takes one the person made, and clears them with null", () => {
    expect(diffTasks(known(task("a")), [task("a", { status: "doing", statusKey: KEY })]).patch).toEqual([{ id: "a", fields: { status: "doing", statusKey: KEY } }]);
    expect(diffTasks(known(task("a", { prioKey: KEY })), [task("a")]).patch).toEqual([{ id: "a", fields: { prioKey: null } }]);
  });
  it("keeps the one the person chose here when the server changed something else (three-way merge)", () => {
    const out = mergeTasks(known(task("a")), [task("a", { statusKey: KEY, status: "doing" })], [task("a", { title: "Sửa ở máy khác" })]);
    expect(out[0]).toMatchObject({ title: "Sửa ở máy khác", status: "doing", statusKey: KEY });
  });
});
