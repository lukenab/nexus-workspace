"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { ICONS } from "@/config/icons";
import { PLAN_ICONS } from "@/config/plan";
import { subProgress } from "@/lib/plan-task";
import { cn } from "@/lib/utils";
import { usePlan } from "@/stores/plan-store";
import type { PlanTask, SubTask } from "@/types/nexus";

/**
 * "Nhiệm vụ con": title with the count and a + button; an empty state; a progress bar and one editable
 * row per subtask. + opens an add row (Enter adds and keeps it open, Esc closes it).
 */
export function TaskSubtasks({ task }: { task: PlanTask }) {
  const { addSub, setStatus } = usePlan.getState();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const { done, total, pct } = subProgress(task.subs);
  const allDone = total > 0 && done === total;

  // Opening the add row puts the cursor in it.
  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  const closeAdd = () => {
    // Focus moves to + first: if the focused input were removed instead, the dialog would grab the focus.
    plusRef.current?.focus();
    setAdding(false);
    setDraft("");
  };

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    addSub(task.id, text);
    setDraft("");
    inputRef.current?.focus();
  };

  return (
    <section aria-labelledby="nx-tm-subs">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h3 id="nx-tm-subs" className="m-0 text-sm font-extrabold">
            Nhiệm vụ con <span className="font-semibold text-muted">{total}</span>
          </h3>
          {total > 0 && (
            <span className="text-xs text-muted tabular-nums">
              {done}/{total} hoàn thành · {pct}%
            </span>
          )}
        </div>
        <button
          ref={plusRef}
          type="button"
          aria-label="Thêm nhiệm vụ con"
          aria-expanded={adding}
          aria-controls="nx-tm-sub-add"
          onClick={() => (adding ? closeAdd() : setAdding(true))}
          className="grid size-10 shrink-0 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-track"
        >
          <Icon d={PLAN_ICONS.plus} size={18} strokeWidth={2} />
        </button>
      </div>

      {total > 0 && (
        <div
          role="progressbar"
          aria-label="Tiến độ nhiệm vụ con"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          aria-valuetext={`${done}/${total} hoàn thành`}
          className="mb-2 h-2 overflow-hidden rounded-sm bg-track"
        >
          {/* width is data (progress), not UI state */}
          <div
            className={cn("h-full rounded-sm bg-accent transition-[width] duration-300 motion-reduce:transition-none", allDone && "bg-live")}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}

      {total === 0 && !adding && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="block min-h-[52px] w-full rounded-xl border border-dashed border-card-line bg-transparent px-4 text-left text-sm text-muted hover:bg-hover"
        >
          Chưa có nhiệm vụ con.
        </button>
      )}

      {total > 0 && (
        <ul className="m-0 list-none p-0">
          {task.subs.map((sub, i) => (
            <SubRow key={i} taskId={task.id} index={i} sub={sub} onEnter={() => (adding ? inputRef.current?.focus() : setAdding(true))} />
          ))}
        </ul>
      )}

      {allDone && task.status !== "done" && (
        <button
          type="button"
          onClick={() => setStatus(task.id, "done")}
          className="mt-1.5 min-h-9 rounded-pill border border-card-line bg-card px-3.5 text-[13px] font-bold text-ink hover:bg-hover"
        >
          Tất cả đã xong · Hoàn thành việc
        </button>
      )}

      {adding && (
        <div id="nx-tm-sub-add" className="mt-2">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="grid size-[18px] shrink-0 place-items-center rounded-[5px] border-2 border-accent text-accent">
              <Icon d={ICONS.check} size={10} strokeWidth={3.5} />
            </span>
            <label htmlFor="nx-tm-sub-input" className="sr-only">
              Nhiệm vụ con mới
            </label>
            <input
              id="nx-tm-sub-input"
              ref={inputRef}
              value={draft}
              placeholder="Cần làm gì?"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  // Closes only the add row, not the whole dialog.
                  e.preventDefault();
                  e.stopPropagation();
                  closeAdd();
                } else if (e.key === "Enter" && !e.nativeEvent.isComposing && !e.ctrlKey && !e.metaKey) {
                  e.preventDefault();
                  add();
                }
              }}
              className="min-h-11 min-w-0 flex-auto rounded-xl border border-card-line bg-card px-3 text-sm text-ink focus-visible:border-focus focus-visible:shadow-[0_0_0_1px_var(--focus)] focus-visible:outline-none"
            />
            <Button variant="primary" disabled={draft.trim() === ""} onClick={add} className="min-h-11 shrink-0 rounded-xl px-5">
              Thêm
            </Button>
          </div>
          <p className="m-0 mt-1.5 pl-7 text-xs text-muted">Enter để thêm · Esc để đóng</p>
        </div>
      )}
    </section>
  );
}

function SubRow({ taskId, index, sub, onEnter }: { taskId: string; index: number; sub: SubTask; onEnter: () => void }) {
  const { toggleSub, updateSub, removeSub } = usePlan.getState();

  return (
    <li data-checked={sub.done} className="group/sub flex items-center rounded-lg hover:bg-hover focus-within:bg-hover">
      <button
        type="button"
        role="checkbox"
        aria-checked={sub.done}
        aria-label={`${sub.done ? "Bỏ hoàn thành" : "Hoàn thành"}: ${sub.t}`}
        onClick={() => toggleSub(taskId, index)}
        className="grid size-11 shrink-0 place-items-center border-0 bg-transparent p-0"
      >
        <span className="grid size-[18px] place-items-center rounded-[5px] border-2 border-soft group-data-[checked=true]/sub:border-accent group-data-[checked=true]/sub:bg-accent">
          <Icon d={ICONS.check} size={11} strokeWidth={3.5} className="text-white opacity-0 group-data-[checked=true]/sub:opacity-100" />
        </span>
      </button>
      <input
        value={sub.t}
        aria-label="Tên nhiệm vụ con"
        onChange={(e) => updateSub(taskId, index, e.target.value)}
        // Clearing the text and leaving removes the subtask.
        onBlur={() => sub.t.trim() === "" && removeSub(taskId, index)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            onEnter();
          }
        }}
        className="min-w-0 flex-auto border-0 bg-transparent px-1 py-2 text-sm text-ink focus-visible:outline-none group-data-[checked=true]/sub:line-through group-data-[checked=true]/sub:opacity-60"
      />
      <button
        type="button"
        aria-label={`Xóa nhiệm vụ con: ${sub.t}`}
        onClick={() => removeSub(taskId, index)}
        className="grid size-11 shrink-0 place-items-center border-0 bg-transparent p-0 text-muted opacity-0 group-focus-within/sub:opacity-100 group-hover/sub:opacity-100 hover:text-ink focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <Icon d={PLAN_ICONS.close} size={14} />
      </button>
    </li>
  );
}
