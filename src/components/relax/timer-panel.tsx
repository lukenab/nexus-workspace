"use client";

import { BreakTimer } from "@/components/relax/break-timer";
import { PillTabs } from "@/components/relax/pill-tabs";
import { PomodoroTimer } from "@/components/relax/pomodoro-timer";
import { RelaxPanel } from "@/components/relax/relax-panel";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useUi } from "@/stores/ui-store";
import type { TimerTab } from "@/types/nexus";

const TABS: { id: TimerTab; label: string }[] = [
  { id: "pomo", label: "Pomodoro" },
  { id: "break", label: "Nghỉ nhanh" },
];

/** "Hẹn giờ": Pomodoro (default) · Nghỉ nhanh. */
export function TimerPanel() {
  const tab = useUi((s) => s.timerTab);
  const setTab = useUi((s) => s.setTimerTab);

  return (
    <RelaxPanel aria-labelledby="nx-h-tm">
      <Tabs value={tab} onValueChange={(v) => setTab(v as TimerTab)} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="nx-h-tm" className="m-0 text-lg font-extrabold">
            Hẹn giờ
          </h2>
          <PillTabs label="Chế độ hẹn giờ" tabs={TABS} />
        </div>
        <TabsContent value="pomo" className="flex flex-col gap-3">
          <PomodoroTimer />
        </TabsContent>
        <TabsContent value="break" className="flex flex-col gap-3">
          <BreakTimer />
        </TabsContent>
      </Tabs>
    </RelaxPanel>
  );
}
