import { beforeEach, describe, expect, it } from "vitest";
import { useNotifications } from "@/stores/notifications-store";

const DAY = 86_400_000;
beforeEach(() => useNotifications.setState({ read: {}, off: [] }));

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
