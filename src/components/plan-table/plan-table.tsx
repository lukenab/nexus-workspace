"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { CoursePill, PriorityPill, StatusPill } from "@/components/plan-table/pills";
import { ICONS } from "@/config/icons";
import { PLAN_ICONS, PLAN_MESSAGES, STATUS_LABEL } from "@/config/plan";
import { formatWhen, isLate } from "@/lib/plan-date";
import { usePlan } from "@/stores/plan-store";
import type { PlanTask } from "@/types/nexus";

/** Column grid shared by header and rows. */
const GRID = "grid grid-cols-[52px_minmax(220px,3fr)_104px_156px_116px_150px_minmax(180px,3fr)] items-stretch";
const CELL = "flex items-center px-3 py-1.5";
const HEAD = "px-3 py-2.5 text-left text-[13px] font-semibold text-muted";

type Props = { tasks: PlanTask[]; now: Date | null; onOpen: (id: string) => void };

export function PlanTable({ tasks, now, onOpen }: Props) {
  return (
    <div className="nx-scroll min-h-0 flex-auto overflow-auto">
      <div role="table" aria-label="Danh sách việc" className="min-w-[980px] text-sm">
        <div role="rowgroup" className="sticky top-0 z-[1]">
          <div role="row" className={`${GRID} border-b border-card-line bg-thead`}>
            <div role="columnheader" className={HEAD}>
              <span className="sr-only">Xong</span>
            </div>
            <div role="columnheader" className={HEAD}>Tên việc</div>
            <div role="columnheader" className={HEAD}>Môn</div>
            <div role="columnheader" className={HEAD}>Trạng thái</div>
            <div role="columnheader" className={HEAD}>Ưu tiên</div>
            <div role="columnheader" className={HEAD}>Ngày giờ</div>
            <div role="columnheader" className={HEAD}>Ghi chú</div>
          </div>
        </div>
        {now && (
          <div role="rowgroup">
            {tasks.map((t) => (
              <PlanRow key={t.id} task={t} late={isLate(t, now)} when={formatWhen(t, now)} onOpen={onOpen} />
            ))}
          </div>
        )}
        {now && <QuickAddRow onCreated={onOpen} />}
      </div>
      {now && tasks.length === 0 && <p className="m-0 px-[22px] py-7 text-sm text-muted">{PLAN_MESSAGES.empty}</p>}
    </div>
  );
}

function PlanRow({ task, late, when, onOpen }: { task: PlanTask; late: boolean; when: string; onOpen: (id: string) => void }) {
  const toggleDone = usePlan((s) => s.toggleDone);
  const cycleStatus = usePlan((s) => s.cycleStatus);
  const done = task.status === "done";
  const title = task.title || PLAN_MESSAGES.untitled;

  return (
    <div
      role="row"
      data-late={late}
      data-done={done}
      className={`group ${GRID} border-b border-card-line hover:bg-hover data-[late=true]:shadow-[inset_3px_0_0_var(--late)]`}
    >
      <div role="cell" className={CELL}>
        <button
          type="button"
          onClick={() => toggleDone(task.id)}
          aria-pressed={done}
          aria-label={`${done ? "Bỏ hoàn thành" : "Hoàn thành"}: ${task.title || "việc"}`}
          className="grid size-10 place-items-center border-0 bg-transparent p-0"
        >
          <span className="grid size-5 place-items-center rounded-md border-2 border-soft group-data-[done=true]:border-accent group-data-[done=true]:bg-accent">
            <Icon d={ICONS.check} size={12} strokeWidth={3.5} className="text-white opacity-0 group-data-[done=true]:opacity-100" />
          </span>
        </button>
      </div>
      <div role="cell" className={`${CELL} min-w-0`}>
        <button
          type="button"
          onClick={() => onOpen(task.id)}
          title={title}
          className="block min-h-9 w-full truncate border-0 bg-transparent p-0 text-left text-sm font-bold text-ink group-data-[done=true]:line-through group-data-[done=true]:opacity-55"
        >
          {title}
        </button>
      </div>
      <div role="cell" className={CELL}>
        <CoursePill course={task.course} />
      </div>
      <div role="cell" className={CELL}>
        <StatusPill
          status={task.status}
          onClick={() => cycleStatus(task.id)}
          aria-label={`Trạng thái: ${STATUS_LABEL[task.status]}. Bấm để đổi`}
          title="Bấm để đổi trạng thái"
        />
      </div>
      <div role="cell" className={CELL}>
        <PriorityPill prio={task.prio} />
      </div>
      <div
        role="cell"
        className={`${CELL} font-medium whitespace-nowrap tabular-nums group-data-[late=true]:font-bold group-data-[late=true]:text-late`}
      >
        <span className="inline-flex items-center gap-1.5">
          {when}
          {late && <Icon d={PLAN_ICONS.alarm} size={15} aria-label="Quá hạn" />}
        </span>
      </div>
      <div role="cell" title={task.note} className={`${CELL} min-w-0 text-muted`}>
        <span className="truncate">{task.note}</span>
      </div>
    </div>
  );
}

function QuickAddRow({ onCreated }: { onCreated: (id: string) => void }) {
  const addTask = usePlan((s) => s.addTask);
  const [value, setValue] = useState("");
  return (
    <div className="border-b border-card-line py-1 pr-3 pl-16">
      <input
        placeholder="+ Việc mới, nhấn Enter"
        aria-label="Thêm việc mới"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          const title = value.trim();
          if (!title) return;
          setValue("");
          onCreated(addTask(title));
        }}
        className="min-h-9 w-full border-0 bg-transparent px-1 text-sm text-ink"
      />
    </div>
  );
}
