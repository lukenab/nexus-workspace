"use client";

import { useState, type MouseEvent } from "react";
import { Icon } from "@/components/icon";
import { DateCell } from "@/components/plan-table/date-cell";
import { NoteCell } from "@/components/plan-table/note-cell";
import { OpenHint, openTitle } from "@/components/plan-table/open-hint";
import { SubProgressChip } from "@/components/plan-table/sub-progress-chip";
import { CourseSelect, PrioritySelect, StatusSelect } from "@/components/plan-table/field-select";
import { ICONS } from "@/config/icons";
import { PLAN_MESSAGES } from "@/config/plan";
import { isLate } from "@/lib/plan-date";
import { usePlan } from "@/stores/plan-store";
import type { PlanTask } from "@/types/nexus";

/** Column grid shared by header and rows. */
const GRID = "grid grid-cols-[52px_minmax(220px,3fr)_104px_156px_116px_150px_minmax(180px,3fr)] items-stretch";
const CELL = "flex items-center px-3 py-1.5";
const HEAD = "px-3 py-2.5 text-left text-[13px] font-semibold text-muted";

type Props = { tasks: PlanTask[]; now: Date | null; onOpen: (id: string) => void };

/** Keeps the rows where they are while a cell editor is open (see usePlan `frozen`). */
const useRowFreeze = (ids: string[]) => (editing: boolean) => {
  const { freezeOrder, releaseOrder } = usePlan.getState();
  if (editing) freezeOrder(ids);
  else releaseOrder();
};

export function PlanTable({ tasks, now, onOpen }: Props) {
  const onEditingChange = useRowFreeze(tasks.map((t) => t.id));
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
            <div role="columnheader" className={HEAD}>Mô tả</div>
          </div>
        </div>
        {now && (
          <div role="rowgroup">
            {tasks.map((t) => (
              <PlanRow key={t.id} task={t} now={now} late={isLate(t, now)} onOpen={onOpen} onEditingChange={onEditingChange} />
            ))}
          </div>
        )}
        {now && <QuickAddRow onCreated={onOpen} />}
      </div>
      {now && tasks.length === 0 && <p className="m-0 px-[22px] py-7 text-sm text-muted">{PLAN_MESSAGES.empty}</p>}
    </div>
  );
}

type RowProps = {
  task: PlanTask;
  now: Date;
  late: boolean;
  onOpen: (id: string) => void;
  onEditingChange: (editing: boolean) => void;
};

/** Cells that edit in place: clicks inside them (and inside their menus, which bubble through portals) never open the dialog. */
const stop = (e: MouseEvent) => e.stopPropagation();

function PlanRow({ task, now, late, onOpen, onEditingChange }: RowProps) {
  const toggleDone = usePlan((s) => s.toggleDone);
  const { setStatus, updateTask } = usePlan.getState();
  const done = task.status === "done";
  const title = task.title || PLAN_MESSAGES.untitled;

  return (
    <div
      role="row"
      data-late={late}
      data-done={done}
      // Only the title and the empty space of the row open the dialog; the editable cells stop the click.
      onClick={() => onOpen(task.id)}
      className={`group ${GRID} border-b border-card-line hover:bg-hover data-[late=true]:shadow-[inset_3px_0_0_var(--late)]`}
    >
      <div role="cell" onClick={stop} className={CELL}>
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
      {/* The title and the empty space of this cell open the task: the whole cell reacts to hover. */}
      <div role="cell" className={`group/open cursor-pointer ${CELL} min-w-0 gap-2`}>
        <button
          type="button"
          onClick={() => onOpen(task.id)}
          title={openTitle(title)}
          aria-haspopup="dialog"
          className="block min-h-9 min-w-0 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-sm font-bold text-ink decoration-2 underline-offset-4 group-hover/open:underline group-data-[done=true]:line-through group-data-[done=true]:opacity-55"
        >
          {title}
        </button>
        <SubProgressChip subs={task.subs} />
        <OpenHint className="ml-auto" />
      </div>
      <div role="cell" onClick={stop} className={CELL}>
        <CourseSelect course={task.course} onChange={(course) => updateTask(task.id, { course })} onEditingChange={onEditingChange} />
      </div>
      <div role="cell" onClick={stop} className={CELL}>
        <StatusSelect status={task.status} onChange={(status) => setStatus(task.id, status)} onEditingChange={onEditingChange} />
      </div>
      <div role="cell" onClick={stop} className={CELL}>
        <PrioritySelect prio={task.prio} onChange={(prio) => updateTask(task.id, { prio })} onEditingChange={onEditingChange} />
      </div>
      <div
        role="cell"
        onClick={stop}
        className={`${CELL} font-medium whitespace-nowrap tabular-nums group-data-[late=true]:font-bold group-data-[late=true]:text-late`}
      >
        <DateCell task={task} now={now} onEditingChange={onEditingChange} />
      </div>
      <div role="cell" onClick={stop} className={`${CELL} min-w-0`}>
        <NoteCell task={task} onEditingChange={onEditingChange} />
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
