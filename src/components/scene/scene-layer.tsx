"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { effectiveLevel } from "@/config/motion";
import { DEFAULT_SCENE } from "@/config/scenes";
import { useCurrentPage } from "@/hooks/use-current-page";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { fitScene, SCENE_FIT } from "@/lib/scene-fit";
import { loadSceneMarkup, writeSceneCookie } from "@/lib/scene-client";
import { cn } from "@/lib/utils";
import { useSettings } from "@/stores/settings-store";
import type { MotionLevel, SceneName } from "@/types/nexus";

/**
 * Wrapper that applies the motion level class and pauses animation while the tab is hidden. `fixedLevel` (the sign-in screen) is
 * used instead of the person's setting and of the "calm at work" rule: that screen is the first thing a visitor sees, so it stays light.
 *
 * `scene` is the scene the server put in `children`. The person's choice (the setting) decides which one is shown: when it is not the one in the page (they just
 * chose another, or the cookie that tells the server was missing) the markup of the chosen one is fetched and shown in place of `children`, and until it is in the one in the
 * page stays. `locked` (the sign-in screen) ignores the setting: it always shows `scene`.
 */
export function SceneLayer({ children, className, fixedLevel, scene = DEFAULT_SCENE, locked = false }: { children: ReactNode; className?: string; fixedLevel?: MotionLevel; scene?: SceneName; locked?: boolean }) {
  const level = useSettings((s) => s.level);
  const calmAtWork = useSettings((s) => s.calmAtWork);
  const mobileMotion = useSettings((s) => s.mobileMotion);
  const chosen = useSettings((s) => s.scene);
  const isRelax = useCurrentPage() === "relax";
  const hydrated = usePersistedHydrated();
  const [hidden, setHidden] = useState(false);
  const [swap, setSwap] = useState<{ name: SceneName; markup: string } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  // The settings are restored from localStorage after the page is hydrated: until then the page's own scene is the answer.
  const wanted: SceneName = locked || !hydrated ? scene : chosen;
  const swapped = swap !== null && swap.name === wanted && wanted !== scene;
  const shown: SceneName = swapped ? wanted : scene;

  useEffect(() => {
    const update = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  // Fetch the markup of the chosen scene when it is not the one in the page.
  useEffect(() => {
    if (wanted === scene) return;
    let alive = true;
    loadSceneMarkup(wanted).then(
      (markup) => alive && setSwap({ name: wanted, markup }),
      () => undefined, // not reachable: the scene in the page stays
    );
    return () => {
      alive = false;
    };
  }, [wanted, scene]);

  // Tell the server (cookie) and the stylesheet (<html data-scene>) which scene the person has, once it is the one on screen.
  useEffect(() => {
    if (locked || !hydrated) return;
    writeSceneCookie(chosen);
    if (shown === chosen) document.documentElement.setAttribute("data-scene", chosen);
  }, [locked, hydrated, chosen, shown]);

  // The scene is 1600x900 and anchored to the bottom. On screens wider than 16:9, "slice" would crop the sky and cut off the top of the skyline,
  // so the viewBox is moved down instead and the river crops (lib/scene-fit.ts has the numbers, one set for each scene).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const svg = el.querySelector("svg");
      const { width, height } = el.getBoundingClientRect();
      if (!svg || !width || !height) return;
      const f = fitScene(shown, width, height);
      svg.setAttribute("viewBox", f.viewBox);
      svg.querySelectorAll(SCENE_FIT[shown].vehicle).forEach((g) => g.setAttribute("transform", f.vehicleTransform));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown, swapped]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-scene={shown}
      data-scene-locked={locked ? "" : undefined}
      className={cn("nx-scene", `nx-lv${fixedLevel ?? effectiveLevel(level, isRelax, calmAtWork)}`, hidden && "nx-paused", !mobileMotion && "nx-mobile-still", className)}
    >
      {swapped ? <div key={shown} className="contents" dangerouslySetInnerHTML={{ __html: swap.markup }} /> : children}
    </div>
  );
}
