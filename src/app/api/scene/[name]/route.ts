import { readFile } from "node:fs/promises";
import path from "node:path";
import { SCENE_FILES, isSceneName } from "@/config/scenes";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";

/**
 * The SVG of a scene as it is, for the browser to put inline when the person chooses it in Cài đặt (the page itself only ever holds the scene the person already has).
 * A file of the app, not the person's data; it still goes through `apiRoute` (a session, the limits, the same errors), which also makes the answer "no-store": it is asked for only when the person
 * chooses a scene (the page already holds the scene they had), and `lib/scene-client.ts` keeps what it got for as long as the page lives.
 */
export function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  return apiRoute(req, {}, async () => {
    const { name } = await params;
    if (!isSceneName(name)) throw new ApiError("not_found");
    const svg = await readFile(path.join(process.cwd(), "src/assets/scene", SCENE_FILES[name]), "utf8");
    return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8" } });
  });
}
