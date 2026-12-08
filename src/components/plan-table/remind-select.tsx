"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { onMenuKeys } from "@/components/plan-table/option-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SpanForm } from "@/components/ui/span-form";
import { ICONS } from "@/config/icons";
import { MUSIC_ICONS } from "@/config/music";
import { REMIND_SPAN_COPY, TASK_REMIND_OPTIONS } from "@/config/options";
import { beforeText } from "@/lib/remind-span";
import { cn } from "@/lib/utils";

const ROW =
  "flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border-0 bg-transparent px-2.5 text-left text-sm text-ink hover:bg-track focus-visible:bg-track focus-visible:outline-none";

/** The words for a task's `remind`: a listed choice, or "2 giờ trước" for one set with "Tùy chỉnh…". */
export const remindLabel = (value: number | null): string => TASK_REMIND_OPTIONS.find((o) => o.value === value)?.label ?? beforeText(value ?? 0);

/**
 * "Nhắc" of a task in the detail dialog: the choices of `TASK_REMIND_OPTIONS` (Theo cài đặt, Không nhắc, Đúng giờ, 5 phút trước … 1 ngày trước) and "Tùy chỉnh…", which turns the
 * list into the same box as in Cài đặt (a whole number of minutes, hours or days up to a week). A value set that way shows in the list, ticked, and on the button.
 */
export function RemindSelect({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const listed = TASK_REMIND_OPTIONS.some((o) => o.value === value);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) setCustom(false);
  };
  const pick = (v: number | null) => {
    onChange(v);
    changeOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        aria-label={`Nhắc: ${remindLabel(value)}`}
        className="flex min-h-10 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-card-line bg-card px-3 text-left text-sm font-semibold text-ink hover:bg-hover"
      >
        <span className="truncate">{remindLabel(value)}</span>
        <Icon d={MUSIC_ICONS.chevron} size={16} className="shrink-0 text-muted" />
      </PopoverTrigger>
      <PopoverContent align="start" className="min-w-[200px] p-2">
        {custom ? (
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setCustom(false)}
              className="flex min-h-10 cursor-pointer items-center gap-1.5 self-start rounded-lg border-0 bg-transparent pr-3 pl-1.5 text-sm font-bold text-ink hover:bg-track"
            >
              <Icon d={ICONS.chevronLeft} size={16} strokeWidth={2.2} />
              {REMIND_SPAN_COPY.custom}
            </button>
            <div className="px-1 pb-1">
              <SpanForm minutes={value !== null && value > 0 ? value : 0} onApply={pick} />
            </div>
          </div>
        ) : (
          <div role="radiogroup" aria-label="Nhắc" onKeyDown={onMenuKeys} className="flex flex-col gap-0.5">
            {TASK_REMIND_OPTIONS.map((o) => (
              <button key={String(o.value)} type="button" role="radio" data-nav aria-checked={o.value === value} onClick={() => pick(o.value)} className={ROW}>
                <span className="min-w-0 truncate">{o.label}</span>
                {o.value === value && <Icon d={ICONS.check} size={14} className="shrink-0" />}
              </button>
            ))}
            {!listed && (
              <button type="button" role="radio" data-nav aria-checked onClick={() => changeOpen(false)} className={ROW}>
                <span className="min-w-0 truncate">{remindLabel(value)}</span>
                <Icon d={ICONS.check} size={14} className="shrink-0" />
              </button>
            )}
            <button type="button" data-nav onClick={() => setCustom(true)} className={cn(ROW, "mt-1 border-t border-card-line font-semibold")}>
              {REMIND_SPAN_COPY.custom}…
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
