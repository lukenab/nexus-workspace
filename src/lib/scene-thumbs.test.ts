import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SCENE_NAMES, sceneThumb } from "@/config/scenes";
import { SCENE_SOURCES } from "@/lib/scene-thumbs";

const root = process.cwd();
const fingerprint = (scene: keyof typeof SCENE_SOURCES) =>
  createHash("sha1")
    .update(SCENE_SOURCES[scene].map((f) => readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n")).join("\n--\n"))
    .digest("hex");
const manifest = JSON.parse(readFileSync(path.join(root, "public/scenes/thumbs.json"), "utf8")) as Record<string, string>;

describe("the pictures of the scenes in Cài đặt", () => {
  it("have a name in /scenes for each scene, by day and by night", () => {
    expect(sceneThumb("hoguom", false)).toBe("/scenes/hoguom-day.webp");
    expect(sceneThumb("saigon", true)).toBe("/scenes/saigon-night.webp");
    expect(sceneThumb("saigon-tidy", false)).toBe("/scenes/saigon-tidy-day.webp");
  });
  it("exist, are real WebP files, and are small", () => {
    for (const scene of SCENE_NAMES) {
      for (const night of [false, true]) {
        const file = path.join(root, "public", sceneThumb(scene, night));
        const bytes = readFileSync(file);
        expect(bytes.subarray(0, 4).toString("ascii"), file).toBe("RIFF");
        expect(bytes.subarray(8, 12).toString("ascii"), file).toBe("WEBP");
        expect(statSync(file).size, file).toBeLessThan(60_000);
      }
    }
  });
  it("were made from the scenes as they are now: a scene that changed needs `node scripts/scene-thumbs.mjs` (see the head of that file)", () => {
    for (const scene of SCENE_NAMES) expect(manifest[scene], `the picture of ${scene} is out of date`).toBe(fingerprint(scene));
  });
});
