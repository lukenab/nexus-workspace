import { describe, expect, it } from "vitest";
import { fitScene, SCENE_FIT } from "@/lib/scene-fit";

/** What `SceneLayer` did before there were two scenes, kept here as it was: Sài Gòn must still come out the same. */
function sceneAsItWas(width: number, height: number) {
  const visibleH = (1600 * height) / width;
  let bottom = 900;
  let viewBox = "0 0 1600 900";
  if (visibleH < 900) {
    const top = Math.min(20, 900 - visibleH);
    viewBox = `0 ${top.toFixed(1)} 1600 ${visibleH.toFixed(1)}`;
    bottom = top + visibleH;
  }
  const boatY = Math.min(846, Math.max(786, bottom - 26));
  return { viewBox, vehicleTransform: `translate(0 ${boatY.toFixed(1)})` };
}

// width × height of the windows: 16:9, 21:9, 32:9, 16:10, 4:3, 3:4 (a tall window)
const WINDOWS: [string, number, number][] = [
  ["16:9", 1600, 900],
  ["16:9 at full HD", 1920, 1080],
  ["21:9", 2520, 1080],
  ["32:9", 3840, 1080],
  ["16:10", 1440, 900],
  ["4:3", 1024, 768],
  ["3:4", 768, 1024],
];

describe("Sài Gòn is fitted as before", () => {
  it.each(WINDOWS)("%s", (_name, w, h) => {
    expect(fitScene("saigon", w, h)).toEqual(sceneAsItWas(w, h));
  });
  it("keeps the spire in view and raises the rowing boat on a wide window", () => {
    expect(fitScene("saigon", 2520, 1080)).toEqual({ viewBox: "0 20.0 1600 685.7", vehicleTransform: "translate(0 786.0)" });
  });
});

describe("Hồ Gươm", () => {
  it("shows the whole scene at 16:9, with the dragon boat where it was drawn", () => {
    expect(fitScene("hoguom", 1920, 1080)).toEqual({ viewBox: "0 0 1600 900", vehicleTransform: "translate(0 788.0) scale(.6)" });
  });
  it("at 21:9 moves the view down to y = 210 (the glass tower stays) and still has the dragon boat in it", () => {
    const fit = fitScene("hoguom", 2520, 1080);
    expect(fit.viewBox).toBe("0 210.0 1600 685.7");
    expect(fit.vehicleTransform).toBe("translate(0 788.0) scale(.6)");
    // the glass tower top (y ≈ 222) is inside the view and so is the boat
    const [, y, , h] = fit.viewBox.split(" ").map(Number);
    expect(222).toBeGreaterThan(y);
    expect(788).toBeLessThan(y + h);
  });
  it("on a very wide window raises the boat, never above y = 700, and keeps its scale", () => {
    const fit = fitScene("hoguom", 3840, 1080);
    expect(fit.viewBox).toBe("0 210.0 1600 450.0");
    expect(fit.vehicleTransform).toBe("translate(0 700.0) scale(.6)");
  });
  it("a little wider than 16:9 (1600 × 880) takes the view down by 20 and the boat stays where it was drawn, because the bottom still has room", () => {
    const fit = fitScene("hoguom", 1600, 880);
    expect(fit.viewBox).toBe("0 20.0 1600 880.0");
    expect(fit.vehicleTransform).toBe("translate(0 788.0) scale(.6)");
  });
  it("at 16:10 (taller than 16:9) the whole scene is kept", () => {
    expect(fitScene("hoguom", 1440, 900).viewBox).toBe("0 0 1600 900");
  });
  it("at 4:3 and 3:4 (taller than 16:9) keeps the whole 1600 × 900 view: the slice crops the sides and leaves no empty strip above or below", () => {
    expect(fitScene("hoguom", 1024, 768).viewBox).toBe("0 0 1600 900");
    expect(fitScene("hoguom", 768, 1024).viewBox).toBe("0 0 1600 900");
  });
  it("never puts the boat's hull outside the visible bottom, for any window", () => {
    for (const [, w, h] of WINDOWS) {
      const fit = fitScene("hoguom", w, h);
      const [, top, , vh] = fit.viewBox.split(" ").map(Number);
      const y = Number(/translate\(0 ([\d.]+)\)/.exec(fit.vehicleTransform)![1]);
      expect(y).toBeLessThanOrEqual(788);
      expect(y).toBeGreaterThanOrEqual(700);
      if (y > 700) expect(y).toBeLessThanOrEqual(top + vh - 14 + 0.05);
    }
  });
});

describe("a window with no size", () => {
  it("is left as the scene was drawn", () => {
    expect(fitScene("saigon", 0, 0).viewBox).toBe("0 0 1600 900");
    expect(fitScene("hoguom", 0, 600).viewBox).toBe("0 0 1600 900");
  });
  it("each scene names the group of its boat", () => {
    expect(SCENE_FIT.saigon.vehicle).toBe("g.nx-veh3");
    expect(SCENE_FIT.hoguom.vehicle).toBe("g.nx-veh-hg");
  });
});
