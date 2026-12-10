import { describe, expect, it } from "vitest";
import { DEFAULT_SCENE, isSceneName, sceneOf, SCENE_NAMES } from "@/config/scenes";
import { DEFAULT_SETTINGS, mergeSettings, pickSettings, useSettings } from "@/stores/settings-store";

describe("the scene setting", () => {
  it("starts as Hồ Gươm", () => {
    expect(DEFAULT_SETTINGS.scene).toBe("hoguom");
    expect(useSettings.getState().scene).toBe("hoguom");
    expect(DEFAULT_SCENE).toBe("hoguom");
  });
  it("is changed by set, like the other settings", () => {
    useSettings.getState().set("scene", "saigon");
    expect(useSettings.getState().scene).toBe("saigon");
    useSettings.getState().set("scene", "hoguom");
    expect(useSettings.getState().scene).toBe("hoguom");
  });
  it("a copy saved before there were two scenes (no scene) comes back as the default, Hồ Gươm, the rest as it was saved", () => {
    expect(mergeSettings({ themeMode: "dark", level: 4, veil: 0.3 })).toEqual({ themeMode: "dark", level: 4, veil: 0.3, scene: "hoguom", syncedFor: null });
    expect(mergeSettings(undefined)).toEqual({ scene: "hoguom", syncedFor: null });
    expect(mergeSettings(null)).toEqual({ scene: "hoguom", syncedFor: null });
  });
  it("a saved Sài Gòn stays (the person chose it), and a value that is not a scene is the default", () => {
    expect(mergeSettings({ scene: "saigon" }).scene).toBe("saigon");
    expect(mergeSettings({ scene: "hoguom" }).scene).toBe("hoguom");
    expect(mergeSettings({ scene: "paris" }).scene).toBe("hoguom");
    expect(mergeSettings({ scene: 3 }).scene).toBe("hoguom");
    expect(mergeSettings({ scene: null }).scene).toBe("hoguom");
  });
  it("still drops the old ambient `sounds` of the preview", () => {
    expect("sounds" in mergeSettings({ sounds: [1, 2, 3, 4], level: 2 })).toBe(false);
  });
  it("is part of what is saved", () => {
    expect(pickSettings(useSettings.getState()).scene).toBe("hoguom");
    expect(Object.keys(pickSettings(useSettings.getState())).sort()).toEqual([...Object.keys(DEFAULT_SETTINGS), "syncedFor"].sort());
  });
});

describe("the settings of the account in the store", () => {
  it("remembers who they were last synced with, and the browser saves that too", () => {
    expect(useSettings.getState().syncedFor).toBeNull();
    expect(pickSettings({ ...useSettings.getState(), syncedFor: "u1" }).syncedFor).toBe("u1");
    expect(mergeSettings({ syncedFor: "u1" }).syncedFor).toBe("u1");
    expect(mergeSettings({ syncedFor: 5 }).syncedFor).toBeNull();
    expect(mergeSettings({}).syncedFor).toBeNull();
  });
  it("takes the server's settings, the defaults for what it has not, and leaves the settings of the device", () => {
    useSettings.setState({ mobileMotion: true, desktopNotify: true, themeMode: "dark", level: 0, scene: "hoguom", syncedFor: null, remote: false });
    useSettings.getState().replaceFromServer({ scene: "saigon", veil: 0.4 }, "u1");
    expect(useSettings.getState()).toMatchObject({ scene: "saigon", veil: 0.4, themeMode: DEFAULT_SETTINGS.themeMode, level: DEFAULT_SETTINGS.level, mobileMotion: true, desktopNotify: true, syncedFor: "u1", remote: true });
    useSettings.getState().replaceFromServer({ scene: "paris" as never }, "u1");
    expect(useSettings.getState().scene).toBe("hoguom");
    useSettings.setState({ ...DEFAULT_SETTINGS, syncedFor: null, remote: false });
  });
});

describe("scene names", () => {
  it("lists the two scenes, and tells a name from anything else", () => {
    expect([...SCENE_NAMES]).toEqual(["saigon", "hoguom"]);
    expect(isSceneName("hoguom")).toBe(true);
    expect(isSceneName("Hồ Gươm")).toBe(false);
    expect(sceneOf("saigon")).toBe("saigon");
    expect(sceneOf(undefined)).toBe("hoguom");
    expect(sceneOf("")).toBe("hoguom");
  });
});
