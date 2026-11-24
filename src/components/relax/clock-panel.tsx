import { LiveDate } from "@/components/live-date";
import { RelaxPanel } from "@/components/relax/relax-panel";

export function ClockPanel() {
  return (
    <RelaxPanel aria-label="Đồng hồ" className="gap-1.5">
      <LiveDate format="clock" className="text-[64px] leading-none font-light tracking-[-0.04em] tabular-nums" />
      <LiveDate format="longDate" className="text-[15px] text-muted" />
    </RelaxPanel>
  );
}
