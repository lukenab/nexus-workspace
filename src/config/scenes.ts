import type { SceneName } from "@/types/nexus";

/** The scenes the person can choose between, in the order of the choice in Cài đặt. To add another one, see "Adding a scene" in docs/structure.md. */
export const SCENE_NAMES: readonly SceneName[] = ["saigon", "saigon-tidy", "hoguom"];
/** The scene of a person who has not chosen one (and of a saved value that is not a scene): Sài Gòn, the river seen from Thủ Thiêm. The sign-in screen follows the same rule (the cookie of the browser, else this one), so the scene does not change after signing in. */
export const DEFAULT_SCENE: SceneName = "saigon";

/** "Sài Gòn" is the first drawing of the river (the one every saved `saigon` has always meant); "Sài Gòn (bản mới)" is the tidied one, with its own files (saigon-tidy-scene.svg, saigon-tidy-scene.css). */
export const SCENE_LABELS: Record<SceneName, string> = { saigon: "Sài Gòn", "saigon-tidy": "Sài Gòn (bản mới)", hoguom: "Hồ Gươm" };

/** The file of each scene in src/assets/scene/ (read on the server and sent to the browser as it is: inline, so the CSS reaches what is inside). */
export const SCENE_FILES: Record<SceneName, string> = { saigon: "city-scene.svg", "saigon-tidy": "saigon-tidy-scene.svg", hoguom: "hoguom-scene.svg" };

/** The cookie that tells the server which scene to put in the page, so the right one is there at first paint (the setting itself is kept in localStorage with the others). */
export const SCENE_COOKIE = "nx-scene";

export const isSceneName = (value: unknown): value is SceneName => SCENE_NAMES.includes(value as SceneName);

/** A saved or sent value as a scene name: anything that is not one is the default. */
export const sceneOf = (value: unknown): SceneName => (isSceneName(value) ? value : DEFAULT_SCENE);

/** The picture of a scene that Cài đặt shows (public/scenes, 640×360, made by scripts/scene-thumbs.mjs from the real scene): its day or its night version. */
export const sceneThumb = (scene: SceneName, night: boolean): string => `/scenes/${scene}-${night ? "night" : "day"}.webp`;
