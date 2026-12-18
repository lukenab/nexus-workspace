"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { hrefWithParam } from "@/hooks/use-url-param";
import { formatDuration } from "@/lib/focus-sessions";
import type { Period } from "@/lib/review";
import { buildTimeReport, type TimeSubject } from "@/lib/time-report";
import { cn } from "@/lib/utils";
import { useFocusSessions } from "@/stores/focus-sessions-store";
import type { PlanTask } from "@/types/nexus";

const ROWS = 8;
const HOURS = Array.from({ length: 24 }, (_, h) => h);

function Meter({ ratio, color, over }: { ratio: number; color?: string | null; over?: boolean }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true">
      {/* width and colour are data (the share of the period, the subject's colour) */}
      <div className={cn("h-full rounded-full", over ? "bg-late" : "bg-(--lr-accent)")} style={{ width: `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`, ...(color ? { background: color } : {}) }} />
    </div>
  );
}

const hourText = (h: number) => `${h} giờ`;

/**
 * "Thời gian làm việc" under Tập trung in Nhìn lại: where the time of the period went (by task, by subject, by hour of the day) and, for the tasks finished
 * in it that had an estimate, how the time really spent compares. Reads the sessions the Pomodoro and the stopwatch kept (stores/focus-sessions-store.ts).
 */
