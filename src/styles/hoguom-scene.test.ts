import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(process.cwd(), "src/styles/hoguom-scene.css"), "utf8");
const svg = readFileSync(path.join(process.cwd(), "src/assets/scene/hoguom-scene.svg"), "utf8");

/** The text of the block that starts at `open` (the `{` of a rule), matched to its closing `}`. */
function block(text: string, open: number): string {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    if (text[i] === "}" && --depth === 0) return text.slice(open + 1, i);
  }
  return "";
}

describe("the Hồ Gươm scene stays light on the browser", () => {
  const keyframes = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)].map((m) => ({ name: m[1], body: block(css, m.index! + m[0].length - 1) }));

  it("has the keyframes of its motion", () => {
    expect(keyframes.length).toBeGreaterThanOrEqual(15);
    expect(keyframes.every((k) => k.name.startsWith("hg-"))).toBe(true);
  });
  it("animates only transform and opacity, so nothing is laid out or painted again while it moves", () => {
    for (const k of keyframes) {
      const props = new Set([...k.body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]));
      expect([...props].filter((p) => p !== "transform" && p !== "opacity"), k.name).toEqual([]);
    }
  });
  it("does not animate a blur or a filter", () => {
    expect(css).not.toMatch(/filter\s*:|blur\(/);
  });
});

describe("the colours", () => {
  const day = css.match(/\.nx-scene\[data-scene="hoguom"\]\{([^}]*)\}/)![1];
  const night = css.match(/\[data-theme="dark"\] \.nx-scene\[data-scene="hoguom"\]\{([^}]*)\}/)![1];
  const names = (t: string) => new Set([...t.matchAll(/(--hg\w+):/g)].map((m) => m[1]));

  it("night is set by <html data-theme> like the rest of the app, not by a `.dark` class that this repo does not use", () => {
    expect(css).not.toMatch(/\.dark\s/);
    expect(night.length).toBeGreaterThan(1000);
  });
  it("day and night define the same colours", () => {
    expect([...names(day)].sort()).toEqual([...names(night)].sort());
  });
  it("the air over the far bank (--hgDepth) is weaker at night (0.14) than by day (0.2), so the lamps and windows stay clear", () => {
    expect(day).toContain("--hgDepth:0.2;");
    expect(night).toContain("--hgDepth:0.14;");
    expect(svg).toContain("var(--hgDepth)");
  });
  it("the stone of the city hall (--hgUbS, --hgUbSD) is pale grey by day and blue-grey at night", () => {
    expect(day).toContain("--hgUbS:#d6d3cc;");
    expect(day).toContain("--hgUbSD:#a9a59c;");
    expect(night).toContain("--hgUbS:#4a5266;");
    expect(night).toContain("--hgUbSD:#323a4c;");
  });
  it("the Cathedral is grey stone by day and blue-grey at night, and only its lit windows are yellow: --hgChurchL is #6f7a7a by day (the same as the dark windows) and #ffcf7e at night", () => {
    for (const v of ["--hgChurch:#a9b0ae;", "--hgChurchS:#8e9795;", "--hgChurchD:#6f7a7a;", "--hgChurchL:#6f7a7a;"]) expect(day, v).toContain(v);
    for (const v of ["--hgChurch:#2e3a52;", "--hgChurchS:#232d42;", "--hgChurchD:#1c2236;", "--hgChurchL:#ffcf7e;"]) expect(night, v).toContain(v);
    expect(svg).toContain("var(--hgChurchL)");
  });
  it("every colour the svg uses is defined for day and for night", () => {
    const used = new Set([...svg.matchAll(/var\((--hg\w+)\)/g)].map((m) => m[1]));
    expect(used.size).toBeGreaterThan(100);
    const missing = [...used].filter((v) => !names(day).has(v) || !names(night).has(v));
    expect(missing).toEqual([]);
  });
});

describe("the motion rules", () => {
  it("the stand-still rule for phones is only for phones (the same query as city-scene.css), not for every screen", () => {
    const before = css.split("@media (max-width:767px)")[0];
    expect(before).not.toMatch(/\.nx-mobile-still/);
    expect(css).toMatch(/@media \(max-width:767px\),\(hover:none\) and \(pointer:coarse\) and \(max-width:1023px\)\{\.nx-scene\.nx-mobile-still \.hg-a\{animation-play-state:paused!important\}/);
  });
  it("the dragon boat, storks, walkers and riders (.hg-l3) are shown only while they move: hidden below level 3, and on a phone that stands still", () => {
    expect(css).toContain(".nx-lv0 .hg-l3,.nx-lv1 .hg-l3,.nx-lv2 .hg-l3{display:none}");
    expect(css).toContain(".nx-scene.nx-mobile-still .hg-l3{display:none}");
    // the rule for a hidden tab must not hide them: a tab that comes back shows the same scene
    expect(css).not.toMatch(/\.nx-paused[^{]*\.hg-l3/);
  });
  it("a hidden tab, the levels 0 to 3 for the leaves, and the system's reduce motion are handled", () => {
    expect(css).toContain(".nx-paused .hg-a{animation-play-state:paused!important}");
    expect(css).toContain(".nx-lv0 .hg-l4,.nx-lv1 .hg-l4,.nx-lv2 .hg-l4,.nx-lv3 .hg-l4{display:none}");
    expect(css).toMatch(/@media \(prefers-reduced-motion:reduce\)\{\.nx-scene \.hg-a\{animation:none!important\}\}/);
  });
  it("the svg keeps the names the stylesheet and the fit rely on", () => {
    expect(svg).toContain('class="nx-veh-hg"');
    expect(svg).toContain('transform="translate(0 788) scale(.6)"');
    expect(svg).toContain('id="hgSky"');
    expect(svg).not.toMatch(/<script|<foreignObject|<image|<filter/);
  });
});
