"use client";

import { useEffect, useState, type ReactNode } from "react";
import { effectiveLevel } from "@/config/motion";
import { useCurrentPage } from "@/hooks/use-current-page";
import { cn } from "@/lib/utils";
import { useSettings } from "@/stores/settings-store";

/** Wrapper that applies the motion level class and pauses animation while the tab is hidden. */
export function SceneLayer({ children, className }: { children: ReactNode; className?: string }) {
  const level = useSettings((s) => s.level);
  const calmAtWork = useSettings((s) => s.calmAtWork);
  const isRelax = useCurrentPage() === "relax";
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const update = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return (
    <div
      aria-hidden="true"
      className={cn("nx-scene", `nx-lv${effectiveLevel(level, isRelax, calmAtWork)}`, hidden && "nx-paused", className)}
    >
      {children}
    </div>
  );
}
