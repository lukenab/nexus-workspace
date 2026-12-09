import { describe, expect, it } from "vitest";
import { DEFAULT_SCENE, isSceneName, sceneOf, SCENE_NAMES } from "@/config/scenes";
import { DEFAULT_SETTINGS, mergeSettings, pickSettings, useSettings } from "@/stores/settings-store";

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
  it("a copy saved before there were two scenes (no scene) comes back as Sài Gòn, the rest as it was saved", () => {
    expect(mergeSettings({ themeMode: "dark", level: 4, veil: 0.3 })).toEqual({ themeMode: "dark", level: 4, veil: 0.3, scene: "saigon" });
    expect(mergeSettings(undefined)).toEqual({ scene: "saigon" });
    expect(mergeSettings(null)).toEqual({ scene: "saigon" });
  });
  it("a saved Hồ Gươm stays, and a value that is not a scene is Sài Gòn", () => {
    expect(mergeSettings({ scene: "hoguom" }).scene).toBe("hoguom");
    expect(mergeSettings({ scene: "paris" }).scene).toBe("saigon");
    expect(mergeSettings({ scene: 3 }).scene).toBe("saigon");
    expect(mergeSettings({ scene: null }).scene).toBe("saigon");
  });
  it("still drops the old ambient `sounds` of the preview", () => {
    expect("sounds" in mergeSettings({ sounds: [1, 2, 3, 4], level: 2 })).toBe(false);
  });
  it("is part of what is saved", () => {
    expect(pickSettings(useSettings.getState()).scene).toBe("saigon");
    expect(Object.keys(pickSettings(useSettings.getState())).sort()).toEqual(Object.keys(DEFAULT_SETTINGS).sort());
  });
});

describe("scene names", () => {
  it("lists the two scenes, and tells a name from anything else", () => {
    expect([...SCENE_NAMES]).toEqual(["saigon", "hoguom"]);
    expect(isSceneName("hoguom")).toBe(true);
    expect(isSceneName("Hồ Gươm")).toBe(false);
    expect(sceneOf("hoguom")).toBe("hoguom");
    expect(sceneOf(undefined)).toBe("saigon");
    expect(sceneOf("")).toBe("saigon");
  });
});
