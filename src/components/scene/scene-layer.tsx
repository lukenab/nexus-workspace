"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { effectiveLevel } from "@/config/motion";
import { DEFAULT_SCENE } from "@/config/scenes";
import { useCurrentPage } from "@/hooks/use-current-page";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { fitScene, SCENE_FIT } from "@/lib/scene-fit";
import { rewindPaused } from "@/lib/scene-rewind";
import { loadSceneMarkup, peekSceneMarkup, writeSceneCookie } from "@/lib/scene-client";
import { cn } from "@/lib/utils";
import { useSettings } from "@/stores/settings-store";
import { useUi } from "@/stores/ui-store";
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
  // Relax, and scenic mode wherever it is (Cài đặt too: the scene is looked at as it will be, at the level of motion that was chosen), are not held to the calm level of the work pages.
  const scenic = useUi((s) => s.scenic);
  const isRelax = useCurrentPage() === "relax" || scenic;
  const hydrated = usePersistedHydrated();
  const [hidden, setHidden] = useState(false);
  // Counts the scenes that arrived (a render is needed then), and remembers the one that could not be fetched.
  const [, arrived] = useState(0);
  const [failed, setFailed] = useState<SceneName | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const lastLevel = useRef<MotionLevel | null>(null);
  const motionLevel: MotionLevel = fixedLevel ?? effectiveLevel(level, isRelax, calmAtWork);

  // The settings are restored from localStorage after the page is hydrated: until then the page's own scene is the answer.
  const wanted: SceneName = locked || !hydrated ? scene : chosen;
  // A scene that was fetched before (loaded ahead, or chosen earlier) is put in at once, in the same render as the choice: that is what lets the change be one dissolve (lib/scene-transition.ts).
  const markup = wanted !== scene ? peekSceneMarkup(wanted) : undefined;
  const swapped = markup !== undefined;
  const unreachable = wanted !== scene && !swapped && failed === wanted;
  const shown: SceneName = swapped ? wanted : scene;

  useEffect(() => {
    const update = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  // Fetch the markup of the chosen scene when it is not the one in the page and was not fetched yet.
  useEffect(() => {
    if (wanted === scene || swapped) return;
    let alive = true;
    loadSceneMarkup(wanted).then(
      () => alive && arrived((n) => n + 1),
      () => alive && setFailed(wanted), // not reachable: the scene in the page is shown after all
    );
    return () => {
      alive = false;
    };
  }, [wanted, scene, swapped]);

  // A lower level only pauses what it stops: put that back at its start, so "Tĩnh" and "Nhẹ" show the scene as drawn and not wherever the boats were caught (lib/scene-rewind.ts).
  useEffect(() => {
    const before = lastLevel.current;
    lastLevel.current = motionLevel;
    if (before !== null && motionLevel < before && ref.current) rewindPaused(ref.current);
  }, [motionLevel]);

  // Tell the server (cookie) and the stylesheet (<html data-scene>) which scene the person has, once it is the one on screen.
  useEffect(() => {
    if (locked || !hydrated) return;
    writeSceneCookie(chosen);
    // (a scene that could not be fetched leaves the one in the page on screen: the stylesheet must not keep it hidden)
    if (shown === chosen || unreachable) document.documentElement.setAttribute("data-scene", shown);
  }, [locked, hydrated, chosen, shown, unreachable]);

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
      const companion = SCENE_FIT[shown].companion;
      if (companion && f.companionTransform) svg.querySelectorAll(companion.selector).forEach((g) => g.setAttribute("transform", f.companionTransform!));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown, swapped]);

  return (
    // keyed by the scene: a change of scene is a new layer that starts at its own values, so the lights of Hồ Gươm (a transition of two variables, styles/scene-switch.css) are not faded in
    // from the values the other scene left, which would be a change of scene that looks like the lights coming on
    <div
      key={shown}
      ref={ref}
      aria-hidden="true"
      data-scene={shown}
      data-scene-locked={locked ? "" : undefined}
      className={cn("nx-scene", `nx-lv${motionLevel}`, hidden && "nx-paused", !mobileMotion && "nx-mobile-still", className)}
    >
      {swapped ? <div key={shown} className="contents" dangerouslySetInnerHTML={{ __html: markup }} /> : children}
    </div>
  );
}
