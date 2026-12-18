import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ fetchFocusSessions: vi.fn(), postFocusSessions: vi.fn(), deleteFocusSessionRemote: vi.fn() }));
vi.mock("@/lib/focus-sessions-api", () => api);

import { ApiClientError } from "@/lib/api/client";
import { flushFocusSessions, resetFocusSessionsSync, startFocusSessionsSync } from "@/lib/focus-sessions-sync-run";
import { useFocusSessions } from "@/stores/focus-sessions-store";
import { useUi } from "@/stores/ui-store";
import type { FocusSession } from "@/types/nexus";

const NOON = new Date("2026-12-17T05:00:00Z").getTime();
const s = (id: string): FocusSession => ({ id, taskId: null, title: "", subjectId: null, kind: "pomodoro", startedAt: "2026-12-17T08:00:00.000Z", seconds: 600, day: "2026-12-17" });
const st = () => useFocusSessions.getState();
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOON);
  vi.clearAllMocks();
  vi.stubGlobal("document", { addEventListener: vi.fn(), documentElement: { dataset: { db: "on" } } });
  resetFocusSessionsSync();
  useFocusSessions.setState({ sessions: [], unsent: [], unsentDeletes: [], syncedFor: null, remote: false });
  useUi.setState({ toast: null });
  api.postFocusSessions.mockResolvedValue({ added: 1 });
  api.deleteFocusSessionRemote.mockResolvedValue({ ok: true });
  startFocusSessionsSync();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("sending the stretches of focus", () => {
  it("sends nothing before the server has been reached, then sends what is waiting, in one batch, and takes it off the list", async () => {
    st().add(s("a"));
    st().add(s("b"));
    await advance(1000);
    expect(api.postFocusSessions).not.toHaveBeenCalled();
    st().replaceFromServer([], "me");
    await flushFocusSessions();
    await settle();
    expect(api.postFocusSessions).toHaveBeenCalledTimes(1);
    expect(api.postFocusSessions.mock.calls[0][0].map((x: FocusSession) => x.id)).toEqual(["a", "b"]);
    expect(st().unsent).toEqual([]);
  });
  it("sends a session added later after a short wait, once", async () => {
    st().replaceFromServer([], "me");
    st().add(s("c"));
    await advance(1000);
    expect(api.postFocusSessions).toHaveBeenCalledTimes(1);
    await advance(20_000);
    expect(api.postFocusSessions).toHaveBeenCalledTimes(1);
  });
  it("keeps what the server could not be reached for and sends it again", async () => {
    st().replaceFromServer([], "me");
    api.postFocusSessions.mockRejectedValueOnce(new ApiClientError(0, "network", "Không có mạng."));
    st().add(s("d"));
    await advance(1000);
    await advance(100_000);
    expect(api.postFocusSessions.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(st().unsent).toEqual([]);
  });
  it("splits more than 50 into batches of 50", async () => {
    st().replaceFromServer([], "me");
    for (let i = 0; i < 120; i++) st().add(s(`id-${i}`));
    await advance(1000);
    expect(api.postFocusSessions.mock.calls.map((c) => c[0].length)).toEqual([50, 50, 20]);
  });
  it("sends a deletion, and counts a session the server no longer has as deleted", async () => {
    st().replaceFromServer([s("x"), s("y")], "me");
    st().remove("x");
    st().remove("y");
    api.deleteFocusSessionRemote.mockImplementation(async (id: string) => {
      if (id === "y") throw new ApiClientError(404, "not_found", "Không tìm thấy.");
      return { ok: true };
    });
    await advance(1000);
    expect(api.deleteFocusSessionRemote.mock.calls.map((c) => c[0]).sort()).toEqual(["x", "y"]);
    expect(st().unsentDeletes).toEqual([]);
  });
});
