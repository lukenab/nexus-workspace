"use client";

import { useEffect, type RefObject } from "react";

/** Largest shift (px) of the scene (opposite to the pointer) and of the card (same direction). */
const SCENE_MAX = { x: 14, y: 7 } as const;
const CARD_MAX = { x: 6, y: 4 } as const;
/** Share of the remaining distance covered each frame (easing). */
const LERP = 0.07;
const SETTLED = 0.001;

type Targets = {
  /** Element whose pointer position drives everything. */
  root: RefObject<HTMLElement | null>;
  /** Scene layer: shifts against the pointer. */
  scene: RefObject<HTMLElement | null>;
  /** Card wrapper: shifts with the pointer. */
  card: RefObject<HTMLElement | null>;
  /** Card face: gets --mx / --my for the glow on its edge. */
  glow: RefObject<HTMLElement | null>;
};

/**
 * Pointer parallax and the edge glow of the login card. Only for a real mouse (`pointer: fine`) and,
 * for the movement, only without "reduce motion". Positions are written straight to `style` from one
 * requestAnimationFrame loop that sleeps once everything has settled (and while the tab is hidden), so
 * React never re-renders on mouse move.
 */
export function useParallax({ root, scene, card, glow }: Targets) {
  useEffect(() => {
    const rootEl = root.current;
    if (!rootEl) return;
    const fine = window.matchMedia("(pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;

    const setWillChange = (value: string) => {
      if (scene.current) scene.current.style.willChange = value;
      if (card.current) card.current.style.willChange = value;
    };
    const apply = () => {
      if (scene.current) {
        scene.current.style.transform = `translate3d(${(-cx * SCENE_MAX.x).toFixed(2)}px, ${(-cy * SCENE_MAX.y).toFixed(2)}px, 0) scale(1.02)`;
      }
      if (card.current) {
        card.current.style.transform = `translate3d(${(cx * CARD_MAX.x).toFixed(2)}px, ${(cy * CARD_MAX.y).toFixed(2)}px, 0)`;
      }
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      setWillChange("");
    };
    const tick = () => {
      cx += (tx - cx) * LERP;
      cy += (ty - cy) * LERP;
      apply();
      if (Math.abs(tx - cx) < SETTLED && Math.abs(ty - cy) < SETTLED) return stop();
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (raf || document.hidden) return;
      setWillChange("transform");
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !fine.matches) return;
      const face = glow.current;
      if (face) {
        const r = face.getBoundingClientRect();
        face.style.setProperty("--mx", `${e.clientX - r.left}px`);
        face.style.setProperty("--my", `${e.clientY - r.top}px`);
      }
      if (reduced.matches) return;
      const b = rootEl.getBoundingClientRect();
      if (!b.width || !b.height) return;
      tx = ((e.clientX - b.left) / b.width - 0.5) * 2;
      ty = ((e.clientY - b.top) / b.height - 0.5) * 2;
      wake();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      wake();
    };
    const onVisibility = () => (document.hidden ? stop() : wake());

    rootEl.addEventListener("pointermove", onMove);
    rootEl.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      rootEl.removeEventListener("pointermove", onMove);
      rootEl.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, [root, scene, card, glow]);
}
