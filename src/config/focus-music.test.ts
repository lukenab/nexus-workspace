import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FOCUS_SPOTIFY, FOCUS_TRACKS } from "@/config/focus-music";

describe("the focus music tracks", () => {
  it("each has its own id, a title and a file in public/music that exists", () => {
    const ids = FOCUS_TRACKS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(FOCUS_SPOTIFY);
    for (const track of FOCUS_TRACKS) {
      expect(track.title.trim()).not.toBe("");
      expect(track.src).toMatch(/^\/music\/[^/]+\.(mp3|ogg|m4a|wav)$/i);
      expect(fs.existsSync(path.join(process.cwd(), "public", track.src)), `${track.src} is missing from public/music`).toBe(true);
    }
  });
});