export function TimeReportSection({ period, tasks, subjects, className }: { period: Period; tasks: PlanTask[]; subjects: TimeSubject[]; className?: string }) {
  const sessions = useFocusSessions((s) => s.sessions);
  const [showAll, setShowAll] = useState(false);
  const report = useMemo(() => buildTimeReport(sessions, period, tasks, subjects), [sessions, period, tasks, subjects]);
  const rows = showAll ? report.byTask : report.byTask.slice(0, ROWS);
  const topTask = report.byTask[0]?.seconds ?? 0;
  const topSubject = report.bySubject[0]?.seconds ?? 0;
  const topHour = Math.max(1, ...report.byHour);
  const { estimates } = report;

  return (
    <section aria-label="Thời gian làm việc" className={cn("rounded-card border border-card-line bg-card p-4", className)}>
      <h3 className="m-0 mb-2 border-b border-card-line pb-2.5 text-sm font-extrabold">Thời gian làm việc</h3>
      {report.sessions === 0 ? (
        <p className="m-0 py-6 text-center text-[14px] text-muted">
          Chưa có phiên nào trong khoảng này. Chọn việc ở bộ hẹn giờ trong Relax, hoặc bấm “Bắt đầu làm” trong hộp thoại của việc, để biết thời gian đi vào đâu.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          <p className="m-0 text-[14px]">
            <b className="tabular-nums">{formatDuration(report.totalSeconds)}</b> <span className="text-muted">· {report.sessions} phiên · {Math.round((report.withTaskSeconds / report.totalSeconds) * 100)}% gắn với việc</span>
          </p>

          <div className="flex flex-col gap-1">
            <h4 className="m-0 mb-1 text-[13px] font-extrabold text-muted">Theo việc</h4>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {rows.map((r) => (
                <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-[12px] px-2.5 py-1.5 text-[14px]">
                  {r.taskId && tasks.some((t) => t.id === r.taskId) ? (
                    <Link href={hrefWithParam("/plan", "task", r.taskId)} className="truncate font-semibold text-ink no-underline hover:underline">
                      {r.title}
                    </Link>
                  ) : (
                    <span className={cn("truncate font-semibold", !r.taskId && "text-muted")}>{r.title}</span>
                  )}
                  <span className="text-xs text-muted tabular-nums">
                    {formatDuration(r.seconds)} · {r.sessions} phiên
                  </span>
                  <div className="col-span-2 flex items-center gap-2.5">
                    <div className="flex-1">
                      <Meter ratio={r.seconds / topTask} />
                    </div>
                    {r.estimateMin ? (
                      <span className={cn("text-[11.5px] tabular-nums", r.totalSeconds > r.estimateMin * 60 ? "font-bold text-late" : "text-muted")}>
                        {Math.round((r.totalSeconds / (r.estimateMin * 60)) * 100)}% ước lượng
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            {report.byTask.length > ROWS && (
              <button type="button" className="lr-ghost mt-1 self-start" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Thu gọn" : `Xem thêm ${report.byTask.length - ROWS} việc`}
              </button>
            )}
          </div>

          {report.bySubject.length > 1 || (report.bySubject[0] && report.bySubject[0].subjectId) ? (
            <div className="flex flex-col gap-1">
              <h4 className="m-0 mb-1 text-[13px] font-extrabold text-muted">Theo môn</h4>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {report.bySubject.map((s) => (
                  <li key={s.subjectId ?? "personal"} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-2.5 py-1.5 text-[14px]">
                    <span aria-hidden="true" className="size-2.5 rounded-full bg-muted" style={s.color ? { background: s.color } : undefined} />
                    <span className="truncate font-semibold">{s.name}</span>
                    <span className="text-xs text-muted tabular-nums">{formatDuration(s.seconds)}</span>
                    <span />
                    <div className="col-span-2">
                      <Meter ratio={s.seconds / topSubject} color={s.color} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <h4 className="m-0 text-[13px] font-extrabold text-muted">Theo giờ trong ngày</h4>
            <div role="img" aria-label={`Thời gian tập trung theo giờ bắt đầu. ${report.bestHour !== null ? `Nhiều nhất từ ${hourText(report.bestHour)} đến ${hourText(report.bestHour + 2)}.` : ""}`} className="flex flex-col gap-1">
              <div aria-hidden="true" className="flex h-16 items-end gap-[3px]">
                {HOURS.map((h) => (
                  <div key={h} title={`${hourText(h)}: ${formatDuration(report.byHour[h])}`} className="flex h-full flex-1 items-end">
                    {/* height is data (the time that began in this hour) */}
                    <div className={cn("w-full rounded-t-[3px]", report.bestHour !== null && (h === report.bestHour || h === report.bestHour + 1) ? "bg-(--lr-accent)" : "bg-track")} style={{ height: `${Math.max(report.byHour[h] > 0 ? 6 : 0, Math.round((report.byHour[h] / topHour) * 100))}%` }} />
                  </div>
                ))}
              </div>
              <div aria-hidden="true" className="flex justify-between text-[11px] text-muted tabular-nums">
                <span>0</span>
                <span>6</span>
                <span>12</span>
                <span>18</span>
                <span>24</span>
              </div>
            </div>
            {report.bestHour !== null && (
              <p className="m-0 text-[13px] text-muted">
                Bạn làm nhiều nhất từ <b className="text-ink">{hourText(report.bestHour)}</b> đến <b className="text-ink">{hourText(report.bestHour + 2)}</b>.
              </p>
            )}
          </div>

          {estimates.tasks > 0 && estimates.ratio !== null && (
            <div className="flex flex-col gap-1 border-t border-card-line pt-3">
              <h4 className="m-0 text-[13px] font-extrabold text-muted">Ước lượng so với thực tế</h4>
              <p className="m-0 text-[14px]">
                {estimates.tasks} việc xong có ước lượng: đã dùng <b className="tabular-nums">{formatDuration(estimates.spentSeconds)}</b> so với <b className="tabular-nums">{formatDuration(estimates.estimatedSeconds)}</b> dự tính
                {" "}
                <span className={cn("font-bold tabular-nums", estimates.ratio > 1.05 ? "text-late" : "text-muted")}>({estimates.ratio >= 1 ? "+" : "−"}{Math.abs(Math.round((estimates.ratio - 1) * 100))}%)</span>.
              </p>
              <p className="m-0 text-[12.5px] text-muted">{estimates.ratio > 1.05 ? "Các việc thường lâu hơn dự tính: lần sau thử ước lượng dư ra." : estimates.ratio < 0.95 ? "Các việc xong sớm hơn dự tính." : "Ước lượng khá sát thực tế."}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
