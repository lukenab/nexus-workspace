"use client";

import { Slider } from "@/components/ui/slider";
import { LEVEL_LABELS, toMotionLevel } from "@/config/motion";
import { useSettings } from "@/stores/settings-store";

/** The shared 0–4 scene motion slider (Relax, scenic mode, Settings). */
export function MotionLevelSlider({ labelledBy, className }: { labelledBy: string; className?: string }) {
  const level = useSettings((s) => s.level);
  const setSetting = useSettings((s) => s.set);
  return (
    <Slider
      value={level}
      onValueChange={(v) => setSetting("level", toMotionLevel(v))}
      min={0}
      max={4}
      step={1}
      aria-labelledby={labelledBy}
      getAriaValueText={(v) => LEVEL_LABELS[toMotionLevel(v)]}
      className={className}
    />
  );
}
