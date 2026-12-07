import { beforeEach, describe, expect, it } from "vitest";
import { useNotifications } from "@/stores/notifications-store";

const DAY = 86_400_000;
beforeEach(() => useNotifications.setState({ read: {}, off: [], fired: {}, snoozedUntil: {}, snoozes: {}, os: { day: "", n: 0 } }));

describe("what the bell remembers", () => {
  it("marks notices read once, keeping the first time", () => {
    useNotifications.getState().markRead(["a", "b"], 1000);
    useNotifications.getState().markRead(["a"], 2000);
    expect(useNotifications.getState().read).toEqual({ a: 1000, b: 1000 });
  });
  it("drops marks older than three days when it writes, so it never grows", () => {
    useNotifications.getState().markRead(["old"], 1000);
    useNotifications.getState().markRead(["new"], 1000 + 4 * DAY);
    expect(useNotifications.getState().read).toEqual({ new: 1000 + 4 * DAY });
  });
  it("switches a group off and on", () => {
    useNotifications.getState().setGroup("tasks", false);
    useNotifications.getState().setGroup("tasks", false);
    useNotifications.getState().setGroup("focus", false);
    expect(useNotifications.getState().off).toEqual(["tasks", "focus"]);
    useNotifications.getState().setGroup("tasks", true);
    expect(useNotifications.getState().off).toEqual(["focus"]);
  });
});

describe("what the bell remembers about reminders", () => {
  it("keeps when each interrupted, adds to it, and drops what is older than three days", () => {
    useNotifications.getState().markFired({ a: 1000 }, 1000);
    useNotifications.getState().markFired({ b: 2000 }, 2000);
    expect(useNotifications.getState().fired).toEqual({ a: 1000, b: 2000 });
    useNotifications.getState().markFired({ c: 3000 + 4 * DAY }, 3000 + 4 * DAY);
    expect(useNotifications.getState().fired).toEqual({ c: 3000 + 4 * DAY });
  });

  it("puts a reminder off until a time and counts how many times, forgetting the ones that are over", () => {
    const n = useNotifications.getState();
    n.snooze("a", 5000, 1000);
    n.snooze("a", 9000, 6000);
    expect(useNotifications.getState().snoozedUntil).toEqual({ a: 9000 });
    expect(useNotifications.getState().snoozes).toEqual({ a: 2 });
    useNotifications.getState().snooze("b", 9000 + 4 * DAY, 9000 + 4 * DAY);
    expect(useNotifications.getState().snoozedUntil).toEqual({ b: 9000 + 4 * DAY });
    expect(useNotifications.getState().snoozes).toEqual({ b: 1 });
  });

  it("counts the notices of the system for a day, from one again on the next", () => {
    const n = useNotifications.getState();
    expect(n.countOs("2026-12-10")).toBe(1);
    expect(n.countOs("2026-12-10")).toBe(2);
    expect(n.countOs("2026-12-11")).toBe(1);
  });
});
