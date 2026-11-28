"use client";

import { Fragment, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { ColumnResizer } from "@/components/plan-table/column-resizer";
import { Icon } from "@/components/icon";
import { DateCell } from "@/components/plan-table/date-cell";
import { NoteCell } from "@/components/plan-table/note-cell";
import { OpenHint, openTitle } from "@/components/plan-table/open-hint";
import { SubProgressChip } from "@/components/plan-table/sub-progress-chip";
import { CourseSelect, PrioritySelect, StatusSelect } from "@/components/plan-table/field-select";
import { ICONS } from "@/config/icons";
import { PLAN_COLUMNS, PLAN_MESSAGES } from "@/config/plan";
import { gridTemplate, resolveWidths, tableMinWidth } from "@/lib/plan-columns";
import { isLate } from "@/lib/plan-date";
import { cn } from "@/lib/utils";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { PlanTask } from "@/types/nexus";

/** Column grid shared by the header and every row; the widths come from --plan-cols (set on the table). */
const GRID = "grid grid-cols-(--plan-cols) items-stretch";
const CELL = "flex items-center px-3 py-1.5";
const HEAD = "relative px-3 py-2.5 text-left text-[13px] font-semibold text-muted";
/** First column: expand chevron slot + tick box. */
const LEAD = "flex items-center px-1.5 py-1.5";

type Props = { tasks: PlanTask[]; now: Date | null; onOpen: (id: string) => void };

/** Keeps the rows where they are while a cell editor is open (see usePlan `frozen`). */
const useRowFreeze = (ids: string[]) => (editing: boolean) => {
  const { freezeOrder, releaseOrder } = usePlan.getState();
  if (editing) freezeOrder(ids);
  else releaseOrder();
};

export function PlanTable({ tasks, now, onOpen }: Props) {
  const onEditingChange = useRowFreeze(tasks.map((t) => t.id));
  const saved = useUi((s) => s.planCols);
  const widths = useMemo(() => resolveWidths(saved), [saved]);
  const tableRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());

  const toggleExpanded = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="nx-scroll min-h-0 flex-auto overflow-auto">
      <div
        ref={tableRef}
        role="table"
        aria-label="Danh sách việc"
        // Column widths are data (the user's drag), so they go through a variable, not classes.
        style={{ "--plan-cols": gridTemplate(widths), minWidth: tableMinWidth(widths) } as CSSProperties}
        className="text-sm"
      >
        <div role="rowgroup" className="sticky top-0 z-[1]">
          <div role="row" className={`${GRID} border-b border-card-line bg-thead`}>
            <div role="columnheader" className="px-1.5 py-2.5">
              <span className="sr-only">Xong</span>
            </div>
            {PLAN_COLUMNS.map((c) => (
              <div key={c.id} role="columnheader" className={HEAD}>
                {c.label}
                <ColumnResizer id={c.id} label={c.label} widths={widths} tableRef={tableRef} />
              </div>
            ))}
          </div>
        </div>
        {now && (
          <div role="rowgroup">
            {tasks.map((t) => (
              <PlanRow
                key={t.id}
                task={t}
                now={now}
                late={isLate(t, now)}
                expanded={expanded.has(t.id)}
                onToggleExpanded={() => toggleExpanded(t.id)}
                onOpen={onOpen}
                onEditingChange={onEditingChange}
              />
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
  expanded: boolean;
  onToggleExpanded: () => void;
  onOpen: (id: string) => void;
  onEditingChange: (editing: boolean) => void;
};

/** Cells that edit in place: clicks inside them (and inside their menus, which bubble through portals) never open the dialog. */
const stop = (e: MouseEvent) => e.stopPropagation();

function PlanRow({ task, now, late, expanded, onToggleExpanded, onOpen, onEditingChange }: RowProps) {
  const toggleDone = usePlan((s) => s.toggleDone);
  const { updateTask } = usePlan.getState();
  const done = task.status === "done";
  const title = task.title || PLAN_MESSAGES.untitled;
  const hasSubs = task.subs.length > 0;

  return (
    <Fragment>
      <div
        role="row"
        data-late={late}
        data-done={done}
        // Only the title and the empty space of the row open the dialog; the editable cells stop the click.
        onClick={() => onOpen(task.id)}
        className={`group ${GRID} border-b border-card-line hover:bg-hover data-[late=true]:shadow-[inset_3px_0_0_var(--late)]`}
      >
        <div role="cell" onClick={stop} className={LEAD}>
          {hasSubs ? (
            <button
              type="button"
              data-open={expanded}
              aria-expanded={expanded}
              aria-label={`${expanded ? "Thu gọn" : "Mở rộng"} nhiệm vụ con: ${title}`}
              onClick={onToggleExpanded}
              className="group/chev grid h-11 w-7 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-muted hover:bg-track hover:text-ink"
            >
              <Icon
                d={ICONS.chevronRight}
                size={16}
                strokeWidth={2.2}
                className="transition-transform group-data-[open=true]/chev:rotate-90 motion-reduce:transition-none"
              />
            </button>
          ) : (
            <span aria-hidden="true" className="w-7 shrink-0" />
          )}
          <button
            type="button"
            onClick={() => toggleDone(task.id)}
            aria-pressed={done}
            aria-label={`${done ? "Bỏ hoàn thành" : "Hoàn thành"}: ${task.title || "việc"}`}
            className="grid size-11 shrink-0 place-items-center border-0 bg-transparent p-0"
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
            className="block min-h-9 min-w-0 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-sm font-bold text-ink group-data-[done=true]:line-through group-data-[done=true]:opacity-55"
          >
            {title}
          </button>
          <SubProgressChip subs={task.subs} />
          <OpenHint className="ml-auto" />
        </div>
        <div role="cell" onClick={stop} className={CELL}>
          <CourseSelect subjectId={task.subjectId} onChange={(subjectId) => updateTask(task.id, { subjectId })} onEditingChange={onEditingChange} />
        </div>
        <div role="cell" onClick={stop} className={CELL}>
          <StatusSelect task={task} onEditingChange={onEditingChange} />
        </div>
        <div role="cell" onClick={stop} className={CELL}>
          <PrioritySelect task={task} onEditingChange={onEditingChange} />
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
      {hasSubs && expanded && task.subs.map((sub, i) => <SubRow key={i} taskId={task.id} index={i} text={sub.t} done={sub.done} />)}
    </Fragment>
  );
}

/** A subtask under its task: tick it here, edit it in the task dialog. */
function SubRow({ taskId, index, text, done }: { taskId: string; index: number; text: string; done: boolean }) {
  const toggleSub = usePlan((s) => s.toggleSub);
  return (
    <div role="row" data-checked={done} className={`group/sub ${GRID} border-b border-card-line bg-track/40 hover:bg-track/80`}>
      <div role="cell" />
      <div role="cell" className="col-span-6 flex min-w-0 items-center">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${done ? "Bỏ hoàn thành" : "Hoàn thành"}: ${text}`}
          onClick={() => toggleSub(taskId, index)}
          className="flex min-h-10 min-w-0 flex-auto cursor-pointer items-center gap-2.5 border-0 bg-transparent py-0.5 pr-3 pl-3 text-left text-sm text-ink"
        >
          <span
            aria-hidden="true"
            className="grid size-[18px] shrink-0 place-items-center rounded-[5px] border-2 border-soft group-data-[checked=true]/sub:border-accent group-data-[checked=true]/sub:bg-accent"
          >
            <Icon d={ICONS.check} size={11} strokeWidth={3.5} className="text-white opacity-0 group-data-[checked=true]/sub:opacity-100" />
          </span>
          <span className="min-w-0 truncate group-data-[checked=true]/sub:line-through group-data-[checked=true]/sub:opacity-60">{text}</span>
        </button>
      </div>
    </div>
  );
}

function QuickAddRow({ onCreated }: { onCreated: (id: string) => void }) {
  const addTask = usePlan((s) => s.addTask);
  const [value, setValue] = useState("");
  return (
    <div className={cn("border-b border-card-line py-1 pr-3 pl-[92px]")}>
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
        className="min-h-9 w-full rounded-lg border-0 bg-transparent px-2.5 text-sm text-ink transition-shadow focus-visible:bg-card focus-visible:shadow-[inset_0_0_0_1.5px_var(--focus)] focus-visible:outline-none motion-reduce:transition-none"
      />
    </div>
  );
}
