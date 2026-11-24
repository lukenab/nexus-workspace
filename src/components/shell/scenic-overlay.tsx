"use client";

import { useEffect } from "react";
import { MotionLevelSlider } from "@/components/motion-level-slider";
import { LEVEL_LABELS } from "@/config/motion";
import { MESSAGES } from "@/config/options";
import { useSettings } from "@/stores/settings-store";
import { useUi } from "@/stores/ui-store";

/**
 * Scenic-mode controls (Relax only): left-edge hover reveals the sidebar,
 * bottom-edge hover reveals the motion slider, plus the exit button and hint.
 */
export function ScenicOverlay({ active }: { active: boolean }) {
  const level = useSettings((s) => s.level);
  const edge = useUi((s) => s.edge);
  const bottom = useUi((s) => s.bottom);
  const hint = useUi((s) => s.hint);
  const setEdge = useUi((s) => s.setEdge);
  const setBottom = useUi((s) => s.setBottom);
  const exitScenic = useUi((s) => s.exitScenic);

  // Hide the revealed sidebar once the pointer moves clearly past it
  // (covers the case where the pointer never entered the sidebar itself).
  useEffect(() => {
    if (!active || !edge) return;
    const onMove = (e: PointerEvent) => {
      const aside = document.querySelector("[data-shell] aside");
      const right = aside ? aside.getBoundingClientRect().right : 0;
      if (e.clientX > right + 24) setEdge(false);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [active, edge, setEdge]);

  if (!active) return null;

  return (
    <>
      <div aria-hidden="true" onMouseEnter={() => setEdge(true)} className="absolute inset-y-0 left-0 z-[2] w-[18px]" />
      <div aria-hidden="true" onMouseEnter={() => setBottom(true)} className="absolute inset-x-0 bottom-0 z-[2] h-7" />

      {bottom && (
        <div
          onMouseLeave={() => setBottom(false)}
          className="glass absolute bottom-5 left-1/2 z-[4] flex w-[min(460px,calc(100%-40px))] -translate-x-1/2 flex-col gap-2 rounded-[20px] px-[18px] py-3.5"
        >
          <span id="nx-scenic-lv" className="text-sm font-bold">
            Mức chuyển động: {LEVEL_LABELS[level]}
          </span>
          <MotionLevelSlider labelledBy="nx-scenic-lv" />
        </div>
      )}

      <button
        type="button"
        onClick={exitScenic}
        // Focus moves here because the panels become inert in scenic mode.
        autoFocus
        className="absolute right-5 bottom-5 z-[3] flex min-h-11 items-center gap-2 rounded-pill border border-panel-line bg-panel px-4 text-[13px] font-semibold text-ink opacity-75 backdrop-blur-[16px] hover:opacity-100 focus-visible:opacity-100"
      >
        Hiện giao diện
      </button>

      {hint && (
        <p
          role="status"
          className="absolute top-6 left-1/2 z-[3] m-0 -translate-x-1/2 rounded-[18px] bg-panel px-[18px] py-2.5 text-center text-sm text-ink backdrop-blur-[16px]"
        >
          {MESSAGES.scenicHint}
        </p>
      )}
    </>
  );
}
