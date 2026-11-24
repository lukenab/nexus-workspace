import { HabitsPanel } from "@/components/plan/habits-panel";
import { RemindersPanel } from "@/components/plan/reminders-panel";
import { TimelinePanel } from "@/components/plan/timeline-panel";

/** Shared content of "Hôm nay" and "Kế hoạch". */
export function PlanBoard() {
  return (
    <div className="flex flex-wrap items-start gap-4">
      <RemindersPanel />
      <div className="flex min-w-0 flex-[1.6_1_440px] flex-col gap-4">
        <TimelinePanel />
        <HabitsPanel />
      </div>
    </div>
  );
}
