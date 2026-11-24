"use client";

import { Icon } from "@/components/icon";
import { RelaxPanel } from "@/components/relax/relax-panel";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { SOUNDS } from "@/config/options";
import { useSettings } from "@/stores/settings-store";

/** Ambient sound toggles + volume (UI only: no audio yet). */
export function SoundsPanel() {
  const sounds = useSettings((s) => s.sounds);
  const setSound = useSettings((s) => s.setSound);

  return (
    <RelaxPanel aria-labelledby="nx-h-snd" className="gap-2">
      <h2 id="nx-h-snd" className="m-0 text-lg font-extrabold">
        Âm thanh nền
      </h2>
      {SOUNDS.map(({ id, label, icon }) => {
        const { on, vol } = sounds[id];
        return (
          <div key={id} className="flex items-center gap-3">
            <Button
              variant="segment"
              aria-pressed={on}
              onClick={() => setSound(id, { on: !on })}
              className="flex-[0_0_132px] justify-start px-3"
            >
              <Icon d={icon} size={18} />
              <span>{label}</span>
            </Button>
            <Slider
              value={vol}
              onValueChange={(v) => setSound(id, { vol: v })}
              min={0}
              max={100}
              step={5}
              disabled={!on}
              aria-label={`Âm lượng ${label}`}
              className="min-w-0 flex-auto"
            />
          </div>
        );
      })}
      <p className="m-0 text-xs text-muted">Bản xem trước chưa phát âm thanh.</p>
    </RelaxPanel>
  );
}
