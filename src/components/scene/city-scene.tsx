import { readFile } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { cacheLife } from "next/cache";
import { SceneLayer } from "@/components/scene/scene-layer";
import { DEFAULT_SCENE, SCENE_COOKIE, SCENE_FILES, sceneOf } from "@/config/scenes";
import type { MotionLevel, SceneName } from "@/types/nexus";

export async function getSceneMarkup(name: SceneName) {
  "use cache";
  cacheLife("max"); // static asset, changes only with a deploy
  return readFile(path.join(process.cwd(), "src/assets/scene", SCENE_FILES[name]), "utf8");
}

/**
 * A scene (Sài Gòn or Hồ Gươm: day and night in one SVG), rendered inline so its stylesheet can animate and recolour what is inside. Motion level / pause state live in <SceneLayer />.
 * `scene` is the one put in the page; the sign-in screen gives the scene of the cookie (or the default) and `locked` (it never takes the setting of the person, which is not known there), the app uses <SceneSlot /> below.
 */
export async function CityScene({ className, fixedLevel, scene = DEFAULT_SCENE, locked = false }: { className?: string; fixedLevel?: MotionLevel; scene?: SceneName; locked?: boolean }) {
  const markup = await getSceneMarkup(scene);
  return (
    <SceneLayer className={className} fixedLevel={fixedLevel} scene={scene} locked={locked}>
      <div className="contents" dangerouslySetInnerHTML={{ __html: markup }} />
    </SceneLayer>
  );
}

/**
 * The scene of the app: the one the cookie names (set by <SceneLayer /> from the person's setting), so Sài Gòn people are never sent Hồ Gươm and the other way round, and the right one is in the
 * page at first paint. It reads the request, so it sits behind a <Suspense> (see the layout): the static shell holds <SceneFallback /> until it arrives.
 */
export async function SceneSlot() {
  const name = sceneOf((await cookies()).get(SCENE_COOKIE)?.value);
  return <CityScene scene={name} />;
}

/** What the static shell holds while the scene streams in: a field of the colours of the sky (styles/scene-switch.css), so the page is never empty. */
export function SceneFallback() {
  return <div aria-hidden="true" className="nx-scene nx-scene-fallback" />;
}
