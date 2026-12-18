import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseFocusTask, targetOf } from "@/lib/focus-target";
import { useFocusLog } from "@/stores/focus-store";
import { useFocusSessions } from "@/stores/focus-sessions-store";
import { useFocusTask } from "@/stores/focus-task-store";
import { usePomodoro } from "@/stores/pomodoro-store";

const NOON = new Date("2026-11-25T05:00:00Z").getTime();
const MIN = 60_000;
const A = { id: "11111111-1111-4111-8111-111111111111", title: "Viết báo cáo", subjectId: null };
const B = { id: "22222222-2222-4222-8222-222222222222", title: "Ôn thi", subjectId: "33333333-3333-4333-8333-333333333333" };
const sessions = () => useFocusSessions.getState().sessions;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOON);
  useFocusLog.setState({ minutes: {}, carry: 0, openSince: null, syncedFor: null, remote: false });
  useFocusSessions.setState({ sessions: [], unsent: [], unsentDeletes: [], syncedFor: null, remote: false });
  useFocusTask.setState({ task: null });
  usePomodoro.setState({ preset: "25", phase: "focus", running: false, endAt: 0, remain: null, started: false });
});
afterEach(() => vi.useRealTimers());

describe("what a stretch of focus is recorded as", () => {
  it("a Pomodoro paused after 10 minutes is a session of the chosen task, as a Pomodoro, on its day", () => {
    chooseFocusTask(A);
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 10 * MIN);
    usePomodoro.getState().toggle();
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0]).toMatchObject({ taskId: A.id, title: A.title, kind: "pomodoro", seconds: 600, day: "2026-11-25", subjectId: null });
    expect(sessions()[0].startedAt).toBe(new Date(NOON).toISOString());
  });
  it("a stretch with no task is still kept, with no task", () => {
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 5 * MIN);
    usePomodoro.getState().toggle();
    expect(sessions()[0]).toMatchObject({ taskId: null, title: "", kind: "pomodoro", seconds: 300 });
  });
  it("a stretch shorter than half a minute is not a session (the minutes of the day still count it)", () => {
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 20_000);
    usePomodoro.getState().toggle();
    expect(sessions()).toEqual([]);
  });
  it("choosing another task while time counts closes the stretch for the first and opens one for the second", () => {
    chooseFocusTask(A);
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 10 * MIN);
    chooseFocusTask(B);
    vi.setSystemTime(NOON + 25 * MIN);
    usePomodoro.getState().toggle();
    expect(sessions().map((x) => [x.taskId, x.seconds])).toEqual([[A.id, 600], [B.id, 900]]);
    expect(sessions()[1].subjectId).toBe(B.subjectId);
  });
  it("choosing while nothing counts only sets the task", () => {
    chooseFocusTask(A);
    expect(useFocusTask.getState().task).toEqual(A);
    expect(useFocusLog.getState().openSince).toBeNull();
    expect(sessions()).toEqual([]);
  });
});

describe("naming a task", () => {
  it("uses the title, or a name for an untitled one", () => {
    expect(targetOf({ id: "x", title: "  Học bài ", subjectId: null })).toEqual({ id: "x", title: "Học bài", subjectId: null });
    expect(targetOf({ id: "x", title: "  ", subjectId: null }).title).toBe("Việc chưa đặt tên");
  });
});
