import { readFile } from "node:fs/promises";
import path from "node:path";
import { SCENE_FILES, isSceneName } from "@/config/scenes";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";

/**
 * The SVG of a scene as it is, for the browser to put inline when the person chooses it in Cài đặt (the page itself only ever holds the scene the person already has).
 * A file of the app, not the person's data; it still needs a session like every route. The browser may keep it for an hour and show the kept one for a day while it checks.
 */
export function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  return apiRoute(req, {}, async () => {
    const { name } = await params;
    if (!isSceneName(name)) throw new ApiError("not_found");
    const svg = await readFile(path.join(process.cwd(), "src/assets/scene", SCENE_FILES[name]), "utf8");
    return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "private, max-age=3600, stale-while-revalidate=86400" } });
  });
}
