import { FLAME_PATHS } from "@/config/streak";
import { cn } from "@/lib/utils";

/**
 * Filled flame (never outlined). Colors come from the nearest [data-streak="on|off"] ancestor
 * (--flame, --flame-core), so one attribute switches lit/gray everywhere.
 */
export function Flame({ size, className }: { size: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={cn("shrink-0", className)}>
      <path d={FLAME_PATHS.outer} className="fill-(--flame)" />
      <path d={FLAME_PATHS.inner} className="fill-(--flame-core)" />
    </svg>
  );
}
