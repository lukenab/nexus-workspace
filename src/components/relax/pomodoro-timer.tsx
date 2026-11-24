"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CUSTOM_FIELDS, POMODORO_LIMITS, PRESET_OPTIONS, TIMER_ICONS } from "@/config/pomodoro";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { usePomodoroView } from "@/hooks/use-pomodoro-view";
import { sessionsDone } from "@/lib/pomodoro";
import { usePlan } from "@/stores/plan-store";
import { usePomodoro } from "@/stores/pomodoro-store";

/** Ring geometry: r = 52 in a 120 viewBox → circumference ≈ 326.7. */
const RING = 2 * Math.PI * 52;

/** "Pomodoro" tab (SPEC 6.3). */
export function PomodoroTimer() {
  const hydrated = usePersistedHydrated();
  const { p, cfg, progress, time, phaseLabel, playLabel } = usePomodoroView();
  const { setPreset, setCustom, toggle, skip, reset, setAuto, setTaskId } = usePomodoro.getState();
  const tasks = usePlan((s) => s.tasks);
  const openTasks = tasks.filter((t) => t.status !== "done");
  const linkedTask = tasks.find((t) => t.id === p.taskId);
  const done = sessionsDone(p);

  if (!hydrated) return <div className="min-h-[340px]" />;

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

      <div data-phase={p.phase} className="flex flex-wrap items-center gap-[18px]">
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

        <div className="flex min-w-0 flex-[1_1_160px] flex-col gap-2">
          <div className="text-[15px] font-extrabold">
            {p.phase === "focus" ? `Tập trung · Phiên ${p.session}/${cfg.every}` : `${phaseLabel} · ${cfg[p.phase]} phút`}
          </div>
          <div role="img" aria-label={`Đã xong ${done} trên ${cfg.every} phiên`} className="flex gap-1.5">
            {Array.from({ length: cfg.every }, (_, i) => (
              <span
                key={i}
                data-done={i < done}
                className="size-2.5 rounded-full border-2 border-(--phase) data-[done=true]:bg-(--phase)"
              />
            ))}
          </div>
          <label htmlFor="nx-pom-task" className="text-[12.5px] font-semibold text-muted">
            Gắn với việc
          </label>
          <select
            id="nx-pom-task"
            value={linkedTask ? p.taskId : ""}
            onChange={(e) => setTaskId(e.target.value)}
            className="min-h-10 w-full rounded-xl border border-card-line bg-card px-2.5 text-sm text-ink"
          >
            <option value="">Không gắn</option>
            {openTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title || "Chưa đặt tên"}
              </option>
            ))}
          </select>
          {linkedTask && (
            <span className="text-[12.5px] text-muted">Đã xong {p.counts[linkedTask.id] ?? 0} phiên Pomodoro cho việc này</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={toggle} className="px-5">
          <Icon d={p.running ? TIMER_ICONS.pause : TIMER_ICONS.play} size={18} strokeWidth={2} />
          {playLabel}
        </Button>
        <Button onClick={skip}>Bỏ qua</Button>
        <Button onClick={reset}>Đặt lại</Button>
      </div>

      <Switch checked={p.auto} onCheckedChange={setAuto} className="w-full justify-between gap-3.5">
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-bold">Tự bắt đầu giai đoạn kế</span>
          <span className="text-[13px] text-muted">Hết giờ tập trung sẽ tự sang giờ nghỉ và ngược lại</span>
        </span>
      </Switch>
    </>
  );
}
