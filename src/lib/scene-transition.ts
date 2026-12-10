import { flushSync } from "react-dom";

type Doc = Document & { startViewTransition?: (update: () => void | Promise<void>) => { finished: Promise<void> } };

/** Set on <html> while a transition runs (styles/scene-switch.css turns the slow fade of the lights of Hồ Gươm off then: the dissolve already blends them, and fading them as well repaints the scene on every frame). */
export const TRANSITION_ATTR = "data-vt";
/** Transitions that have not finished yet (a second change may start before the first one is over). */
let running = 0;

/**
 * Makes a change that repaints the whole picture of the app — another scene, or light and dark (the scene, the veil, the glass of the panels) — a dissolve from the old picture to the new one,
 * instead of a jump. The browser's View Transitions take a picture of the page, `update` runs (and is flushed to the page at once, so the new picture is whole), and the two pictures are mixed
 * (styles/scene-switch.css has the time). It is the whole page and not just the scene on purpose: the panels use `backdrop-filter`, which a picture of a layer taken alone loses.
 * Where the browser has no View Transitions, or the person asked for less motion, or the tab is hidden, `update` just runs.
 */
export function withTransition(update: () => void): void {
  const doc = document as Doc;
  const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (typeof doc.startViewTransition !== "function" || calm || document.visibilityState !== "visible") {
    update();
    return;
  }
  running++;
  doc.documentElement?.setAttribute(TRANSITION_ATTR, "");
  const end = () => {
    if (--running === 0) document.documentElement?.removeAttribute(TRANSITION_ATTR);
  };
  try {
    // `finished` is rejected when the browser skips the transition: the change was still made, and the attribute must still go
    doc.startViewTransition(() => flushSync(update)).finished.then(end, end);
  } catch {
    end();
    update();
  }
}
