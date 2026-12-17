import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LEVEL_DESCRIPTIONS } from "@/config/motion";

const read = (f: string) => readFileSync(path.join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const city = read("src/styles/city-scene.css"); // the rules both Sài Gòn scenes share, and the ones of the old one
const tidy = read("src/styles/saigon-tidy-scene.css");

/** What every rule of a scene begins with: the layer of that scene (the page sets `data-scene` on it for every scene). */
const scope = (scene: string) => `.nx-scene[data-scene="${scene}"]`;
const duration = (css: string, scene: string, cls: string) =>
  Number(css.split("\n").find((l) => l.startsWith(`${scope(scene)} .${cls}{animation:`))?.split(" ")[2].replace("s", ""));

/** The rules of a stylesheet (comments and the body of @keyframes taken out): every selector of every rule, one string each. @media blocks are opened, their rules count. */
function selectors(css: string): string[] {
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const noKeyframes = noComments.replace(/@keyframes [\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  return [...noKeyframes.matchAll(/([^{};]+)\{[^{}]*\}/g)].flatMap((m) => m[1].split(",").map((x) => x.trim())).filter((x) => x && !x.startsWith("@"));
}
const keyframeNames = (css: string) => [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]);
const undark = (sel: string) => sel.replace('[data-theme="dark"] ', "");

/** What city-scene.css holds for everybody (the box, day and night, the levels and the pause that stop everything, the phone rule, reduced motion): the only rules of it that are not scoped. */
const SHARED = new Set([".nx-scene", ".nx-scene-svg", ".nx-day", ".nx-night", ".nx-ov", ".nx-lv0 *", ".nx-scene.nx-paused *", ".nx-scene.nx-mobile-still *", ".nx-scene *"]);

describe("each Sài Gòn scene has its own rules, scoped to its layer", () => {
  it("in city-scene.css every rule is either one both scenes share (the box, day and night, the stop of level 0, the pause, the phone and reduced-motion rules) or begins with data-scene=saigon: no rule of the old scene is left unscoped", () => {
    const list = selectors(city);
    const scoped = list.filter((x) => !SHARED.has(undark(x)));
    expect(scoped.length).toBeGreaterThan(25);
    for (const x of scoped) expect(x, x).toMatch(/^\.nx-scene\[data-scene="saigon"\]/);
    // the old scene's own parts are all among the scoped ones
    for (const part of [".nx-d1", ".nx-tw", ".nx-rp", ".nx-bob", ".nx-sp", ".nx-b1", ".nx-led", ".nx-wk", ".nx-veh", ".nx-veh3", ".nx-yc"]) {
      expect(list.filter((x) => x.includes(part + " ") || x.endsWith(part)).every((x) => x.startsWith('.nx-scene[data-scene="saigon"]')), part).toBe(true);
    }
  });
  it("in saigon-tidy-scene.css every rule begins with data-scene=saigon-tidy", () => {
    const list = selectors(tidy);
    expect(list.length).toBeGreaterThan(20);
    for (const x of list) expect(undark(x), x).toMatch(/^\.nx-scene\[data-scene="saigon-tidy"\]/);
  });
  it("a keyframes name has one content: the new scene's are sgt-*, the old scene's are nx-*, and nothing is defined in both (nx-dl, which the new scene uses, is only in city-scene.css)", () => {
    const a = keyframeNames(city);
    const b = keyframeNames(tidy);
    expect(a).toEqual(["nx-dr", "nx-dl", "nx-tw", "nx-rp", "nx-led", "nx-bob", "nx-yd", "nx-yx", "nx-oar", "nx-rwr", "nx-arm", "nx-rpl"]);
    expect(b.length).toBeGreaterThan(10);
    for (const n of b) expect(n.startsWith("sgt-"), n).toBe(true);
    for (const n of a) expect(b, n).not.toContain(n);
    expect(tidy).toContain("animation:nx-dl ");
  });
  it("what the scenes share stays in city-scene.css, unscoped, and the new scene's file holds none of it", () => {
    expect(city).toContain(".nx-scene { position: absolute;");
    expect(city).toContain(".nx-day   { opacity: 1; transition: opacity 1.2s ease; }");
    expect(city).toContain(".nx-lv0 * { animation-play-state: paused !important; }");
    expect(city).toContain(".nx-scene.nx-paused * { animation-play-state: paused !important; }");
    expect(city).toContain(".nx-scene.nx-mobile-still * { animation-play-state: paused !important; }");
    expect(city).toContain(".nx-scene * { animation: none !important; }");
    expect(tidy).not.toContain(".nx-lv0 * {");
    expect(tidy).not.toContain(".nx-day");
  });
});

describe("the motion of Sài Gòn (the old scene) by level", () => {
  const A = scope("saigon");
  const rule = (sel: string) => city.split("\n").find((l) => l.includes(sel)) ?? "";
  it("level 1 stands the rocking yacht, the ripples, the rowing boat and the LED text still; level 2 the rowing boat and the LED text; level 3 the LED text", () => {
    const block = city.slice(city.indexOf(`${A}.nx-lv1 .nx-bob`), city.indexOf("animation-play-state: paused !important; }", city.indexOf(`${A}.nx-lv1 .nx-bob`)));
    for (const sel of [`${A}.nx-lv1 .nx-bob`, `${A}.nx-lv1 .nx-rp`, `${A}.nx-lv1 .nx-sp`, `${A}.nx-lv1 .nx-led`, `${A}.nx-lv2 .nx-sp`, `${A}.nx-lv2 .nx-led`, `${A}.nx-lv3 .nx-led`]) expect(block, sel).toContain(sel);
    expect(block).not.toContain(`${A}.nx-lv2 .nx-bob`);
    expect(block).not.toContain(`${A}.nx-lv3 .nx-sp`);
  });
  it("the e-scooters are hidden below level 4 and the yacht below level 3, and the wake is shown from level 3", () => {
    const hide = city.slice(city.indexOf(`${A}.nx-lv0 .nx-veh,`), city.indexOf("{ display: none; }", city.indexOf(`${A}.nx-lv0 .nx-veh,`)));
    for (const lv of [0, 1, 2, 3]) expect(hide).toContain(`${A}.nx-lv${lv} .nx-veh,`.replace(/,$/, ""));
    for (const lv of [0, 1, 2]) expect(hide).toContain(`${A}.nx-lv${lv} .nx-veh3`);
    expect(hide).not.toContain(`${A}.nx-lv3 .nx-veh3`);
    expect(city).toContain(`${A} .nx-wk { display: none; }`);
    expect(rule(".nx-lv3 .nx-wk")).toContain(`${A}.nx-lv4 .nx-wk { display: inline; }`);
  });
  it("the yacht drifts to and fro at level 3 (45 s) and cruises across the river at level 4 (160 s)", () => {
    expect(city).toContain(`${A}.nx-lv3 .nx-yc { animation: nx-yd 45s ease-in-out infinite alternate; }`);
    expect(city).toContain(`${A}.nx-lv4 .nx-yc { animation: nx-yx 160s linear -110s infinite; }`);
  });
  it("keeps its clouds, its rowing boat (600 s) and its e-scooters, as it was", () => {
    expect(city).toContain(`${A} .nx-d1 { animation: nx-dr 95s linear infinite; }`);
    expect(city).toContain(`${A} .nx-sp { animation: nx-dl 600s linear -200s infinite; }`);
    expect(city).toContain(`${A} .nx-b1 { animation: nx-dr 95s linear -20s infinite; }`);
  });
  it("the rower rows with an oar, leans and swings an arm, and a ripple follows the blade; below level 3 all of it stands still with the boat", () => {
    expect(city).toContain(`${A} .nx-oar { transform-box: view-box; transform-origin: 62px -8px; animation: nx-oar 1.5s ease-in-out infinite alternate; }`);
    expect(city).toContain(`${A} .nx-rwr { transform-box: view-box; transform-origin: 84px -1px; animation: nx-rwr 1.5s ease-in-out infinite alternate; }`);
    expect(city).toContain(`${A} .nx-arm { transform-box: view-box; transform-origin: 83px -24px; animation: nx-arm 1.5s ease-in-out infinite alternate; }`);
    expect(city).toContain(`${A} .nx-rpl { transform-box: fill-box; transform-origin: 50% 50%; animation: nx-rpl 3s ease-out infinite; }`);
    const block = city.slice(city.indexOf(`${A}.nx-lv1 .nx-bob`), city.indexOf("animation-play-state: paused !important; }", city.indexOf(`${A}.nx-lv1 .nx-bob`)));
    for (const lv of [1, 2]) for (const c of ["oar", "rwr", "arm", "rpl"]) expect(block, `${lv} ${c}`).toContain(`${A}.nx-lv${lv} .nx-${c}`);
    for (const c of ["oar", "rwr", "arm", "rpl"]) expect(block).not.toContain(`.nx-lv3 .nx-${c}`);
    expect(tidy).not.toMatch(/nx-(oar|rwr|arm|rpl)/);
  });
  it("on a phone that stands still the yacht's cruise, the vehicles and the wake are gone, for this scene only", () => {
    expect(city).toContain(`${A}.nx-mobile-still .nx-yc { animation: none !important; }`);
    expect(city).toContain(`${A}.nx-mobile-still .nx-wk { display: none; }`);
  });
  it("the descriptions of the levels are the ones it always had", () => {
    const d = LEVEL_DESCRIPTIONS.saigon;
    expect(d[0]).toBe("Cảnh đứng yên hoàn toàn.");
    expect(d[3]).toBe("Thêm ghe chèo qua sông.");
    expect(d[4]).toBe("Thêm xe máy và bảng LED chạy chữ khi trời tối.");
  });
});

describe("the motion of Sài Gòn (bản mới) by level", () => {
  const A = scope("saigon-tidy");
  it("no boat sails at levels 0 to 2: the yacht is paused at level 2, and its wake is not shown", () => {
    expect(tidy).toContain(`${A}.nx-lv2 .sg-yt{animation-play-state:paused!important}`);
    expect(tidy).toContain(`${A}.nx-lv2 .sg-wake3`);
    expect(tidy).toContain(`${A}.nx-lv2 .sg-wake2`);
  });
  it("the yacht still rocks and its flag waves at level 2 (only its sailing is paused)", () => {
    const lv2 = tidy.split("\n").filter((l) => l.includes(`${A}.nx-lv2 `) && l.includes("paused")).join("\n");
    expect(lv2).not.toContain(`${A}.nx-lv2 .sg-bob`);
    expect(lv2).not.toContain(`${A}.nx-lv2 .sg-flag`);
  });
  it("from level 3 the boats sail very slowly: a crossing of the river takes minutes; the clouds go round in 200 s; it has no barge, restaurant boat or bird", () => {
    for (const cls of ["sg-yt", "sg-wb"]) expect(duration(tidy, "saigon-tidy", cls), cls).toBeGreaterThanOrEqual(180);
    expect(tidy).toContain(`${A} .sg-cl{animation:sgt-cl 200s linear infinite}`);
    for (const gone of ["sg-barge", "sg-sb", "sg-bird", "sg-flap"]) expect(tidy).not.toContain(gone);
  });
  it("the description of level 2 says the boats stay where they are and level 3 says they sail, with the wake", () => {
    const d = LEVEL_DESCRIPTIONS["saigon-tidy"];
    expect(d[2]).toContain("không di chuyển");
    expect(d[3]).toContain("trôi rất chậm");
    expect(d[3]).toContain("vệt nước");
    expect(d[4]).toContain("Toàn bộ chuyển động");
  });
});
