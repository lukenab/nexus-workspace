import { SCENE_COOKIE, SCENE_NAMES } from "@/config/scenes";
import type { SceneName } from "@/types/nexus";

/**
 * The browser's side of choosing a scene. The page arrives with the scene the cookie names (components/scene/city-scene.tsx); when the person chooses another
 * (Cài đặt → Giao diện → Cảnh nền), or the cookie was missing, the markup of the other one is fetched here, once, and put in place of the first.
 * What was fetched is kept (`peekSceneMarkup`), so a scene that was loaded ahead (`preloadScenes`) can be put in the page in the same render as the choice: that is what lets the
 * change be one dissolve (lib/scene-transition.ts) with nothing to wait for.
 */

const loading = new Map<SceneName, Promise<string>>();
const loaded = new Map<SceneName, string>();

/** The SVG of a scene as text, to be put inline. Asked for once per scene while the page lives (the browser keeps the file too); a failure is forgotten so the next choice tries again. */
export function loadSceneMarkup(name: SceneName): Promise<string> {
  let p = loading.get(name);
  if (!p) {
    p = fetch(`/api/scene/${name}`, { credentials: "same-origin" })
      .then(async (res) => {
        const text = await res.text();
        if (!res.ok || !text.includes("<svg")) throw new Error("scene");
        loaded.set(name, text);
        return text;
      })
      .catch((e: unknown) => {
        loading.delete(name);
        throw e;
      });
    loading.set(name, p);
  }
  return p;
}

/** The markup of a scene if it was already fetched, otherwise undefined (nothing is asked for). */
export const peekSceneMarkup = (name: SceneName): string | undefined => loaded.get(name);

/** Asks for the scenes the person may choose, in the time the browser has nothing else to do, so choosing one finds it ready. A failure is ignored: choosing asks again. */
export function preloadScenes(): void {
  const run = () => {
    for (const name of SCENE_NAMES) if (!loaded.has(name)) void loadSceneMarkup(name).catch(() => undefined);
  };
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 2000 });
  else setTimeout(run, 300);
}

/** For tests: forgets what was fetched. */
export function resetSceneClient(): void {
  loading.clear();
  loaded.clear();
}

/** Tells the server, for the next page load, which scene to put in the page (a year, for this site only). */
export function writeSceneCookie(name: SceneName): void {
  try {
    if (document.cookie.split("; ").some((c) => c === `${SCENE_COOKIE}=${name}`)) return;
    document.cookie = `${SCENE_COOKIE}=${name}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    /* cookies blocked: the setting is still kept, the page then arrives with the default scene and swaps it */
  }
}
