"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { CUSTOM_FIELDS, POMODORO_LIMITS, PRESET_OPTIONS, TIMER_ICONS } from "@/config/pomodoro";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { usePomodoroView } from "@/hooks/use-pomodoro-view";
import { usePomodoro } from "@/stores/pomodoro-store";

/** Ring geometry: r = 52 in a 120 viewBox → circumference ≈ 326.7. */
const RING = 2 * Math.PI * 52;

/** Pomodoro timer (SPEC 6.3): method chips, ring with mm:ss, Bắt đầu/Tạm dừng/Tiếp tục and Đặt lại. */
export function PomodoroTimer() {
  const hydrated = usePersistedHydrated();
  const { p, progress, time, phaseLabel, playLabel } = usePomodoroView();
  const { setPreset, setCustom, toggle, reset } = usePomodoro.getState();

  if (!hydrated) return <div className="min-h-[200px]" />;

  return (
    <>
      <div role="group" aria-label="Mẫu Pomodoro" className="flex flex-wrap gap-1.5">
        {PRESET_OPTIONS.map((o) => (
          <Button
            key={o.id}
            variant="segment"
            aria-pressed={p.preset === o.id}
            onClick={() => setPreset(o.id)}
            className="min-h-9 rounded-[18px] px-3 text-[13px]"
          >
            {o.label}
          </Button>
        ))}
      </div>

      {p.preset === "custom" && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          {CUSTOM_FIELDS.map((f) => (
            <label key={f.key} className="flex flex-col gap-1 text-[12.5px] font-semibold text-muted">
              {f.label}
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={POMODORO_LIMITS[f.key]}
                step={1}
                value={p.custom[f.key]}
                onChange={(e) => setCustom(f.key, e.target.value)}
                className="min-h-10 rounded-xl border border-card-line bg-card px-2.5 text-sm text-ink tabular-nums"
              />
            </label>
          ))}
        </div>
      )}

      <div data-phase={p.phase} className="flex flex-wrap items-center gap-x-[22px] gap-y-3">
        <div className="relative size-[132px] shrink-0">
          <svg viewBox="0 0 120 120" width={132} height={132} aria-hidden="true">
            <circle cx="60" cy="60" r="52" fill="none" strokeWidth="8" className="stroke-track" />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={RING.toFixed(1)}
              strokeDashoffset={(RING * progress).toFixed(1)}
              transform="rotate(-90 60 60)"
              className="stroke-(--phase) transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span role="timer" aria-live="off" className="text-[30px] tracking-[-0.03em] tabular-nums">
              {time}
            </span>
            <span className="text-xs font-bold text-(--phase-ink)">{phaseLabel}</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col items-start gap-2">
          <Button id="nx-pom-play" variant="primary" onClick={toggle} className="px-5">
            <Icon d={p.running ? TIMER_ICONS.pause : TIMER_ICONS.play} size={18} strokeWidth={2} />
            {playLabel}
          </Button>
          <Button onClick={reset}>Đặt lại</Button>
        </div>
      </div>
    </>
  );
}
