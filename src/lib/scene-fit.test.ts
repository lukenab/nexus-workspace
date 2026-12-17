import { describe, expect, it } from "vitest";
import { fitScene, SCENE_FIT } from "@/lib/scene-fit";

/** The rule of the fit of Sài Gòn written out on its own: the view rests on the bottom and is raised at most to y 20 (the spire of Landmark 81), the rowing boat stays between y 756 and 846 and 30 units above the bottom of the window (the layer's 16 px of bleed are not on screen). */
function sceneAsItWas(width: number, height: number) {
  const visibleH = (1600 * height) / width;
  const bleed = (16 * 1600) / width;
  let bottom = 900;
  let viewBox = "0 0 1600 900";
  if (visibleH < 900) {
    const top = Math.min(20, 900 - visibleH);
    viewBox = `0 ${top.toFixed(1)} 1600 ${visibleH.toFixed(1)}`;
    bottom = top + visibleH;
  }
  const boatY = Math.min(846, Math.max(756, bottom - bleed - 30));
  return { viewBox, vehicleTransform: `translate(0 ${boatY.toFixed(1)})` };
}

/** The rule of the fit of Sài Gòn (bản mới) written out on its own: the view rests on the bottom and is raised at most to y 50 (the aerial of Landmark 81 is at about 60), the yacht stays between y 760 and 830 and 26 units above the visible bottom. */
function tidyAsItWas(width: number, height: number) {
  const visibleH = (1600 * height) / width;
  let bottom = 900;
  let viewBox = "0 0 1600 900";
  if (visibleH < 900) {
    const top = Math.min(50, 900 - visibleH);
    viewBox = `0 ${top.toFixed(1)} 1600 ${visibleH.toFixed(1)}`;
    bottom = top + visibleH;
  }
  const boatY = Math.min(830, Math.max(760, bottom - 26));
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

describe("Sài Gòn is fitted by its own numbers", () => {
  it.each(WINDOWS)("%s", (_name, w, h) => {
    expect(fitScene("saigon", w, h)).toEqual(sceneAsItWas(w, h));
  });
  it("keeps the spire in view and raises the rowing boat on a wide window", () => {
    expect(fitScene("saigon", 2520, 1080)).toEqual({ viewBox: "0 20.0 1600 685.7", vehicleTransform: "translate(0 756.0)" });
  });
  it.each([[1831, 902], [1920, 937], [1800, 900], [1920, 1000]])("a window of %i×%i (the layer is 32 px larger): the hull of the rowing boat (16 below its point) is inside the window", (w, h) => {
    const { viewBox, vehicleTransform } = fitScene("saigon", w + 32, h + 32);
    const [, top, , height] = viewBox.split(" ").map(Number);
    const windowBottom = top + height - (16 * 1600) / (w + 32);
    expect(parseFloat(vehicleTransform.split(" ")[1]) + 16).toBeLessThanOrEqual(windowBottom - 10);
  });
});

describe("Sài Gòn (bản mới) is fitted by its own numbers", () => {
  it.each(WINDOWS)("%s", (_name, w, h) => {
    expect(fitScene("saigon-tidy", w, h)).toEqual(tidyAsItWas(w, h));
  });
  it("keeps the aerial of Landmark 81 in view on a wide window, and the yacht never goes above the water line (760)", () => {
    expect(fitScene("saigon-tidy", 2520, 1080)).toEqual({ viewBox: "0 50.0 1600 685.7", vehicleTransform: "translate(0 760.0)" });
  });
  it("on a very wide window (2560×900) the view stops at y 50, above the aerial (60), and the yacht is still on the water", () => {
    const { viewBox, vehicleTransform } = fitScene("saigon-tidy", 2560, 900);
    const top = Number(viewBox.split(" ")[1]);
    const boat = parseFloat(vehicleTransform.split(" ")[1]);
    expect(top).toBeLessThanOrEqual(60);
    expect(boat).toBeGreaterThanOrEqual(760);
  });
});

describe("Hồ Gươm", () => {
  it("shows the whole scene at 16:9, with the dragon boat where it was drawn", () => {
    expect(fitScene("hoguom", 1920, 1080)).toEqual({ viewBox: "0 0 1600 900", vehicleTransform: "translate(0 788.0) scale(.6)" });
  });
  it("keeps the top of the scene, where the branches hang from, in view on a window a little wider than 16:9: the water is cropped, not the sky", () => {
    // 1600 × 880: 20 units are missing, and they come off the bottom
    const fit = fitScene("hoguom", 1600, 880);
    expect(fit.viewBox).toBe("0 0.0 1600 880.0");
    expect(fit.vehicleTransform).toBe("translate(0 788.0) scale(.6)");
    // a layer of 1904 × 932 (a window of 1872 × 900, a laptop with its browser bars): 783 units fit, the top 0 is kept, and the boat is raised to stay in the part of the layer that is on screen
    // (the layer is 16 px larger than the window on each side: about 13 units at the bottom are out of sight, and the hull reaches about 9 below the point the boat sits on)
    const wide = fitScene("hoguom", 1904, 932);
    expect(wide.viewBox).toBe("0 0.0 1600 783.2");
    expect(wide.vehicleTransform).toBe("translate(0 755.7) scale(.6)");
  });
  it("on a very wide window moves the view down only as far as the boat needs (21:9: by 38 units), so little of the top is cropped, and the boat is raised to y = 700 to stay in", () => {
    const fit = fitScene("hoguom", 2520, 1080);
    expect(fit.viewBox).toBe("0 38.4 1600 685.7");
    expect(fit.vehicleTransform).toBe("translate(0 700.0) scale(.6)");
    const [, y, , h] = fit.viewBox.split(" ").map(Number);
    expect(222).toBeGreaterThan(y); // the glass tower top is in the view
    expect(y + h - (16 * 1600) / 2520).toBeGreaterThanOrEqual(709); // the hull of the boat (700 + about 9) is above the bottom that is on screen
  });
  it("never moves the view down past the tops of the towers (y = 210), even where the boat then no longer fits (32:9)", () => {
    const fit = fitScene("hoguom", 3840, 1080);
    expect(fit.viewBox).toBe("0 210.0 1600 450.0");
    expect(fit.vehicleTransform).toBe("translate(0 700.0) scale(.6)");
  });
  it("at 4:3 and 3:4 (taller than 16:9) keeps the whole 1600 × 900 view: the slice crops the sides and leaves no empty strip above or below", () => {
    expect(fitScene("hoguom", 1024, 768).viewBox).toBe("0 0 1600 900");
    expect(fitScene("hoguom", 768, 1024).viewBox).toBe("0 0 1600 900");
    expect(fitScene("hoguom", 1440, 900).viewBox).toBe("0 0 1600 900");
  });
  it("crops the top by less than 40 units for any window up to 21:9, and the hull of the boat (about 9 units below the point it sits on) is in the part of the view that is on screen", () => {
    for (const [, w, h] of WINDOWS) {
      const visibleH = (1600 * h) / w;
      if (visibleH < 685) continue; // wider than 21:9
      const fit = fitScene("hoguom", w, h);
      const [, top, , vh] = fit.viewBox.split(" ").map(Number);
      const y = Number(/translate\(0 ([\d.]+)\)/.exec(fit.vehicleTransform)![1]);
      expect(top, `${w}x${h}`).toBeLessThan(40);
      expect(y, `${w}x${h}`).toBeLessThanOrEqual(788);
      expect(y, `${w}x${h}`).toBeGreaterThanOrEqual(700);
      expect(y + 9, `${w}x${h}`).toBeLessThanOrEqual(top + vh - (16 * 1600) / w + 0.05);
    }
  });
});

describe("a window with no size", () => {
  it("is left as the scene was drawn", () => {
    expect(fitScene("saigon", 0, 0).viewBox).toBe("0 0 1600 900");
    expect(fitScene("saigon-tidy", 0, 0).viewBox).toBe("0 0 1600 900");
    expect(fitScene("hoguom", 0, 600).viewBox).toBe("0 0 1600 900");
  });
  it("each scene names the group of its boat", () => {
    expect(SCENE_FIT.saigon.vehicle).toBe("g.nx-veh3");
    expect(SCENE_FIT["saigon-tidy"].vehicle).toBe("g.nx-veh3");
    expect(SCENE_FIT.hoguom.vehicle).toBe("g.nx-veh-hg");
  });
});
