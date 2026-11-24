"use client";

import { useId, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { MiniCalendar } from "@/components/plan-table/mini-calendar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PLAN_ICONS } from "@/config/plan";
import { addDaysYmd, formatWhen, isLate, toYmd } from "@/lib/plan-date";
import { cn } from "@/lib/utils";
import { usePlan } from "@/stores/plan-store";
import type { PlanTask } from "@/types/nexus";

type Props = {
  task: PlanTask;
  now: Date;
  /** "cell" blends into the table row; "field" looks like the detail dialog's inputs. */
  variant?: "cell" | "field";
  /** Called with true while the popover is open, so the table can keep rows still. */
  onEditingChange?: (editing: boolean) => void;
};

/**
 * Date and time of a task, edited in place: click opens a popover with a month calendar,
 * a time box (may stay empty), "Hôm nay" / "Ngày mai", and "Xóa ngày". Every change is saved at once.
 */
export function DateCell({ task, now, variant = "cell", onEditingChange }: Props) {
  const [open, setOpen] = useState(false);
  const timeId = useId();
  // Scopes initial focus to THIS popup: another one may still be fading out in the DOM.
  const popupRef = useRef<HTMLDivElement>(null);
  const updateTask = usePlan((s) => s.updateTask);
  const when = formatWhen(task, now);
  const late = isLate(task, now);
  const today = toYmd(now);
  const set = (patch: Partial<Pick<PlanTask, "date" | "time">>) => updateTask(task.id, patch);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    onEditingChange?.(next);
  };

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        aria-haspopup="dialog"
        aria-label={`Ngày giờ: ${when || "chưa đặt"}${late ? ", quá hạn" : ""}. Bấm để sửa`}
        className={cn(
          "group/date relative inline-flex max-w-full cursor-pointer items-center gap-1.5 whitespace-nowrap tabular-nums",
          variant === "cell"
            ? "-mx-1.5 min-h-9 rounded-lg border-0 bg-transparent px-1.5 py-0 text-left hover:bg-track before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']"
            : "min-h-10 rounded-xl border border-card-line bg-card px-3 text-sm text-ink",
          open && variant === "cell" && "bg-track",
        )}
      >
        {when ? (
          <>
            <span>{when}</span>
            {late && <Icon d={PLAN_ICONS.alarm} size={15} aria-hidden="true" />}
          </>
        ) : (
          <span
            className={cn(
              "text-muted",
              variant === "cell" && "opacity-0 transition-opacity group-hover:opacity-70 group-focus-visible/date:opacity-70 motion-reduce:transition-none",
            )}
          >
            Thêm ngày
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent
        ref={popupRef}
        className="gap-2.5 p-3"
        initialFocus={() => popupRef.current?.querySelector<HTMLElement>('[data-ymd][tabindex="0"]') ?? true}
      >
        <MiniCalendar value={task.date} today={today} onSelect={(date) => set({ date })} />

        <div className="flex items-center gap-2 border-t border-card-line pt-2.5">
          <label htmlFor={timeId} className="text-[13px] font-semibold text-muted">
            Giờ
          </label>
          <input
            id={timeId}
            type="time"
            value={task.time}
            disabled={!task.date}
            title={task.date ? undefined : "Chọn ngày trước"}
            onChange={(e) => set({ time: e.target.value })}
            className="min-h-10 rounded-xl border border-card-line bg-card px-2.5 text-sm text-ink tabular-nums disabled:opacity-50"
          />
          <Button size="sm" disabled={!task.time} onClick={() => set({ time: "" })} className="px-3 text-[13px]">
            Bỏ giờ
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => set({ date: today })} className="px-3.5 text-[13px]">
            Hôm nay
          </Button>
          <Button size="sm" onClick={() => set({ date: addDaysYmd(today, 1) })} className="px-3.5 text-[13px]">
            Ngày mai
          </Button>
        </div>

        <Button
          variant="danger"
          size="sm"
          disabled={!task.date && !task.time}
          onClick={() => {
            set({ date: "", time: "" });
            changeOpen(false);
          }}
          className="self-start px-3.5 text-[13px]"
        >
          Xóa ngày
        </Button>
      </PopoverContent>
    </Popover>
  );
}
