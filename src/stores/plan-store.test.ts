import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePlan } from "@/stores/plan-store";
import { useStreak } from "@/stores/streak-store";

const NOW = new Date("2026-11-25T05:00:00Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.spyOn(useStreak.getState(), "recordTaskDone").mockImplementation(() => {});
  vi.spyOn(useStreak.getState(), "unrecordTask").mockImplementation(() => {});
  usePlan.setState({ tasks: [], seeded: true });
});

const task = (id: string) => usePlan.getState().tasks.find((t) => t.id === id)!;

describe("when a task became Xong", () => {
  it("is stamped when the task becomes Xong, whichever way it gets there", () => {
    const id = usePlan.getState().addTask("a");
    expect(task(id).doneAt ?? null).toBeNull();
    usePlan.getState().setStatus(id, "done");
    expect(task(id).doneAt).toBe(NOW.toISOString());
    const other = usePlan.getState().addTask("b");
    usePlan.getState().toggleDone(other);
    expect(task(other).doneAt).toBe(NOW.toISOString());
  });
  it("is cleared when the task is no longer Xong", () => {
    const id = usePlan.getState().addTask("a");
    usePlan.getState().setStatus(id, "done");
    usePlan.getState().setStatus(id, "doing");
    expect(task(id).doneAt).toBeNull();
    usePlan.getState().setStatus(id, "done");
    usePlan.getState().toggleDone(id);
    expect(task(id).doneAt).toBeNull();
  });
  it("is kept when a task moves between statuses that both count as Xong, and a task finished before it was recorded stays without one", () => {
    const id = usePlan.getState().addTask("a");
    usePlan.getState().setStatus(id, "done");
    vi.setSystemTime(new Date("2026-11-26T05:00:00Z"));
    usePlan.getState().setStatus(id, "done", "00000000-0000-4000-8000-000000000001");
    expect(task(id).doneAt).toBe(NOW.toISOString());
    usePlan.setState((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, doneAt: undefined } : t)) }));
    usePlan.getState().setStatus(id, "done", "00000000-0000-4000-8000-000000000002");
    expect(task(id).doneAt).toBeNull();
  });
});
