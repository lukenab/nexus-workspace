import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_SCENE, SCENE_COOKIE, sceneOf } from "@/config/scenes";

const read = (f: string) => readFileSync(path.join(process.cwd(), f), "utf8");
const login = read("src/styles/login.css");
const switchCss = read("src/styles/scene-switch.css");

describe("the scene of the sign-in screen: the cookie of the browser, else the default", () => {
  it("has the cookie of the app for the name", () => {
    expect(SCENE_COOKIE).toBe("nx-scene");
  });
  it.each([
    ["hoguom", "hoguom"],
    ["saigon", "saigon"],
    ["saigon-tidy", "saigon-tidy"],
    ["saigon-tidy ", DEFAULT_SCENE],
    ["Saigon-Tidy", DEFAULT_SCENE],
    [undefined, DEFAULT_SCENE],
    ["", DEFAULT_SCENE],
    ["paris", DEFAULT_SCENE],
    ["HOGUOM", DEFAULT_SCENE],
    [" saigon", DEFAULT_SCENE],
    ["hoguom;saigon", DEFAULT_SCENE],
    ["%E1%BB%93", DEFAULT_SCENE],
  ])("a cookie of %j gives %s", (cookie, scene) => {
    expect(sceneOf(cookie)).toBe(scene);
  });
  it("a visitor who never chose gets Sài Gòn", () => {
    expect(sceneOf(undefined)).toBe("saigon");
  });
});

describe("the lights of Hồ Gươm come on after the sign-in screen appears", () => {
  it("at night the lamps and the windows start off (--hgGlow 0, --hgWinOp .12), and by day nothing is set", () => {
    expect(login).toMatch(/\[data-theme="dark"\] \.lg-unlit \.nx-scene\[data-scene="hoguom"\] \{ --hgGlow: 0; --hgWinOp: 0\.12; \}/);
    expect(login).not.toMatch(/(^|\n)\.lg-unlit \.nx-scene\[data-scene="hoguom"\]/);
  });
  it("registers the two variables as numbers, so they can be animated, and animates them for 1.2 s like the Sài Gòn lights", () => {
    for (const v of ["--hgGlow", "--hgWinOp"]) {
      const block = new RegExp(`@property ${v} \{([^}]*)\}`).exec(switchCss)?.[1] ?? "";
      expect(block, v).toContain('syntax: "<number>"');
      expect(block, v).toContain("inherits: true");
      expect(block, v).toContain("initial-value: 0");
    }
    expect(switchCss).toMatch(/\.nx-scene\[data-scene="hoguom"\] \{\s*transition:\s*--hgGlow 1\.2s ease,\s*--hgWinOp 1\.2s ease;/);
    expect(read("src/styles/city-scene.css")).toContain("transition: opacity 1.2s ease");
  });
  it("with less motion the lights come on and go off at once, in both scenes", () => {
    const reduce = switchCss.slice(switchCss.indexOf("@media (prefers-reduced-motion: reduce) {\n  .nx-scene[data-scene=\"hoguom\"]"));
    expect(reduce).toContain('.nx-scene[data-scene="hoguom"] {\n    transition: none;');
    expect(reduce).toMatch(/\.nx-day,\s*\.nx-night,\s*\.nx-ov \{\s*transition: none;/);
  });
  it("while light and dark dissolve (<html data-vt>, set by lib/scene-transition.ts) the lights of Hồ Gươm change at once, and the rule comes after the one that animates them", () => {
    const rule = 'html[data-vt] .nx-scene[data-scene="hoguom"] {\n  transition: none;\n}';
    expect(switchCss).toContain(rule);
    expect(switchCss.indexOf(rule)).toBeGreaterThan(switchCss.indexOf("--hgGlow 1.2s ease"));
  });
});

describe("the colour behind the scene while it loads", () => {
  it("is the sky of Hồ Gươm for Hồ Gươm (#dceae2 by day, #1c2b48 at night) and the sky of Sài Gòn for Sài Gòn", () => {
    expect(login).toContain('.lg-root:has(.nx-scene[data-scene="hoguom"]) { --lg-bg: #dceae2; }');
    expect(login).toContain('[data-theme="dark"] .lg-root:has(.nx-scene[data-scene="hoguom"]) { --lg-bg: #1c2b48; }');
    expect(login).toContain('.lg-root:has(.nx-scene[data-scene="saigon"]) { --lg-bg: #b3d4d6; }');
    expect(login).toContain('[data-theme="dark"] .lg-root:has(.nx-scene[data-scene="saigon"]) { --lg-bg: #0e1a30; }');
    expect(login).toContain('.lg-root:has(.nx-scene[data-scene="saigon-tidy"]) { --lg-bg: #b3d4d6; }');
    expect(login).toContain('[data-theme="dark"] .lg-root:has(.nx-scene[data-scene="saigon-tidy"]) { --lg-bg: #0e1a30; }');
  });
  it("a scene that is not the chosen one is hidden whichever of the three is chosen, and the sign-in screen (locked) is never hidden", () => {
    for (const chosen of ["saigon", "saigon-tidy", "hoguom"]) expect(switchCss).toContain(`html[data-scene="${chosen}"] .nx-scene[data-scene]:not([data-scene="${chosen}"]):not([data-scene-locked])`);
  });
  it("the page before the scene is in goes by <html data-scene>, which the boot script sets", () => {
    expect(login).toContain('html[data-scene="hoguom"] .lg-root,');
    expect(login).toContain('html[data-scene="hoguom"][data-theme="dark"] .lg-root');
  });
});
