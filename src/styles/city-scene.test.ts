import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LEVEL_DESCRIPTIONS } from "@/config/motion";

const css = readFileSync(path.join(process.cwd(), "src/styles/city-scene.css"), "utf8").replace(/\r\n/g, "\n");
const duration = (cls: string) => Number(css.split("\n").find((l) => l.startsWith(`.${cls}{animation:`))?.split(" ")[1].replace("s", ""));

describe("the motion of Sài Gòn by level", () => {
  it("no boat sails at levels 0 to 2: the yacht is paused at level 2 as the other boats are, and its wake is not shown", () => {
    expect(css).toContain(".nx-lv0 * { animation-play-state: paused !important; }");
    expect(css).toMatch(/\.nx-lv1 \.sg-yt,[^{]*\.nx-lv2 \.sg-l3 \*\{animation-play-state:paused!important\}/);
    expect(css).toContain(".nx-lv2 .sg-yt{animation-play-state:paused!important}");
    expect(css).toMatch(/\.nx-lv2 \.sg-wake2[^{]*\{display:none\}/);
  });
  it("the yacht still rocks and its flag waves at level 2 (only its sailing is paused)", () => {
    const lv2 = css.split("\n").filter((l) => l.includes(".nx-lv2 ") && l.includes("paused")).join("\n");
    expect(lv2).not.toMatch(/\.nx-lv2 \.sg-bob/);
    expect(lv2).not.toMatch(/\.nx-lv2 \.sg-flag/);
  });
  it("from level 3 the boats sail very slowly: a crossing of the river takes minutes", () => {
    for (const cls of ["sg-yt", "sg-wb"]) expect(duration(cls), cls).toBeGreaterThanOrEqual(180);
  });
  it("the description of level 2 says the boats stay where they are and level 3 says they sail", () => {
    const d = LEVEL_DESCRIPTIONS.saigon;
    expect(d[2]).toContain("không di chuyển");
    expect(d[3]).toContain("trôi rất chậm");
    expect(d[3]).toContain("vệt nước");
    expect(d[4]).toContain("Toàn bộ chuyển động");
  });
});
