"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { effectiveLevel } from "@/config/motion";
import { useCurrentPage } from "@/hooks/use-current-page";
import { cn } from "@/lib/utils";
import { useSettings } from "@/stores/settings-store";
import type { MotionLevel } from "@/types/nexus";

/** Highest point of the skyline (Landmark 81 spire) in scene units. */
const SKYLINE_TOP = 20;
/**
 * The rowing boat sits in the river at y = 846 (scene units). Windows wider than 16:9 crop the bottom of
 * the scene, which used to cut the boat off, so it is raised to stay BOAT_CLEARANCE above the visible
 * bottom (the hull and oar reach about 16 units below its baseline, plus a margin), but never above BOAT_MIN_Y (the water line).
 */
const BOAT_Y = 846;
const BOAT_MIN_Y = 786;
const BOAT_CLEARANCE = 26;
/**
 * Wrapper that applies the motion level class and pauses animation while the tab is hidden. `fixedLevel` (the sign-in screen) is
 * used instead of the person's setting and of the "calm at work" rule: that screen is the first thing a visitor sees, so it stays light.
 */
export function SceneLayer({ children, className, fixedLevel }: { children: ReactNode; className?: string; fixedLevel?: MotionLevel }) {
  const level = useSettings((s) => s.level);
  const calmAtWork = useSettings((s) => s.calmAtWork);
  const mobileMotion = useSettings((s) => s.mobileMotion);
  const isRelax = useCurrentPage() === "relax";
  const [hidden, setHidden] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  // The scene is 1600x900 and anchored to the bottom. On screens wider than 16:9,
  // "slice" would crop the sky and cut off the top of Landmark 81, so we move the
  // viewBox down instead: keep the skyline top (y = 20) and let the river crop.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const svg = el.querySelector("svg");
      const { width, height } = el.getBoundingClientRect();
      if (!svg || !width || !height) return;
      const visibleH = (1600 * height) / width;
      let bottom = 900;
      if (visibleH >= 900) {
        svg.setAttribute("viewBox", "0 0 1600 900");
      } else {
        const top = Math.min(SKYLINE_TOP, 900 - visibleH);
        svg.setAttribute("viewBox", `0 ${top.toFixed(1)} 1600 ${visibleH.toFixed(1)}`);
        bottom = top + visibleH;
      }
      const boatY = Math.min(BOAT_Y, Math.max(BOAT_MIN_Y, bottom - BOAT_CLEARANCE));
      svg.querySelectorAll("g.nx-veh3").forEach((g) => g.setAttribute("transform", `translate(0 ${boatY.toFixed(1)})`));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn("nx-scene", `nx-lv${fixedLevel ?? effectiveLevel(level, isRelax, calmAtWork)}`, hidden && "nx-paused", !mobileMotion && "nx-mobile-still", className)}
    >
      {children}
    </div>
  );
}
