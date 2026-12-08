"use client";

import type { ReactNode } from "react";
import { DateCell } from "@/components/plan-table/date-cell";
import { CourseSelect, PrioritySelect, StatusSelect } from "@/components/plan-table/field-select";
import { RemindSelect } from "@/components/plan-table/remind-select";
import { isLate } from "@/lib/plan-date";
import { usePlan } from "@/stores/plan-store";
import type { PlanTask } from "@/types/nexus";

function Property({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        {label}
        {note}
      </span>
      <div className="flex min-h-10 items-center">{children}</div>
    </div>
  );
}

/**
 * Môn, Trạng thái, Ưu tiên and Hạn chót in one row (label above value, like a Notion properties bar).
 * They are the same pickers as the table's, so both places behave alike; the row wraps on narrow windows.
 */
export function TaskProperties({ task, now }: { task: PlanTask; now: Date | null }) {
  const { updateTask } = usePlan.getState();
  const late = now ? isLate(task, now) : false;

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-4 gap-y-3">
      <Property label="Môn">
        <CourseSelect showArrow subjectId={task.subjectId} onChange={(subjectId) => updateTask(task.id, { subjectId })} />
      </Property>
      <Property label="Trạng thái">
        <StatusSelect showArrow task={task} />
      </Property>
      <Property label="Ưu tiên">
        <PrioritySelect showArrow task={task} />
      </Property>
      <Property label="Hạn chót" note={late && <span className="font-bold text-late">· Quá hạn</span>}>
        {now && <DateCell task={task} now={now} variant="field" />}
      </Property>
      <Property label="Nhắc" note={task.date === "" && <span className="font-normal">· cần đặt ngày</span>}>
        <RemindSelect value={task.remind ?? null} onChange={(remind) => updateTask(task.id, { remind })} />
      </Property>
    </div>
  );
}
