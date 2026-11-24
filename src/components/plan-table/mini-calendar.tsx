"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { addDaysYmd, addMonthsYmd, monthWeeks } from "@/lib/plan-date";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

const longDate = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

type Props = {
  /** Selected day ('YYYY-MM-DD'), or '' for none. */
  value: string;
  /** Today ('YYYY-MM-DD'): outlined. */
  today: string;
  onSelect: (ymd: string) => void;
};

/**
 * Month grid, Monday first. One tab stop (the focused day); arrows move by day/week,
 * Home/End by week start/end, PageUp/PageDown by month, Enter/Space picks.
 */
export function MiniCalendar({ value, today, onSelect }: Props) {
  const [focus, setFocus] = useState(value || today);
  // The value changed from outside (quick buttons): show its month and make it the tab stop.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value) setFocus(value);
  }
  const weeks = useMemo(() => monthWeeks(focus), [focus]);
  const moved = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const [y, m] = focus.split("-");

  // After a keyboard move, DOM focus follows the focused day (it may be in another month).
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    gridRef.current?.querySelector<HTMLElement>(`[data-ymd="${focus}"]`)?.focus();
  }, [focus]);

  const go = (ymd: string) => {
    moved.current = true;
    setFocus(ymd);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const dow = (new Date(`${focus}T00:00`).getDay() + 6) % 7; // Monday = 0
    const next: Record<string, string> = {
      ArrowLeft: addDaysYmd(focus, -1),
      ArrowRight: addDaysYmd(focus, 1),
      ArrowUp: addDaysYmd(focus, -7),
      ArrowDown: addDaysYmd(focus, 7),
      Home: addDaysYmd(focus, -dow),
      End: addDaysYmd(focus, 6 - dow),
      PageUp: addMonthsYmd(focus, -1),
      PageDown: addMonthsYmd(focus, 1),
    };
    if (!(e.key in next)) return;
    e.preventDefault();
    go(next[e.key]);
  };

  return (
    <div className="flex w-[292px] max-w-full flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Tháng trước"
          onClick={() => setFocus(addMonthsYmd(focus, -1))}
          className="grid size-10 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-track"
        >
          <Icon d={ICONS.chevronLeft} size={18} strokeWidth={2} />
        </button>
        <span aria-live="polite" className="text-sm font-extrabold">
          Tháng {Number(m)}, {y}
        </span>
        <button
          type="button"
          aria-label="Tháng sau"
          onClick={() => setFocus(addMonthsYmd(focus, 1))}
          className="grid size-10 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-track"
        >
          <Icon d={ICONS.chevronRight} size={18} strokeWidth={2} />
        </button>
      </div>

      <div ref={gridRef} role="grid" aria-label={`Tháng ${Number(m)} năm ${y}`} onKeyDown={onKeyDown} className="flex flex-col gap-0.5">
        <div role="row" className="grid grid-cols-7">
          {WEEKDAYS.map((w) => (
            <div key={w} role="columnheader" className="py-1 text-center text-xs font-semibold text-muted">
              {w}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} role="row" className="grid grid-cols-7">
            {week.map((ymd) => {
              const inMonth = ymd.slice(0, 7) === `${y}-${m}`;
              const selected = ymd === value;
              const isToday = ymd === today;
              return (
                <div key={ymd} role="gridcell" aria-selected={selected} className="grid place-items-center">
                  <button
                    type="button"
                    data-ymd={ymd}
                    tabIndex={ymd === focus ? 0 : -1}
                    aria-label={longDate(ymd)}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => onSelect(ymd)}
                    className={cn(
                      "grid size-10 place-items-center rounded-full border-0 p-0 text-[13px] tabular-nums",
                      selected
                        ? "bg-accent font-bold text-accent-ink"
                        : cn("bg-transparent hover:bg-track", inMonth ? "font-semibold text-ink" : "font-normal text-muted"),
                      isToday && !selected && "ring-2 ring-accent ring-inset",
                    )}
                  >
                    {Number(ymd.slice(8))}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
