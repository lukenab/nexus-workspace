"use client";

import { useMemo } from "react";
import { Icon } from "@/components/icon";
import { useStopwatchSeconds } from "@/components/relax/stopwatch";
import { Button } from "@/components/ui/button";
import { MenuSelect } from "@/components/ui/menu-select";
import { ESTIMATE_MINUTES, ESTIMATE_NONE_LABEL } from "@/config/estimate";
import { PLAN_ICONS } from "@/config/plan";
import { TIMER_ICONS } from "@/config/pomodoro";
import { formatClock, formatDuration, sessionsOfTask, totalSeconds } from "@/lib/focus-sessions";
import { startPomodoroOn, startStopwatch, stopStopwatch, targetOf } from "@/lib/focus-target";
import { useFocusSessions } from "@/stores/focus-sessions-store";
import { useFocusTask } from "@/stores/focus-task-store";
import { usePlan } from "@/stores/plan-store";
import { usePomodoro } from "@/stores/pomodoro-store";
import { useUi } from "@/stores/ui-store";
import type { FocusSession, PlanTask } from "@/types/nexus";

const KIND_LABEL: Record<FocusSession["kind"], string> = { pomodoro: "Pomodoro", manual: "Bấm giờ" };

/** "17/12 · 09:30" in the person's own time. */
const whenOf = (iso: string) => {
  const d = new Date(iso);
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * "Thời gian làm" of a task (in its dialog): the time it has taken so far, from the Pomodoro and the stopwatch, with a button for each to start working on it now,
 * and the sessions behind the total (one can be deleted: a stopwatch left running by mistake).
 */
export function TaskTime({ task }: { task: PlanTask }) {
  const all = useFocusSessions((s) => s.sessions);
  const sessions = useMemo(() => sessionsOfTask(all, task.id), [all, task.id]);
  const total = totalSeconds(sessions);
  const current = useFocusTask((s) => s.task);
  const pomodoroRunning = usePomodoro((s) => s.running && s.phase === "focus");
  const stopwatch = useStopwatchSeconds();
  const onThis = current?.id === task.id;
  const target = targetOf(task);

  return (
    <div className="flex flex-col gap-2.5">
      <h3 className="m-0 flex items-center gap-1.5 text-sm font-extrabold">
        <Icon d={PLAN_ICONS.alarm} size={15} />
        Thời gian làm
      </h3>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="m-0 text-sm" data-testid="task-time-total">
          {sessions.length === 0 ? <span className="text-muted">Chưa có phiên nào.</span> : <><b className="tabular-nums">{formatDuration(total)}</b> <span className="text-muted">· {sessions.length} phiên</span></>}
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {onThis && stopwatch.running ? (
            <Button onClick={stopStopwatch} className="px-3.5">
              <Icon d={TIMER_ICONS.pause} size={15} strokeWidth={2} />
              Dừng bấm giờ <span className="tabular-nums">{formatClock(stopwatch.seconds)}</span>
            </Button>
          ) : (
            <Button onClick={() => { startStopwatch(target); useUi.getState().notify("Đang bấm giờ cho việc này."); }} className="px-3.5">
              Bấm giờ
            </Button>
          )}
          <Button
            variant="primary"
            disabled={onThis && pomodoroRunning}
            onClick={() => {
              startPomodoroOn(target);
              useUi.getState().notify("Bắt đầu Pomodoro cho việc này.");
            }}
            className="px-3.5"
          >
            <Icon d={TIMER_ICONS.play} size={15} strokeWidth={2} />
            {onThis && pomodoroRunning ? "Đang làm" : "Bắt đầu làm"}
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[13px] font-semibold text-muted">Ước lượng</span>
        <EstimateSelect task={task} />
        {task.estimate ? <EstimateGauge spent={total} estimate={task.estimate} /> : null}
      </div>
      {sessions.length > 0 && (
        <details className="group">
          <summary className="min-h-9 cursor-pointer text-[13px] font-semibold text-muted select-none">Lịch sử các phiên</summary>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 pt-1">
            {sessions.slice(0, 20).map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-lg px-2.5 py-1 text-[13px] hover:bg-hover">
                <span className="tabular-nums text-muted">{whenOf(s.startedAt)}</span>
                <span className="font-semibold tabular-nums">{formatDuration(s.seconds)}</span>
                <span className="text-muted">{KIND_LABEL[s.kind]}</span>
                <button
                  type="button"
                  aria-label={`Xóa phiên ${whenOf(s.startedAt)}`}
                  onClick={() => useFocusSessions.getState().remove(s.id)}
                  className="ml-auto grid size-9 place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:text-ink"
                >
                  <Icon d={PLAN_ICONS.close} size={13} />
                </button>
              </li>
            ))}
          </ul>
          {sessions.length > 20 && <p className="m-0 px-2.5 pt-1 text-[12.5px] text-muted">Còn {sessions.length - 20} phiên cũ hơn, vẫn được tính vào tổng.</p>}
        </details>
      )}
    </div>
  );
}

/** "Ước lượng": how long the person expects the task to take; the time spent is compared with it in Nhìn lại. */
function EstimateSelect({ task }: { task: PlanTask }) {
  const options = useMemo(() => {
    const minutes: number[] = [...ESTIMATE_MINUTES];
    if (task.estimate && !minutes.includes(task.estimate)) minutes.push(task.estimate);
    minutes.sort((a, b) => a - b);
    return [{ id: "0", label: ESTIMATE_NONE_LABEL }, ...minutes.map((m) => ({ id: String(m), label: formatDuration(m * 60) }))];
  }, [task.estimate]);
  return (
    <MenuSelect
      label="Ước lượng"
      value={String(task.estimate ?? 0)}
      options={options}
      onChange={(v) => usePlan.getState().updateTask(task.id, { estimate: Number(v) || null })}
      className="min-w-[140px]"
    />
  );
}

/** How much of the estimate is used: a bar that turns to the "late" colour past 100%, with the words. */
function EstimateGauge({ spent, estimate }: { spent: number; estimate: number }) {
  const ratio = spent / (estimate * 60);
  const over = ratio > 1;
  return (
    <div className="flex min-w-[160px] flex-1 items-center gap-2.5" data-testid="estimate-gauge">
      <div role="progressbar" aria-label="Đã dùng so với ước lượng" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(ratio * 100))} className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-track">
        {/* width is data (the share of the estimate used) */}
        <div className={over ? "h-full rounded-full bg-late" : "h-full rounded-full bg-ink"} style={{ width: `${Math.min(100, ratio * 100).toFixed(1)}%` }} />
      </div>
      <span className={over ? "text-[12.5px] font-bold text-late tabular-nums" : "text-[12.5px] font-semibold text-muted tabular-nums"}>{Math.round(ratio * 100)}%</span>
    </div>
  );
}
