import type { SceneName } from "@/types/nexus";

/**
 * How a scene (an SVG of 1600×900 units, anchored to the bottom) is fitted to the window. On a screen wider than 16:9 `preserveAspectRatio="xMidYMax slice"` would cut the sky and the
 * top of the skyline, so the viewBox is moved down instead: the top of the skyline stays in view and the bottom (the water) is what gets cropped. Then the boat that sails on the water
 * is raised so that it stays inside what is left. Pure: the same numbers in, the same fit out (lib/scene-fit.test.ts).
 */
/** The scene layer is this many pixels larger than the window on every side (`inset: -16px` of `.nx-scene` in styles/city-scene.css): that much of its edge is never on screen. */
export const SCENE_BLEED_PX = 16;

export type SceneFit = {
  viewBox: string;
  /** The `transform` of the vehicle group of the scene (see `SCENE_FIT[scene].vehicle`). */
  vehicleTransform: string;
};

type Params = {
  /**
   * How the view is placed when the window is wider than 16:9 and only a band of the scene fits. "bottom": the band rests on the bottom of the scene and the top is cropped, but never more than `top`
   * (the skyline stays; Sài Gòn). "top": the band starts at the top of the scene (nothing above is cropped: Hồ Gươm has branches that hang from the top edge) and the water is cropped instead,
   * as far as the boat allows: the view moves down only as much as is needed for the boat to stay in it, and never more than `top`.
   */
  anchor: "bottom" | "top";
  /** Most the view moves down, in scene units: the highest point of the skyline (Sài Gòn, y 20; Sài Gòn (bản mới), y 50: its Landmark aerial is at about 60), the tops of the towers (Hồ Gươm, y 210 for the glass tower at y ≈ 222). */
  top: number;
  /**
   * Whether the bleed of the layer is taken off the bottom of the view when the boat is kept inside it. Hồ Gươm: yes, its boat sits close to the bottom and 16 px of the layer are out of the window
   * (about 13 scene units: without this the hull was cut). Sài Gòn keeps its margin as it was.
   */
  bleed: boolean;
  /** CSS selector of the group that holds the boat. */
  vehicle: string;
  /** Where the boat sits (its y when nothing is cut), the lowest it may be raised to, and how far above the visible bottom its hull must stay. */
  boatY: number;
  boatMinY: number;
  clearance: number;
  /** The `transform` of the boat group for a y. */
  transform: (y: string) => string;
};

export const SCENE_FIT: Record<SceneName, Params> = {
  // Landmark 81 spire at y = 20; the rowing boat in the river at y = 846, raised on a wide window as far as y 756 (the quay is at about 707, the rower's head 44 above the boat's point). Its hull reaches 16 below that point:
  // the clearance (30) keeps the hull 14 units above the bottom of the window, and `bleed` counts the 16 px of the layer that are out of the window (without it the hull was cut on a window of about 2:1).
  saigon: { anchor: "bottom", top: 20, bleed: true, vehicle: "g.nx-veh3", boatY: 846, boatMinY: 756, clearance: 30, transform: (y) => `translate(0 ${y})` },
  // Sài Gòn (bản mới): Landmark 81's aerial is the highest point, at y ≈ 60 (50 leaves a little sky above it; Bitexco's top is at about 120); the yacht in the river at y = 830, never above the water line (760).
  "saigon-tidy": { anchor: "bottom", top: 50, bleed: false, vehicle: "g.nx-veh3", boatY: 830, boatMinY: 760, clearance: 26, transform: (y) => `translate(0 ${y})` },
  // The branches that hang from the top edge stay in view while the boat allows it; only when the window is so wide that the boat would be cut does the view move down, never past the tops of the towers (210). The dragon boat keeps its scale (.6).
  hoguom: { anchor: "top", top: 210, bleed: true, vehicle: "g.nx-veh-hg", boatY: 788, boatMinY: 700, clearance: 14, transform: (y) => `translate(0 ${y}) scale(.6)` },
};

const SCENE_W = 1600;
const SCENE_H = 900;

/** The viewBox and the boat of `scene` for a scene layer of `width` × `height` pixels (a layer with no size is left as the scene was drawn). */
export function fitScene(scene: SceneName, width: number, height: number): SceneFit {
  const p = SCENE_FIT[scene];
  const visibleH = width > 0 && height > 0 ? (SCENE_W * height) / width : SCENE_H;
  // the part of the bottom of the layer that is out of the window, in scene units
  const bleed = p.bleed && width > 0 ? (SCENE_BLEED_PX * SCENE_W) / width : 0;
  let bottom = SCENE_H;
  let viewBox = `0 0 ${SCENE_W} ${SCENE_H}`;
  if (visibleH < SCENE_H) {
    // "bottom": rest on the bottom, as high as `top` allows. "top": start at 0 and move down only until the lowest the boat may be raised to (plus its clearance) is in the view.
    const top = p.anchor === "bottom" ? Math.min(p.top, SCENE_H - visibleH) : Math.max(0, Math.min(p.top, p.boatMinY + p.clearance + bleed - visibleH));
    viewBox = `0 ${top.toFixed(1)} ${SCENE_W} ${visibleH.toFixed(1)}`;
    bottom = top + visibleH;
  }
  const y = Math.min(p.boatY, Math.max(p.boatMinY, bottom - bleed - p.clearance));
  return { viewBox, vehicleTransform: p.transform(y.toFixed(1)) };
}
