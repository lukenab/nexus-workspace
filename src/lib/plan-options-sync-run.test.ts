import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ fetchPlanOptions: vi.fn(), savePlanOptionsRemote: vi.fn() }));
vi.mock("@/lib/plan-options-api", () => api);

import { ApiClientError } from "@/lib/api/client";
import { applyServerPlanOptions, hasUnsyncedPlanOptions, resetPlanOptionsSync, startPlanOptionsSync } from "@/lib/plan-options-sync-run";
import { usePlanOptions } from "@/stores/plan-options-store";
import { useUi } from "@/stores/ui-store";
import type { PlanOptionsDoc } from "@/types/plan-options";

const doc = (names: string[] = []): PlanOptionsDoc => ({ status: names.map((name, i) => ({ id: `s${i}-${name}`, name, color: "blue", group: "todo" })), prio: [] });
const store = () => usePlanOptions.getState();
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};
const backup = vi.fn();
let saved: string | null = null;
const apply = (options: PlanOptionsDoc = doc()) => applyServerPlanOptions({ userId: "me", options });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  saved = null;
  vi.stubGlobal("document", { addEventListener: vi.fn(), documentElement: { dataset: { db: "on" } } });
  vi.stubGlobal("window", {
    localStorage: {
      setItem: (k: string, v: string) => {
        backup(k, v);
        if (k === "nexus-plan-options-base") saved = v;
      },
      getItem: (k: string) => (k === "nexus-plan-options-base" ? saved : null),
    },
  });
  resetPlanOptionsSync();
  usePlanOptions.setState({ status: [], prio: [], syncedFor: null, remote: false });
  useUi.setState({ toast: null });
  api.savePlanOptionsRemote.mockImplementation(async (d: PlanOptionsDoc) => ({ options: d }));
  startPlanOptionsSync();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the first sync as a person", () => {
  it("sends what the browser holds when the server has nothing yet", async () => {
    usePlanOptions.setState({ status: doc(["Đang review"]).status });
    await apply(doc());
    await advance(100);
    expect(api.savePlanOptionsRemote).toHaveBeenCalledTimes(1);
    expect(api.savePlanOptionsRemote.mock.calls[0][0].status.map((o: { name: string }) => o.name)).toEqual(["Đang review"]);
    expect(store()).toMatchObject({ syncedFor: "me", remote: true });
  });
  it("sends nothing when there is nothing on either side", async () => {
    await apply(doc());
    await advance(100);
    expect(api.savePlanOptionsRemote).not.toHaveBeenCalled();
    expect(store().remote).toBe(true);
  });
  it("takes the server's options when it has some, keeping this browser's own aside", async () => {
    usePlanOptions.setState({ status: doc(["Của máy này"]).status });
    await apply(doc(["Của server"]));
    expect(store().status.map((o) => o.name)).toEqual(["Của server"]);
    expect(backup).toHaveBeenCalledWith("nexus-plan-options-backup-unsynced", expect.stringContaining("Của máy này"));
    await advance(100);
    expect(api.savePlanOptionsRemote).not.toHaveBeenCalled();
  });
  it("never sends what the browser held for somebody else, and keeps it aside under their id", async () => {
    usePlanOptions.setState({ status: doc(["Của người khác"]).status, syncedFor: "someone-else" });
    await apply(doc());
    expect(store().status).toEqual([]);
    expect(store().syncedFor).toBe("me");
    expect(backup).toHaveBeenCalledWith("nexus-plan-options-backup-someone-else", expect.stringContaining("Của người khác"));
    await advance(100);
    expect(api.savePlanOptionsRemote).not.toHaveBeenCalled();
  });
});

describe("later refreshes", () => {
  it("takes the server's options when the person changed nothing here", async () => {
    await apply(doc(["Một"]));
    await apply(doc(["Một", "Hai"]));
    expect(store().status.map((o) => o.name)).toEqual(["Một", "Hai"]);
    await advance(100);
    expect(api.savePlanOptionsRemote).not.toHaveBeenCalled();
  });
  it("keeps a change made here that was not sent yet, and sends it", async () => {
    await apply(doc(["Một"]));
    usePlanOptions.getState().addStatus("Mới thêm");
    await apply(doc(["Một"]));
    expect(store().status.map((o) => o.name)).toEqual(["Một", "Mới thêm"]);
    await advance(700);
    expect(api.savePlanOptionsRemote).toHaveBeenCalledTimes(1);
  });
  it("after a reload tells a change made here (kept) from one made elsewhere (taken), by the copy it saved", async () => {
    await apply(doc(["Một"]));
    expect(saved).toContain("Một");
    resetPlanOptionsSync();
    usePlanOptions.setState({ remote: false });
    await apply(doc(["Một", "Từ máy khác"]));
    expect(store().status.map((o) => o.name)).toEqual(["Một", "Từ máy khác"]);
    resetPlanOptionsSync();
    usePlanOptions.setState({ remote: false });
    usePlanOptions.getState().addStatus("Tôi thêm");
    await apply(doc(["Một", "Từ máy khác"]));
    expect(store().status.map((o) => o.name)).toEqual(["Một", "Từ máy khác", "Tôi thêm"]);
    await advance(100);
    expect(api.savePlanOptionsRemote).toHaveBeenCalled();
  });
});

describe("sending changes", () => {
  it("sends the whole set a moment after it changes, once for a burst of changes", async () => {
    await apply(doc());
    const a = usePlanOptions.getState().addStatus("Một");
    usePlanOptions.getState().addStatus("Hai");
    if (a.ok) usePlanOptions.getState().updateStatus(a.option.id, { color: "red", group: "done" });
    await advance(700);
    expect(api.savePlanOptionsRemote).toHaveBeenCalledTimes(1);
    const sent = api.savePlanOptionsRemote.mock.calls[0][0] as PlanOptionsDoc;
    expect(sent.status).toHaveLength(2);
    expect(sent.status[0]).toMatchObject({ name: "Một", color: "red", group: "done" });
    expect(hasUnsyncedPlanOptions()).toBe(false);
  });
  it("sends nothing before the server has been reached", async () => {
    usePlanOptions.getState().addStatus("Chưa đồng bộ");
    await advance(2000);
    expect(api.savePlanOptionsRemote).not.toHaveBeenCalled();
  });
  it("keeps the change and tries again later when the server cannot be reached, telling the person only once", async () => {
    await apply(doc());
    api.savePlanOptionsRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    usePlanOptions.getState().addStatus("Một");
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Chưa lưu được tùy chọn lên máy chủ. Nexus sẽ thử lại.");
    expect(hasUnsyncedPlanOptions()).toBe(true);
    await advance(15_500);
    expect(api.savePlanOptionsRemote).toHaveBeenCalledTimes(2);
    expect(hasUnsyncedPlanOptions()).toBe(false);
  });
  it("tells the person why when the server refuses", async () => {
    await apply(doc());
    api.savePlanOptionsRemote.mockRejectedValueOnce(new ApiClientError(422, "validation", "Đã có tùy chọn trùng tên."));
    usePlanOptions.getState().addStatus("Một");
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Đã có tùy chọn trùng tên.");
  });
});
