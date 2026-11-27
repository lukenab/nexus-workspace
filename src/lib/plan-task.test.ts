import { describe, expect, it } from "vitest";
import { COPY_SUFFIX, cloneTask, reinsertTask, removeTaskAt, subProgress } from "@/lib/plan-task";
import type { PlanTask } from "@/types/nexus";

const task = (id: string, extra: Partial<PlanTask> = {}): PlanTask => ({
  id,
  title: `Việc ${id}`,
  subjectId: "s1",
  status: "doing",
  prio: "high",
  date: "2026-11-25",
  time: "16:00",
  note: "mô tả",
  star: true,
  subs: [
    { t: "a", done: true },
    { t: "b", done: false },
    { t: "c", done: false },
  ],
  links: ["n1"],
  ...extra,
});

describe("subProgress", () => {
  it("counts done subtasks and rounds the percentage", () => {
    expect(subProgress(task("x").subs)).toEqual({ done: 1, total: 3, pct: 33 });
    expect(subProgress([{ t: "a", done: true }, { t: "b", done: true }, { t: "c", done: false }]).pct).toBe(67);
  });

  it("is 0 with no subtasks, 100 when all are done", () => {
    expect(subProgress([])).toEqual({ done: 0, total: 0, pct: 0 });
    expect(subProgress([{ t: "a", done: true }]).pct).toBe(100);
  });
});

describe("cloneTask", () => {
  it("copies the task under a new id, open, with unticked subtasks", () => {
    const original = task("p1", { status: "done", doneAt: "2026-11-25T08:00:00.000Z" });
    const copy = cloneTask(original, "p2");
    expect(copy.id).toBe("p2");
    expect(copy.doneAt).toBeNull();
    expect(copy.title).toBe(`Việc p1${COPY_SUFFIX}`);
    expect(copy.status).toBe("todo");
    expect(copy.subs).toEqual([{ t: "a", done: false }, { t: "b", done: false }, { t: "c", done: false }]);
    expect(copy).toMatchObject({ subjectId: "s1", prio: "high", date: "2026-11-25", time: "16:00", note: "mô tả", star: true, links: ["n1"] });
  });

  it("does not share arrays with the original", () => {
    const original = task("p1");
    const copy = cloneTask(original, "p2");
    copy.subs[1].done = true;
    copy.links.push("n2");
    expect(original.subs[1].done).toBe(false); // the original keeps its own state
    expect(original.links).toEqual(["n1"]);
    expect(copy.subs).not.toBe(original.subs);
  });

  it("an untitled task stays untitled", () => {
    expect(cloneTask(task("p1", { title: "" }), "p2").title).toBe("");
  });
});

describe("removeTaskAt / reinsertTask (delete with undo)", () => {
  const list = [task("a"), task("b"), task("c")];

  it("removes a task and reports its position", () => {
    const r = removeTaskAt(list, "b");
    expect(r?.index).toBe(1);
    expect(r?.task.id).toBe("b");
    expect(r?.tasks.map((t) => t.id)).toEqual(["a", "c"]);
    expect(list).toHaveLength(3); // input untouched
  });

  it("returns null for an unknown id", () => {
    expect(removeTaskAt(list, "zzz")).toBeNull();
  });

  it("undo puts the task back where it was, with all its data", () => {
    const r = removeTaskAt(list, "b")!;
    const back = reinsertTask(r.tasks, r.task, r.index);
    expect(back.map((t) => t.id)).toEqual(["a", "b", "c"]);
    expect(back[1]).toEqual(list[1]);
  });

  it("undo clamps a stale position and never duplicates", () => {
    const r = removeTaskAt(list, "c")!;
    expect(reinsertTask([task("a")], r.task, 9).map((t) => t.id)).toEqual(["a", "c"]);
    expect(reinsertTask(list, list[0], 0)).toBe(list);
  });
});
