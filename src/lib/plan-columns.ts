import { PLAN_COLUMNS, PLAN_LEAD_COL } from "@/config/plan";
import type { PlanColumnId } from "@/types/nexus";

/** Pure maths for the plan table's resizable columns. */

export type ColumnWidths = Record<PlanColumnId, number>;

const spec = (id: PlanColumnId) => PLAN_COLUMNS.find((c) => c.id === id)!;

/** Rounds and keeps a width inside the column's limits. */
export function clampWidth(id: PlanColumnId, px: number): number {
  const { min, max } = spec(id);
  return Math.max(min, Math.min(max, Math.round(px)));
}

/** Saved widths (possibly missing, stale or garbage) over the defaults, each clamped. */
export function resolveWidths(saved: Partial<Record<PlanColumnId, unknown>> | undefined): ColumnWidths {
  const out = {} as ColumnWidths;
  for (const c of PLAN_COLUMNS) {
    const v = saved?.[c.id];
    out[c.id] = typeof v === "number" && Number.isFinite(v) ? clampWidth(c.id, v) : c.def;
  }
  return out;
}

/** CSS grid-template-columns: fixed first column, fixed widths, and the last column takes the spare room. */
export function gridTemplate(w: ColumnWidths): string {
  const last = PLAN_COLUMNS.at(-1)!.id;
  const cols = PLAN_COLUMNS.map((c) => (c.id === last ? `minmax(${w[c.id]}px,1fr)` : `${w[c.id]}px`));
  return [`${PLAN_LEAD_COL}px`, ...cols].join(" ");
}

/** Narrowest the table can be before it scrolls sideways. */
export const tableMinWidth = (w: ColumnWidths) => PLAN_LEAD_COL + PLAN_COLUMNS.reduce((sum, c) => sum + w[c.id], 0);

/** One keyboard step: `delta` px wider (negative = narrower), within limits. */
export const nudgeWidth = (id: PlanColumnId, current: number, delta: number) => clampWidth(id, current + delta);
