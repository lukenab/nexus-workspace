import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFocusSessions } from "@/stores/focus-sessions-store";
import type { FocusSession } from "@/types/nexus";

const NOON = new Date("2026-12-17T05:00:00Z").getTime();
const s = (id: string, over: Partial<FocusSession> = {}): FocusSession => ({ id, taskId: null, title: "", subjectId: null, kind: "pomodoro", startedAt: "2026-12-17T08:00:00.000Z", seconds: 600, day: "2026-12-17", ...over });
const st = () => useFocusSessions.getState();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOON);
  useFocusSessions.setState({ sessions: [], unsent: [], unsentDeletes: [], syncedFor: null, remote: false });
});
afterEach(() => vi.useRealTimers());

describe("adding and deleting", () => {
  it("keeps a new session and marks it as not sent", () => {
    st().add(s("a"));
    expect(st().sessions.map((x) => x.id)).toEqual(["a"]);
    expect(st().unsent).toEqual(["a"]);
  });
  it("deleting a session that was never sent just forgets it; one the server holds is queued for deletion", () => {
    st().add(s("a"));
    st().remove("a");
    expect(st().sessions).toEqual([]);
    expect(st().unsent).toEqual([]);
    expect(st().unsentDeletes).toEqual([]);
    st().replaceFromServer([s("b")], "me");
    st().remove("b");
    expect(st().sessions).toEqual([]);
    expect(st().unsentDeletes).toEqual(["b"]);
  });
  it("marking sent or deleted takes the ids off their lists", () => {
    st().add(s("a"));
    st().markSent(["a"]);
    expect(st().unsent).toEqual([]);
    useFocusSessions.setState({ unsentDeletes: ["x", "y"] });
    st().markDeleted(["x"]);
    expect(st().unsentDeletes).toEqual(["y"]);
  });
});

describe("meeting the server", () => {
  it("takes the server's list and keeps what was not sent yet", () => {
    st().add(s("mine"));
    st().replaceFromServer([s("theirs", { startedAt: "2026-12-16T08:00:00.000Z", day: "2026-12-16" })], "me");
    expect(st().sessions.map((x) => x.id)).toEqual(["theirs", "mine"]);
    expect(st().unsent).toEqual(["mine"]);
    expect(st().remote).toBe(true);
    expect(st().syncedFor).toBe("me");
  });
  it("drops a session the server no longer holds when it was sent (it was deleted somewhere else)", () => {
    st().replaceFromServer([s("a"), s("b")], "me");
    st().replaceFromServer([s("a")], "me");
    expect(st().sessions.map((x) => x.id)).toEqual(["a"]);
  });
  it("does not bring back one deleted here that the server still lists", () => {
    st().replaceFromServer([s("a")], "me");
    st().remove("a");
    st().replaceFromServer([s("a")], "me");
    expect(st().sessions).toEqual([]);
  });
  it("never gives one person's sessions to another on the same browser", () => {
    st().replaceFromServer([s("a")], "me");
    st().add(s("mine-unsent"));
    st().replaceFromServer([s("z")], "someone-else");
    expect(st().sessions.map((x) => x.id)).toEqual(["z"]);
    expect(st().unsent).toEqual([]);
    expect(st().syncedFor).toBe("someone-else");
  });
});
