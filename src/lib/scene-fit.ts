import type { SceneName } from "@/types/nexus";

/**
 * How a scene (an SVG of 1600×900 units, anchored to the bottom) is fitted to the window. On a screen wider than 16:9 `preserveAspectRatio="xMidYMax slice"` would cut the sky and the
 * top of the skyline, so the viewBox is moved down instead: the top of the skyline stays in view and the bottom (the water) is what gets cropped. Then the boat that sails on the water
 * is raised so that it stays inside what is left. Pure: the same numbers in, the same fit out (lib/scene-fit.test.ts).
 */
export type SceneFit = {
  viewBox: string;
  /** The `transform` of the vehicle group of the scene (see `SCENE_FIT[scene].vehicle`). */
  vehicleTransform: string;
};

type Params = {
  /** The highest point of the skyline, in scene units: kept in view when the window is wider than 16:9. */
  top: number;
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
  // Landmark 81 spire at y = 20; the rowing boat in the river at y = 846, never above the water line (786).
  saigon: { top: 20, vehicle: "g.nx-veh3", boatY: 846, boatMinY: 786, clearance: 26, transform: (y) => `translate(0 ${y})` },
  // The tops of the glass tower (y ≈ 222) and of the antenna tower are kept (210); the sky and the hanging branches above them may be cut. The dragon boat keeps its scale (.6).
  hoguom: { top: 210, vehicle: "g.nx-veh-hg", boatY: 788, boatMinY: 700, clearance: 14, transform: (y) => `translate(0 ${y}) scale(.6)` },
};

const SCENE_W = 1600;
const SCENE_H = 900;

/** The viewBox and the boat of `scene` for a window of `width` × `height` pixels (a window with no size is left as the scene was drawn). */
export function fitScene(scene: SceneName, width: number, height: number): SceneFit {
  const p = SCENE_FIT[scene];
  const visibleH = width > 0 && height > 0 ? (SCENE_W * height) / width : SCENE_H;
  let bottom = SCENE_H;
  let viewBox = `0 0 ${SCENE_W} ${SCENE_H}`;
  if (visibleH < SCENE_H) {
    const top = Math.min(p.top, SCENE_H - visibleH);
    viewBox = `0 ${top.toFixed(1)} ${SCENE_W} ${visibleH.toFixed(1)}`;
    bottom = top + visibleH;
  }
  const y = Math.min(p.boatY, Math.max(p.boatMinY, bottom - p.clearance));
  return { viewBox, vehicleTransform: p.transform(y.toFixed(1)) };
}
