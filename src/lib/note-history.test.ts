import { describe, expect, it } from "vitest";
import { HISTORY_GAP_MS, HISTORY_MAX, canRedo, canUndo, changeKind, firstDifference, record, redo, startHistory, undo, type Snapshot } from "@/lib/note-history";
import type { NoteBlock } from "@/types/nexus";

const snap = (blocks: NoteBlock[], title = "T", draft = ""): Snapshot => ({ title, draft, blocks });
const p = (text: string, rest: object = {}): NoteBlock => ({ k: "p", text, ...rest }) as NoteBlock;

describe("what kind of change it was", () => {
  it("title, draft and text of one block are typing; everything else is another kind", () => {
    expect(changeKind(snap([p("a")]), snap([p("a")], "T2"))).toBe("title");
    expect(changeKind(snap([p("a")]), snap([p("a")], "T", "x"))).toBe("draft");
    expect(changeKind(snap([p("a"), p("b")]), snap([p("a"), p("bc")]))).toBe("block:1");
    expect(changeKind(snap([p("a")]), snap([p("a", { b: true })]))).toBe("other");
    expect(changeKind(snap([p("a")]), snap([p("a"), p("b")]))).toBe("other");
    expect(changeKind(snap([p("a")]), snap([p("ab", { a: "center" })]))).toBe("other");
  });
  it("one cell of a table or one item of a checklist is typing; a new column or a tick is not", () => {
    const t = (rows: string[][], widths?: number[]): NoteBlock => ({ k: "table", rows, ...(widths ? { widths } : {}) });
    expect(changeKind(snap([t([["a", ""]])]), snap([t([["ab", ""]])]))).toBe("block:0");
    expect(changeKind(snap([t([["a", ""]])]), snap([t([["a", "", ""]])]))).toBe("other");
    expect(changeKind(snap([t([["a", ""]])]), snap([t([["a", ""]], [100, 120])]))).toBe("other");
    const c = (items: { t: string; done: boolean }[]): NoteBlock => ({ k: "check", items });
    expect(changeKind(snap([c([{ t: "a", done: false }])]), snap([c([{ t: "ab", done: false }])]))).toBe("block:0");
    expect(changeKind(snap([c([{ t: "a", done: false }])]), snap([c([{ t: "a", done: true }])]))).toBe("other");
  });
});

describe("going back and forward", () => {
  it("a change is a step and Ctrl+Z goes back to what it was", () => {
    let h = startHistory(snap([p("a")]));
    h = record(h, snap([p("a", { b: true })]), 1000);
    expect(canUndo(h)).toBe(true);
    h = undo(h);
    expect(h.present).toEqual(snap([p("a")]));
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(h.present).toEqual(snap([p("a", { b: true })]));
  });
  it("a burst of typing in one place is one step, a pause or another place is a new one", () => {
    let h = startHistory(snap([p("")]));
    h = record(h, snap([p("a")]), 1000);
    h = record(h, snap([p("ab")]), 1200);
    h = record(h, snap([p("abc")]), 1400);
    expect(h.past).toHaveLength(1);
    h = record(h, snap([p("abcd")]), 1400 + HISTORY_GAP_MS + 1);
    expect(h.past).toHaveLength(2);
    h = undo(h);
    expect(h.present).toEqual(snap([p("abc")]));
    h = undo(h);
    expect(h.present).toEqual(snap([p("")]));
  });
  it("a format right after typing is a step of its own", () => {
    let h = startHistory(snap([p("")]));
    h = record(h, snap([p("ab")]), 1000);
    h = record(h, snap([p("ab", { b: true })]), 1100);
    expect(h.past).toHaveLength(2);
  });
  it("typing after going back drops what could have been redone", () => {
    let h = startHistory(snap([p("a")]));
    h = record(h, snap([p("a", { i: true })]), 1000);
    h = undo(h);
    h = record(h, snap([p("ax")]), 5000);
    expect(canRedo(h)).toBe(false);
  });
  it("the same note again changes nothing, and an empty history has nothing to go back to", () => {
    const h = startHistory(snap([p("a")]));
    expect(record(h, snap([p("a")]), 1)).toBe(h);
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
  });
  it("keeps only the last steps", () => {
    let h = startHistory(snap([p("0")]));
    for (let i = 1; i <= HISTORY_MAX + 20; i++) h = record(h, snap([p("x", { a: i % 2 ? "center" : "right" }), p(String(i))]), i * 5000);
    expect(h.past.length).toBe(HISTORY_MAX);
  });
});

describe("where to put the caret after going back", () => {
  it("is the first block that differs, the draft line, or nowhere", () => {
    expect(firstDifference(snap([p("a"), p("b")]), snap([p("a"), p("B")]))).toBe(1);
    expect(firstDifference(snap([p("a"), p("b")]), snap([p("a")]))).toBe(0);
    expect(firstDifference(snap([p("a")], "T", "x"), snap([p("a")], "T", ""))).toBe(-1);
    expect(firstDifference(snap([p("a")]), snap([p("a")], "T2"))).toBeNull();
  });
});
