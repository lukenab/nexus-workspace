"use client";

import { useEffect, type RefObject } from "react";

/**
 * The light that follows the pointer along the edge of the login card (--mx / --my on the card face). Only for a real mouse
 * (`pointer: fine`). The position is written straight to `style` at most once a frame, so React never re-renders on mouse move.
 * (The scene and the card used to shift with the pointer too; that made every frame repaint the blurred glass, so it was dropped.)
 */
export function useCardGlow({ root, glow }: { root: RefObject<HTMLElement | null>; glow: RefObject<HTMLElement | null> }) {
  useEffect(() => {
    const rootEl = root.current;
    if (!rootEl) return;
    const fine = window.matchMedia("(pointer: fine)");
    let raf = 0;
    let x = 0;
    let y = 0;

    const paint = () => {
      raf = 0;
      const face = glow.current;
      if (!face) return;
      const r = face.getBoundingClientRect();
      face.style.setProperty("--mx", `${x - r.left}px`);
      face.style.setProperty("--my", `${y - r.top}px`);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !fine.matches) return;
      x = e.clientX;
      y = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    };

    rootEl.addEventListener("pointermove", onMove);
    return () => {
      rootEl.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [root, glow]);
}
