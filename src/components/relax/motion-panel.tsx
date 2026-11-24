"use client";

import { MotionLevelSlider } from "@/components/motion-level-slider";
import { RelaxPanel } from "@/components/relax/relax-panel";
import { Switch } from "@/components/ui/switch";
import { LEVEL_DESCRIPTIONS, LEVEL_LABELS } from "@/config/motion";
import { POMODORO_MESSAGES } from "@/config/pomodoro";
import { selectFocusing, usePomodoro } from "@/stores/pomodoro-store";
import { useSettings } from "@/stores/settings-store";

export function MotionPanel() {
  const level = useSettings((s) => s.level);
  const calmAtWork = useSettings((s) => s.calmAtWork);
  const setSetting = useSettings((s) => s.set);
  const focusing = usePomodoro(selectFocusing);

  return (
    <RelaxPanel aria-labelledby="nx-h-rx">
      <h2 id="nx-h-rx" className="m-0 text-lg font-extrabold">
        Chuyển động nền
      </h2>
      <span id="nx-rx-lv" className="text-sm font-bold">
        Mức: {LEVEL_LABELS[level]}
      </span>
      <MotionLevelSlider labelledBy="nx-rx-lv" />
      <div aria-hidden="true" className="-mt-1.5 flex justify-between text-xs text-muted">
        {LEVEL_LABELS.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
      <p className="m-0 text-sm leading-normal text-muted">{LEVEL_DESCRIPTIONS[level]}</p>
      {focusing && <p className="m-0 text-[13px] font-semibold text-focus">{POMODORO_MESSAGES.focusStill}</p>}
      <Switch
        checked={calmAtWork}
        onCheckedChange={(v) => setSetting("calmAtWork", v)}
        className="w-full justify-between gap-3.5"
      >
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-bold">Giảm chuyển động khi làm việc</span>
          <span className="text-[13px] text-muted">Các trang làm việc tối đa mức Nhẹ</span>
        </span>
      </Switch>
    </RelaxPanel>
  );
}
