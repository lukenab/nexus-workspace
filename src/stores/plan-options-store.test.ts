import { beforeEach, describe, expect, it } from "vitest";
import { changePrioOption, changeStatusOption, deletePrioOption, deleteStatusOption } from "@/stores/plan-option-actions";
import { usePlanOptions } from "@/stores/plan-options-store";
import { usePlan } from "@/stores/plan-store";
import { useStreak } from "@/stores/streak-store";
import { useUi } from "@/stores/ui-store";
import { INITIAL_STREAK } from "@/lib/streak";
import type { PlanTask } from "@/types/nexus";

const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: id, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });
const options = () => usePlanOptions.getState();
const tasks = () => usePlan.getState().tasks;

beforeEach(() => {
  usePlanOptions.setState({ status: [], prio: [], syncedFor: null, remote: false });
  usePlan.setState({ tasks: [task("a"), task("b"), task("c")], seeded: true });
  useStreak.setState({ ...INITIAL_STREAK });
  useUi.setState({ toast: null });
});

describe("adding a status", () => {
  it("makes it with a name, the group 'Chưa bắt đầu' unless told otherwise, a uuid and the next color", () => {
    const r = options().addStatus("  Đang review ");
    expect(r.ok && r.option).toMatchObject({ name: "Đang review", group: "todo", color: "blue" });
    expect(r.ok && r.option.id).toMatch(/^[0-9a-f]{8}-/);
    const second = options().addStatus("Đã duyệt", "done");
    expect(second.ok && second.option).toMatchObject({ group: "done", color: "green" });
    expect(options().status.map((o) => o.name)).toEqual(["Đang review", "Đã duyệt"]);
  });
  it("refuses an empty name, a built-in name and a name already used, saying why", () => {
    expect(options().addStatus("   ")).toEqual({ ok: false, error: "Hãy nhập tên." });
    expect(options().addStatus("Xong")).toEqual({ ok: false, error: "Đã có tùy chọn trùng tên." });
    options().addStatus("Chờ");
    expect(options().addStatus("chờ")).toEqual({ ok: false, error: "Đã có tùy chọn trùng tên." });
    expect(options().addStatus("x".repeat(31)).ok).toBe(false);
    expect(options().status).toHaveLength(1);
  });
  it("keeps statuses and priorities apart: the same name may be used in both", () => {
    expect(options().addStatus("Gấp").ok).toBe(true);
    expect(options().addPrio("Gấp").ok).toBe(true);
    expect(options().addPrio("Cao")).toEqual({ ok: false, error: "Đã có tùy chọn trùng tên." });
  });
});

describe("changing an option", () => {
  it("renames and recolors, and refuses a rename to a name that is taken", () => {
    const a = options().addStatus("Một");
    const b = options().addStatus("Hai");
    if (!a.ok || !b.ok) throw new Error("add");
    expect(options().updateStatus(a.option.id, { name: "Một mới", color: "pink" })).toMatchObject({ ok: true, option: { name: "Một mới", color: "pink", group: "todo" } });
    expect(options().updateStatus(b.option.id, { name: "một MỚI" })).toEqual({ ok: false, error: "Đã có tùy chọn trùng tên." });
    expect(options().status.find((o) => o.id === b.option.id)?.name).toBe("Hai"); // untouched
    expect(options().updateStatus(a.option.id, { name: "Một mới" }).ok).toBe(true); // its own name
    expect(options().updateStatus("nope", { name: "x" }).ok).toBe(false);
  });
  it("moves a status to another group, and the tasks that use it follow (and the streak counts a task that becomes done)", () => {
    const r = options().addStatus("Đang review", "doing");
    if (!r.ok) throw new Error("add");
    usePlan.getState().setStatus("a", "doing", r.option.id);
    usePlan.getState().setStatus("b", "doing", r.option.id);
    expect(tasks().find((t) => t.id === "a")).toMatchObject({ status: "doing", statusKey: r.option.id });
    changeStatusOption(r.option.id, { group: "done" });
    expect(tasks().filter((t) => t.statusKey === r.option.id).map((t) => t.status)).toEqual(["done", "done"]);
    expect(tasks().find((t) => t.id === "c")).toMatchObject({ status: "todo" }); // not touched
    expect(tasks().find((t) => t.id === "c")?.statusKey).toBeUndefined();
    expect(useStreak.getState().todayTaskIds).toEqual(expect.arrayContaining(["a", "b"]));
    changeStatusOption(r.option.id, { name: "Chỉ đổi tên", color: "red" });
    expect(tasks().filter((t) => t.statusKey === r.option.id).map((t) => t.status)).toEqual(["done", "done"]); // a rename moves nothing
  });
  it("recolors a priority", () => {
    const r = options().addPrio("Khẩn cấp");
    if (!r.ok) throw new Error("add");
    expect(changePrioOption(r.option.id, { color: "red" })).toMatchObject({ ok: true, option: { color: "red" } });
  });
});

describe("removing an option", () => {
  it("sends the tasks that used a status back to the built-in one of their group, with a notice saying how many", () => {
    const r = options().addStatus("Đang review", "doing");
    if (!r.ok) throw new Error("add");
    usePlan.getState().setStatus("a", "doing", r.option.id);
    usePlan.getState().setStatus("b", "doing", r.option.id);
    expect(deleteStatusOption(r.option.id)).toBe(2);
    expect(options().status).toEqual([]);
    expect(tasks().filter((t) => t.statusKey).length).toBe(0);
    expect(tasks().find((t) => t.id === "a")?.status).toBe("doing"); // it still counts as in progress
    expect(useUi.getState().toast?.message).toBe("Đã xóa trạng thái “Đang review” · 2 việc quay về trạng thái có sẵn");
  });
  it("sends the tasks that used a priority back to Trung bình", () => {
    const r = options().addPrio("Khẩn cấp");
    if (!r.ok) throw new Error("add");
    usePlan.getState().setPrio("a", "mid", r.option.id);
    expect(deletePrioOption(r.option.id)).toBe(1);
    expect(tasks().find((t) => t.id === "a")).toMatchObject({ prio: "mid", prioKey: null });
    expect(useUi.getState().toast?.message).toBe("Đã xóa mức ưu tiên “Khẩn cấp” · 1 việc quay về “Trung bình”");
  });
  it("does nothing for an option that is not there", () => {
    expect(deleteStatusOption("nope")).toBe(0);
    expect(deletePrioOption("nope")).toBe(0);
    expect(useUi.getState().toast).toBeNull();
  });
});

describe("a task and its status", () => {
  it("forgets the status it used when it is ticked or its status is set to a built-in one", () => {
    const r = options().addStatus("Chờ", "todo");
    if (!r.ok) throw new Error("add");
    usePlan.getState().setStatus("a", "todo", r.option.id);
    expect(tasks().find((t) => t.id === "a")?.statusKey).toBe(r.option.id);
    usePlan.getState().toggleDone("a");
    expect(tasks().find((t) => t.id === "a")).toMatchObject({ status: "done", statusKey: null });
    usePlan.getState().toggleDone("a");
    expect(tasks().find((t) => t.id === "a")).toMatchObject({ status: "todo", statusKey: null });
  });
  it("counts a task as done for the streak when it gets a status of the group 'Hoàn thành'", () => {
    const r = options().addStatus("Đã duyệt", "done");
    if (!r.ok) throw new Error("add");
    usePlan.getState().setStatus("a", "done", r.option.id);
    expect(useStreak.getState().todayTaskIds).toContain("a");
  });
});
