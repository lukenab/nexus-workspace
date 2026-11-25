import { describe, expect, it } from "vitest";
import { PLAN_COLUMNS, PLAN_LEAD_COL } from "@/config/plan";
import { clampWidth, gridTemplate, nudgeWidth, resolveWidths, tableMinWidth } from "@/lib/plan-columns";

describe("clampWidth", () => {
  it("keeps widths inside each column's limits and rounds", () => {
    expect(clampWidth("course", 10)).toBe(76);
    expect(clampWidth("course", 9999)).toBe(240);
    expect(clampWidth("title", 301.6)).toBe(302);
  });
});

describe("resolveWidths", () => {
  it("uses the defaults when nothing is saved", () => {
    const w = resolveWidths(undefined);
    for (const c of PLAN_COLUMNS) expect(w[c.id]).toBe(c.def);
  });

  it("keeps valid saved widths (clamped) and falls back for garbage", () => {
    const w = resolveWidths({ title: 420, course: 5, status: "wide", prio: NaN, when: null });
    expect(w.title).toBe(420);
    expect(w.course).toBe(76); // clamped up
    expect(w.status).toBe(156); // not a number
    expect(w.prio).toBe(116);
    expect(w.when).toBe(150);
    expect(w.note).toBe(300);
  });
});

describe("gridTemplate / tableMinWidth", () => {
  it("builds a template with a fixed lead column and a flexible last column", () => {
    const w = resolveWidths({ title: 400 });
    expect(gridTemplate(w)).toBe(`${PLAN_LEAD_COL}px 400px 104px 156px 116px 150px minmax(300px,1fr)`);
  });

  it("the minimum table width is the sum of every column", () => {
    const w = resolveWidths(undefined);
    expect(tableMinWidth(w)).toBe(PLAN_LEAD_COL + 300 + 104 + 156 + 116 + 150 + 300);
  });
});

describe("nudgeWidth", () => {
  it("moves by the delta and stops at the limits", () => {
    expect(nudgeWidth("status", 156, 10)).toBe(166);
    expect(nudgeWidth("status", 156, -40)).toBe(124); // 116 would be too narrow
    expect(nudgeWidth("status", 130, -40)).toBe(124);
    expect(nudgeWidth("status", 295, 40)).toBe(300);
  });
});
