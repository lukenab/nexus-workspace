"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { COLUMN_STEP, COLUMN_STEP_BIG, PLAN_COLUMNS } from "@/config/plan";
import { clampWidth, gridTemplate, nudgeWidth, tableMinWidth, type ColumnWidths } from "@/lib/plan-columns";
import { useUi } from "@/stores/ui-store";
import type { PlanColumnId } from "@/types/nexus";

type Props = {
  id: PlanColumnId;
  label: string;
  widths: ColumnWidths;
  /** The table element that carries the --plan-cols variable. */
  tableRef: RefObject<HTMLDivElement | null>;
};

/**
 * Drag handle on the right edge of a column header (a "window splitter"): drag with the mouse or
 * touch, or focus it and use ←/→ (Shift = bigger steps); double-click or Home resets the column.
 * While dragging only the CSS variable changes (no React re-render of every row); the width is
 * saved when the pointer is released.
 */
export function ColumnResizer({ id, label, widths, tableRef }: Props) {
  const setPlanCol = useUi((s) => s.setPlanCol);
  const resetPlanCol = useUi((s) => s.resetPlanCol);
  const drag = useRef<{ startX: number; startW: number; last: number } | null>(null);
  const [active, setActive] = useState(false);
  const spec = PLAN_COLUMNS.find((c) => c.id === id)!;
  const width = widths[id];

  /** Shows `px` for this column right away, without touching React state. */
  const preview = (px: number) => {
    const el = tableRef.current;
    if (!el) return;
    const next = { ...widths, [id]: px };
    el.style.setProperty("--plan-cols", gridTemplate(next));
    el.style.minWidth = `${tableMinWidth(next)}px`;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, startW: width, last: width };
    setActive(true);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    d.last = clampWidth(id, d.startW + (e.clientX - d.startX));
    preview(d.last);
  };

  const finish = () => {
    const d = drag.current;
    drag.current = null;
    setActive(false);
    if (d && d.last !== d.startW) setPlanCol(id, d.last);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? COLUMN_STEP_BIG : COLUMN_STEP;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setPlanCol(id, nudgeWidth(id, width, e.key === "ArrowRight" ? step : -step));
    } else if (e.key === "Home" || e.key === "Enter") {
      e.preventDefault();
      resetPlanCol(id);
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Đổi độ rộng cột ${label}`}
      aria-valuenow={width}
      aria-valuemin={spec.min}
      aria-valuemax={spec.max}
      tabIndex={0}
      data-active={active}
      title="Kéo để đổi độ rộng · nhấp đúp để đặt lại"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onDoubleClick={() => resetPlanCol(id)}
      onKeyDown={onKeyDown}
      onClick={(e) => e.stopPropagation()}
      className="group/resize absolute inset-y-0 -right-1.5 z-[2] w-3 cursor-col-resize touch-none outline-none"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-2 left-1/2 w-px -translate-x-1/2 bg-card-line transition-[background-color,width] group-hover/resize:w-0.5 group-hover/resize:bg-accent group-focus-visible/resize:w-0.5 group-focus-visible/resize:bg-accent group-data-[active=true]/resize:w-0.5 group-data-[active=true]/resize:bg-accent motion-reduce:transition-none"
      />
    </div>
  );
}
