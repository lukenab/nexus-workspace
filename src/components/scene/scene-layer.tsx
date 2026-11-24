"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { effectiveLevel } from "@/config/motion";
import { useCurrentPage } from "@/hooks/use-current-page";
import { cn } from "@/lib/utils";
import { selectFocusing, usePomodoro } from "@/stores/pomodoro-store";
import { useSettings } from "@/stores/settings-store";

/** Highest point of the skyline (Landmark 81 spire) in scene units. */
const SKYLINE_TOP = 20;

/** Wrapper that applies the motion level class and pauses animation while the tab is hidden. */
export function SceneLayer({ children, className }: { children: ReactNode; className?: string }) {
  const level = useSettings((s) => s.level);
  const calmAtWork = useSettings((s) => s.calmAtWork);
  const isRelax = useCurrentPage() === "relax";
  const focusing = usePomodoro(selectFocusing);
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
      if (visibleH >= 900) {
        svg.setAttribute("viewBox", "0 0 1600 900");
      } else {
        const top = Math.min(SKYLINE_TOP, 900 - visibleH);
        svg.setAttribute("viewBox", `0 ${top.toFixed(1)} 1600 ${visibleH.toFixed(1)}`);
      }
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
      className={cn("nx-scene", `nx-lv${effectiveLevel(level, isRelax, calmAtWork, focusing)}`, hidden && "nx-paused", className)}
    >
      {children}
    </div>
  );
}
