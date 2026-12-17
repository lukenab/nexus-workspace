/**
 * Makes the pictures of the scenes that Cài đặt → Giao diện → Cảnh nền shows (public/scenes/<scene>-<day|night>.webp, 640×360) from the real scenes, and
 * writes public/scenes/thumbs.json with a fingerprint of what each was made from (src/lib/scene-thumbs.test.ts fails when a scene changes and these are not made again).
 *
 *   PLAYWRIGHT_CORE=<path to playwright-core> CHROME_PATH=<path to chrome> node scripts/scene-thumbs.mjs
 *
 * playwright-core and Chrome are not dependencies of the app: this runs by hand, only when a scene changes. `sharp` comes with Next.js.
 * The scenes are drawn as the app draws them (the SVG inline, its stylesheet, level 3 with the animation stopped, so the boat and the people are there), on a 960×540 field.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = process.cwd();
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const sharp = require("sharp");

/** What each scene is made of: its drawing and its stylesheet. Keep in step with `SCENE_SOURCES` in src/lib/scene-thumbs.ts. */
const SOURCES = {
  saigon: ["src/assets/scene/city-scene.svg", "src/styles/city-scene.css"],
  "saigon-tidy": ["src/assets/scene/saigon-tidy-scene.svg", "src/styles/city-scene.css", "src/styles/saigon-tidy-scene.css"],
  hoguom: ["src/assets/scene/hoguom-scene.svg", "src/styles/hoguom-scene.css"],
};
// line endings do not count: a checkout on Windows (CRLF) and CI (LF) must give the same fingerprint
const read = (f) => readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n");
const fingerprint = (scene) => createHash("sha1").update(SOURCES[scene].map(read).join("\n--\n")).digest("hex");

const out = path.join(root, "public/scenes");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const manifest = {};
for (const scene of Object.keys(SOURCES)) {
  const [svg, ...styles] = SOURCES[scene].map(read);
  const css = styles.join("\n");
  manifest[scene] = fingerprint(scene);
  for (const theme of ["day", "night"]) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
    const html = `<!doctype html><html data-theme="${theme === "night" ? "dark" : "light"}"><head><meta charset="utf-8"><style>${css}
html,body{margin:0;height:100%;overflow:hidden;background:#000}*{transition:none!important}
.nx-scene{position:absolute!important;inset:0!important;width:960px;height:540px}</style></head>
<body><div class="nx-scene nx-lv3 nx-paused" data-scene="${scene}">${svg}</div></body></html>`;
    await page.setContent(html, { waitUntil: "load" });
    await page.waitForTimeout(300);
    const png = await page.screenshot({ type: "png" });
    await sharp(png).resize(640, 360).webp({ quality: 80, effort: 6 }).toFile(path.join(out, `${scene}-${theme}.webp`));
    await page.close();
  }
}
await browser.close();
writeFileSync(path.join(out, "thumbs.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log("made", Object.keys(manifest).length * 2, "pictures in public/scenes");
