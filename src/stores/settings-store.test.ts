import { describe, expect, it } from "vitest";
import { DEFAULT_SCENE, isSceneName, sceneOf, SCENE_NAMES } from "@/config/scenes";
import { SETTINGS_VERSION } from "@/lib/storage";
import { DEFAULT_SETTINGS, mergeSettings, migrateSettings, pickSettings, useSettings } from "@/stores/settings-store";

describe("the scene setting", () => {
  it("starts as Sài Gòn", () => {
    expect(DEFAULT_SETTINGS.scene).toBe("saigon");
    expect(useSettings.getState().scene).toBe("saigon");
    expect(DEFAULT_SCENE).toBe("saigon");
  });
  it("is changed by set, like the other settings", () => {
    useSettings.getState().set("scene", "hoguom");
    expect(useSettings.getState().scene).toBe("hoguom");
    useSettings.getState().set("scene", "saigon");
    expect(useSettings.getState().scene).toBe("saigon");
  });
  it("a copy saved before there were two scenes (no scene) comes back as the default, Sài Gòn, the rest as it was saved", () => {
    expect(mergeSettings({ themeMode: "dark", level: 4, veil: 0.3 })).toEqual({ themeMode: "dark", level: 4, veil: 0.3, scene: "saigon", syncedFor: null });
    expect(mergeSettings(undefined)).toEqual({ scene: "saigon", syncedFor: null });
    expect(mergeSettings(null)).toEqual({ scene: "saigon", syncedFor: null });
  });
  it("a saved Hồ Gươm stays (the person chose it), and a value that is not a scene is the default", () => {
    expect(mergeSettings({ scene: "saigon" }).scene).toBe("saigon");
    expect(mergeSettings({ scene: "hoguom" }).scene).toBe("hoguom");
    expect(mergeSettings({ scene: "saigon-tidy" }).scene).toBe("saigon-tidy");
    expect(mergeSettings({ scene: "paris" }).scene).toBe("saigon");
    expect(mergeSettings({ scene: 3 }).scene).toBe("saigon");
    expect(mergeSettings({ scene: null }).scene).toBe("saigon");
  });
  it("still drops the old ambient `sounds` of the preview", () => {
    expect("sounds" in mergeSettings({ sounds: [1, 2, 3, 4], level: 2 })).toBe(false);
  });
  it("is part of what is saved", () => {
    expect(pickSettings(useSettings.getState()).scene).toBe("saigon");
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
    useSettings.getState().replaceFromServer({ scene: "hoguom", veil: 0.4 }, "u1");
    expect(useSettings.getState()).toMatchObject({ scene: "hoguom", veil: 0.4, themeMode: DEFAULT_SETTINGS.themeMode, level: DEFAULT_SETTINGS.level, mobileMotion: true, desktopNotify: true, syncedFor: "u1", remote: true });
    useSettings.getState().replaceFromServer({ scene: "paris" as never }, "u1");
    expect(useSettings.getState().scene).toBe("saigon");
    useSettings.setState({ ...DEFAULT_SETTINGS, syncedFor: null, remote: false });
  });
});

describe("scene names", () => {
  it("lists the three scenes, and tells a name from anything else", () => {
    expect([...SCENE_NAMES]).toEqual(["saigon", "saigon-tidy", "hoguom"]);
    expect(isSceneName("saigon-tidy")).toBe(true);
    expect(sceneOf("saigon-tidy")).toBe("saigon-tidy");
    expect(sceneOf("saigon-new")).toBe("saigon");
    expect(sceneOf("saigon-tidy ")).toBe("saigon");
    expect(isSceneName("hoguom")).toBe(true);
    expect(isSceneName("Hồ Gươm")).toBe(false);
    expect(sceneOf("saigon")).toBe("saigon");
    expect(sceneOf(undefined)).toBe("saigon");
    expect(sceneOf("")).toBe("saigon");
  });
});

describe("the saved copy of the settings is versioned", () => {
  it("a copy saved before version 2 goes back to the default scene once, with the rest of it as saved", () => {
    expect(migrateSettings({ scene: "hoguom", level: 2, veil: 0.3 }, 1)).toMatchObject({ scene: "saigon", level: 2, veil: 0.3 });
    expect(migrateSettings({ scene: "hoguom" }, 0)).toMatchObject({ scene: "saigon" });
  });
  it("from version 2 on a saved scene is the one the person chose, and it stays", () => {
    expect(migrateSettings({ scene: "hoguom", level: 2 }, SETTINGS_VERSION)).toEqual({ scene: "hoguom", level: 2 });
    expect(migrateSettings({ scene: "saigon-tidy", level: 2 }, SETTINGS_VERSION)).toEqual({ scene: "saigon-tidy", level: 2 });
    expect(migrateSettings(undefined, 1)).toBeUndefined();
  });
  it("the boot script does not take a scene from a copy older than version 2 either", async () => {
    const { BOOT_SCRIPT } = await import("@/lib/boot-script");
    expect(BOOT_SCRIPT).toContain(`sv>=${SETTINGS_VERSION}?s.scene:`);
  });
});
