import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import { SceneLayer } from "@/components/scene/scene-layer";
import type { MotionLevel } from "@/types/nexus";

const SCENE_FILE = path.join(process.cwd(), "src/assets/scene/city-scene.svg");

async function getSceneMarkup() {
  "use cache";
  cacheLife("max"); // static asset, changes only with a deploy
  return readFile(SCENE_FILE, "utf8");
}

/**
 * Saigon skyline (day + night in one SVG), rendered inline so city-scene.css can
 * animate its classes. Motion level / pause state live in <SceneLayer />.
 */
export async function CityScene({ className, fixedLevel }: { className?: string; fixedLevel?: MotionLevel }) {
  const markup = await getSceneMarkup();
  return (
    <SceneLayer className={className} fixedLevel={fixedLevel}>
      <div className="contents" dangerouslySetInnerHTML={{ __html: markup }} />
    </SceneLayer>
  );
}
