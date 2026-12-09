import { LEVEL_DESCRIPTIONS } from "@/config/motion";
import { cn } from "@/lib/utils";
import type { MotionLevel, SceneName } from "@/types/nexus";

/**
 * What the level of motion adds (config/motion.ts), for the scene chosen. The five texts are stacked in one grid cell and only the current one is seen, so the block is as tall as the
 * longest of them whatever the width: moving the slider never makes the row or the panel around it grow and shrink.
 */
export function MotionLevelDescription({ scene, level }: { scene: SceneName; level: MotionLevel }) {
  return (
    <span className="grid">
      {LEVEL_DESCRIPTIONS[scene].map((text, i) => (
        <span key={i} className={cn("col-start-1 row-start-1", i !== level && "invisible")}>
          {text}
        </span>
      ))}
    </span>
  );
}
