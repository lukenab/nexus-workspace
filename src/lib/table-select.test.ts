import { describe, expect, it } from "vitest";
import { cellMarks } from "@/lib/note-blocks";
import { clampRange, clearCells, colsIn, inRange, rangeBetween, removeCols, removeRows, rowsIn, wholeCol, wholeRow, type TableData } from "@/lib/table-select";

const bold = (from: number, to: number) => [{ s: from, e: to, b: true }];
const table = (): TableData => ({
  rows: [["a", "b", "c"], ["d", "e", "f"], ["g", "h", "i"], ["j", "k", "l"]],
  widths: [100, 120, 140],
  marks: [[[], [], []], [[], bold(0, 1) as never, []], [[], [], bold(0, 1) as never], [[], [], []]],
});

describe("a block of cells", () => {
  it("is the cells between two, whichever was first", () => {
    expect(rangeBetween({ r: 2, c: 1 }, { r: 0, c: 2 })).toEqual({ r1: 0, c1: 1, r2: 2, c2: 2 });
    expect(rangeBetween({ r: 1, c: 1 }, { r: 1, c: 1 })).toEqual({ r1: 1, c1: 1, r2: 1, c2: 1 });
  });
  it("is a whole row or a whole column", () => {
    expect(wholeRow(2, 3)).toEqual({ r1: 2, r2: 2, c1: 0, c2: 2 });
    expect(wholeCol(1, 4)).toEqual({ r1: 0, r2: 3, c1: 1, c2: 1 });
  });
  it("knows which cells it holds, and how many rows and columns", () => {
    const range = rangeBetween({ r: 1, c: 0 }, { r: 2, c: 1 });
    expect(inRange(range, 1, 0)).toBe(true);
    expect(inRange(range, 2, 1)).toBe(true);
    expect(inRange(range, 0, 0)).toBe(false);
    expect(inRange(range, 1, 2)).toBe(false);
    expect(inRange(null, 0, 0)).toBe(false);
    expect([rowsIn(range), colsIn(range)]).toEqual([2, 2]);
  });
  it("is cut back to a table that got smaller, and is gone when none of it is left", () => {
    expect(clampRange({ r1: 1, c1: 1, r2: 3, c2: 2 }, 3, 2)).toEqual({ r1: 1, c1: 1, r2: 2, c2: 1 });
    expect(clampRange({ r1: 3, c1: 0, r2: 3, c2: 1 }, 3, 2)).toBeNull();
    expect(clampRange(null, 3, 2)).toBeNull();
  });
});

describe("deleting the chosen rows and columns", () => {
  it("removes one row with its formatting, and the rows between and around stay in order", () => {
    const out = removeRows(table(), wholeRow(1, 3))!;
    expect(out.rows).toEqual([["a", "b", "c"], ["g", "h", "i"], ["j", "k", "l"]]);
    expect(cellMarks(out.marks, 1, 2)).toEqual(bold(0, 1)); // the marks of the row that was below came up with it
    expect(out.widths).toEqual([100, 120, 140]);
  });
  it("removes several rows at once", () => {
    const out = removeRows(table(), { r1: 1, r2: 2, c1: 0, c2: 2 })!;
    expect(out.rows).toEqual([["a", "b", "c"], ["j", "k", "l"]]);
    expect(out.marks).toBeUndefined(); // nothing formatted is left
  });
  it("removes the whole table when every row is chosen (nothing is left to keep)", () => {
    expect(removeRows(table(), { r1: 0, r2: 3, c1: 0, c2: 0 })).toBeNull();
  });
  it("removes one column with its width and formatting", () => {
    const out = removeCols(table(), wholeCol(1, 4))!;
    expect(out.rows).toEqual([["a", "c"], ["d", "f"], ["g", "i"], ["j", "l"]]);
    expect(out.widths).toEqual([100, 140]);
    expect(cellMarks(out.marks, 2, 1)).toEqual(bold(0, 1));
    expect(cellMarks(out.marks, 1, 1)).toEqual([]); // the bold cell was in the column that went
  });
  it("removes several columns at once, and the whole table when every column is chosen", () => {
    const out = removeCols(table(), { r1: 0, r2: 3, c1: 0, c2: 1 })!;
    expect(out.rows).toEqual([["c"], ["f"], ["i"], ["l"]]);
    expect(out.widths).toEqual([140]);
    expect(removeCols(table(), { r1: 0, r2: 3, c1: 0, c2: 2 })).toBeNull();
  });
  it("changes nothing of the table it was given", () => {
    const t = table();
    const before = JSON.stringify(t);
    removeRows(t, wholeRow(0, 3));
    removeCols(t, wholeCol(0, 4));
    clearCells(t, wholeRow(1, 3));
    expect(JSON.stringify(t)).toBe(before);
  });
});

describe("clearing the chosen cells (the Delete key)", () => {
  it("empties their text and formatting and keeps the rows, the columns and the widths", () => {
    const out = clearCells(table(), { r1: 1, r2: 2, c1: 1, c2: 2 });
    expect(out.rows).toEqual([["a", "b", "c"], ["d", "", ""], ["g", "", ""], ["j", "k", "l"]]);
    expect(out.widths).toEqual([100, 120, 140]);
    expect(out.marks).toBeUndefined();
  });
});
