import { BreakTimerPanel } from "@/components/relax/break-timer-panel";
import { ClockPanel } from "@/components/relax/clock-panel";
import { MotionPanel } from "@/components/relax/motion-panel";
import { SoundsPanel } from "@/components/relax/sounds-panel";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("relax");

/** Panels stay in a narrow left column so the scene on the right stays open. */
export default function RelaxPage() {
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3.5 self-start">
      <ClockPanel />
      <MotionPanel />
      <SoundsPanel />
      <BreakTimerPanel />
    </div>
  );
}
