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
  /** The `transform` of the companion group (see `SCENE_FIT[scene].companion`); only for a scene that has one. */
  companionTransform?: string;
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
  /**
   * A group that moves up with the boat so the two never overlap (Sài Gòn: the yacht, which sits above the rowing boat's river lane). It sits at `baseY` while the boat sits at `boatY`, and rises with the boat,
   * `offset` above it, but never above `minY` (so it stays on the water). `transform` is for its y.
   */
  companion?: { selector: string; baseY: number; minY: number; offset: number; transform: (y: string) => string };
  /**
   * With a "bottom" anchor: when the boat, raised as far as `boatMinY`, is still outside the window, the view moves down by just enough to bring it in (cropping the top of the skyline, past `top`).
   * Without it the view never moves below `top` and the boat is only raised (and cut if `boatMinY` is not enough).
   */
  viewGivesWay?: boolean;
};

export const SCENE_FIT: Record<SceneName, Params> = {
  // Landmark 81 spire at y = 20; the rowing boat in the river at y = 846. Its hull reaches 16 below its point, its hat 44 above; the yacht (group nx-yacht, at y 772) reaches 25 below its point.
  // The boat is always shown whole: `bleed` counts the 16 px of the layer that are out of the window, the clearance (24) is the hull (16) and 8 units of margin. On a window that is not tall enough the boat first rises,
  // and the yacht with it (`yachtY = min(772, boatY - 78)`: 25 + 44 + 9 apart, so the boat passes below the yacht, wake included), the boat as far as y 806 (the yacht is then at 728, still in the water);
  // then, if the hull is still outside the window, the view moves down (`viewGivesWay`): the sky and the tip of the spire are cropped, never the boat.
  saigon: {
    anchor: "bottom", top: 20, bleed: true, vehicle: "g.nx-veh3", boatY: 846, boatMinY: 806, clearance: 24, transform: (y) => `translate(0 ${y})`, viewGivesWay: true,
    companion: { selector: "g.nx-yacht", baseY: 772, minY: 728, offset: 78, transform: (y) => `translate(1060 ${y})` },
  },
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
    let top = p.anchor === "bottom" ? Math.min(p.top, SCENE_H - visibleH) : Math.max(0, Math.min(p.top, p.boatMinY + p.clearance + bleed - visibleH));
    if (p.anchor === "bottom" && p.viewGivesWay && top + visibleH - bleed - p.clearance < p.boatMinY) {
      // 0.1 more than needed: the numbers of the view box are written with one decimal
      const needed = Math.ceil((p.boatMinY + p.clearance + bleed - visibleH + 0.1) * 10) / 10;
      top = Math.min(SCENE_H - visibleH, needed);
    }
    viewBox = `0 ${top.toFixed(1)} ${SCENE_W} ${visibleH.toFixed(1)}`;
    bottom = top + visibleH;
  }
  const y = Math.min(p.boatY, Math.max(p.boatMinY, bottom - bleed - p.clearance));
  const fit: SceneFit = { viewBox, vehicleTransform: p.transform(y.toFixed(1)) };
  if (p.companion) fit.companionTransform = p.companion.transform(Math.min(p.companion.baseY, Math.max(p.companion.minY, y - p.companion.offset)).toFixed(1));
  return fit;
}
