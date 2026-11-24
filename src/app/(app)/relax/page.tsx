import { MotionPanel } from "@/components/relax/motion-panel";
import { MusicPanel } from "@/components/relax/music-panel";
import { TimerPanel } from "@/components/relax/timer-panel";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("relax");

/** Panels stay in a narrow left column so the scene on the right stays open. */
export default function RelaxPage() {
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3.5 self-start">
      <MotionPanel />
      <MusicPanel />
      <TimerPanel />
    </div>
  );
}
