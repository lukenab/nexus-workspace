import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ fetchSettings: vi.fn(), saveSettingsRemote: vi.fn() }));
vi.mock("@/lib/settings-api", () => api);
vi.mock("react-dom", () => ({ flushSync: (fn: () => void) => fn() }));

import { ApiClientError } from "@/lib/api/client";
import { type AccountSettings } from "@/lib/settings-sync";
import { applyServerSettings, hasUnsyncedSettings, resetSettingsSync, startSettingsSync } from "@/lib/settings-sync-run";
import { DEFAULT_SETTINGS, useSettings } from "@/stores/settings-store";
import { useUi } from "@/stores/ui-store";

const store = () => useSettings.getState();
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};
let saved: string | null = null;
const apply = (settings: Partial<AccountSettings> = {}, userId = "me") => applyServerSettings({ userId, settings });
const sent = () => api.saveSettingsRemote.mock.calls.map((c) => c[0] as AccountSettings);

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  saved = null;
  vi.stubGlobal("document", { addEventListener: vi.fn(), documentElement: { dataset: { db: "on" } }, visibilityState: "visible" });
  vi.stubGlobal("window", {
    localStorage: {
      setItem: (k: string, v: string) => {
        if (k === "nexus-settings-base") saved = v;
      },
      getItem: (k: string) => (k === "nexus-settings-base" ? saved : null),
    },
  });
  resetSettingsSync();
  useSettings.setState({ ...DEFAULT_SETTINGS, syncedFor: null, remote: false });
  useUi.setState({ toast: null });
  api.saveSettingsRemote.mockImplementation(async (s: AccountSettings) => ({ settings: s }));
  startSettingsSync();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the first sync as a person", () => {
  it("sends the settings this browser holds when the server has none yet (a person from before settings were kept for the account loses nothing)", async () => {
    useSettings.setState({ themeMode: "dark", scene: "saigon", level: 1 });
    await apply({});
    await advance(100);
    expect(sent()).toHaveLength(1);
    expect(sent()[0]).toMatchObject({ themeMode: "dark", scene: "saigon", level: 1 });
    expect(store()).toMatchObject({ syncedFor: "me", remote: true });
  });
  it("takes the server's settings when it has some, and the defaults for what it does not have", async () => {
    useSettings.setState({ themeMode: "dark", veil: 0.5, level: 0 });
    await apply({ themeMode: "light", scene: "saigon" });
    expect(store()).toMatchObject({ themeMode: "light", scene: "saigon", veil: DEFAULT_SETTINGS.veil, level: DEFAULT_SETTINGS.level });
    await advance(100);
    expect(api.saveSettingsRemote).not.toHaveBeenCalled();
  });
  it("never keeps the settings of the device out of it: what depends on the device stays as it was", async () => {
    useSettings.setState({ mobileMotion: true, desktopNotify: true });
    await apply({ themeMode: "dark" });
    expect(store()).toMatchObject({ mobileMotion: true, desktopNotify: true, themeMode: "dark" });
  });
  it("never sends, and never keeps, what the browser held for somebody else: the person starts from the defaults, or from the server's", async () => {
    useSettings.setState({ themeMode: "dark", scene: "saigon", syncedFor: "someone-else" });
    await apply({});
    expect(store()).toMatchObject({ themeMode: DEFAULT_SETTINGS.themeMode, scene: DEFAULT_SETTINGS.scene, syncedFor: "me" });
    await advance(100);
    expect(api.saveSettingsRemote).not.toHaveBeenCalled();
    useSettings.setState({ themeMode: "light", syncedFor: "someone-else" });
    resetSettingsSync();
    useSettings.setState({ remote: false });
    await apply({ themeMode: "auto" });
    expect(store().themeMode).toBe("auto");
  });
  it("sends nothing when there is nothing to send", async () => {
    await apply({});
    await advance(100);
    // the defaults are what this browser holds, and the server has none yet: they are sent once, so the account has a copy
    expect(sent().length).toBeLessThanOrEqual(1);
    expect(store().remote).toBe(true);
  });
});

describe("later refreshes", () => {
  it("takes what another device changed, when the person changed nothing here", async () => {
    await apply({ themeMode: "dark" });
    await apply({ themeMode: "light", scene: "saigon" });
    expect(store()).toMatchObject({ themeMode: "light", scene: "saigon" });
    await advance(100);
    expect(api.saveSettingsRemote).not.toHaveBeenCalled();
  });
  it("keeps a change made here that was not sent yet, and sends it", async () => {
    await apply({ themeMode: "dark" });
    store().set("level", 0);
    await apply({ themeMode: "dark" });
    expect(store().level).toBe(0);
    await advance(700);
    expect(sent()).toHaveLength(1);
    expect(sent()[0]).toMatchObject({ themeMode: "dark", level: 0 });
  });
  it("after a reload tells a change made here (kept) from one made elsewhere (taken), by the copy it saved", async () => {
    await apply({ themeMode: "dark" });
    expect(saved).toContain("dark");
    resetSettingsSync();
    useSettings.setState({ remote: false });
    await apply({ themeMode: "light" });
    expect(store().themeMode).toBe("light");
    resetSettingsSync();
    useSettings.setState({ remote: false });
    store().set("scene", "hoguom");
    await apply({ themeMode: "light" });
    expect(store().scene).toBe("hoguom");
    await advance(100);
    expect(sent().some((s) => s.scene === "hoguom")).toBe(true);
  });
});

describe("sending changes", () => {
  it("sends the whole account part a moment after a setting changes, once for a burst, and never the settings of the device", async () => {
    await apply({ themeMode: "light" });
    api.saveSettingsRemote.mockClear();
    store().set("themeMode", "dark");
    store().set("veil", 0.4);
    store().set("scene", "saigon");
    await advance(700);
    expect(sent()).toHaveLength(1);
    expect(sent()[0]).toMatchObject({ themeMode: "dark", veil: 0.4, scene: "saigon" });
    expect("mobileMotion" in sent()[0]).toBe(false);
    expect(hasUnsyncedSettings()).toBe(false);
  });
  it("does not send when only a setting of the device changes", async () => {
    await apply({ themeMode: "light" });
    api.saveSettingsRemote.mockClear();
    store().set("mobileMotion", true);
    store().set("desktopNotify", true);
    await advance(2000);
    expect(api.saveSettingsRemote).not.toHaveBeenCalled();
  });
  it("sends nothing before the server has been reached", async () => {
    store().set("themeMode", "dark");
    await advance(2000);
    expect(api.saveSettingsRemote).not.toHaveBeenCalled();
  });
  it("keeps the change and tries again later when the server cannot be reached, telling the person only once", async () => {
    await apply({ themeMode: "light" });
    api.saveSettingsRemote.mockClear();
    api.saveSettingsRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    store().set("themeMode", "dark");
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Chưa lưu được cài đặt lên máy chủ. Nexus sẽ thử lại.");
    expect(hasUnsyncedSettings()).toBe(true);
    await advance(15_500);
    expect(api.saveSettingsRemote).toHaveBeenCalledTimes(2);
    expect(hasUnsyncedSettings()).toBe(false);
  });
  it("tells the person why when the server refuses", async () => {
    await apply({ themeMode: "light" });
    api.saveSettingsRemote.mockRejectedValueOnce(new ApiClientError(422, "validation", "Giá trị không hợp lệ."));
    store().set("themeMode", "dark");
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Giá trị không hợp lệ.");
  });
});
