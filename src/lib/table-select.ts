import { marksRemoveCol, marksRemoveRow, marksSetCell, widthsRemoveCol, type CellMarks } from "@/lib/note-blocks";

/**
 * Choosing cells of a table the way Word does (drag across cells, Shift+click, a row's or a column's bar, or text highlighted in a cell) and what the bar
 * above the choice does with them. Pure: the table block keeps the state and calls these.
 */
export type TableData = { rows: string[][]; widths?: number[]; marks?: CellMarks };
/** A block of cells, both corners included, with the smaller numbers first. */
export type CellRange = { r1: number; c1: number; r2: number; c2: number };

/** The block of cells between two cells, whichever was picked first. */
export const rangeBetween = (a: { r: number; c: number }, b: { r: number; c: number }): CellRange => ({ r1: Math.min(a.r, b.r), c1: Math.min(a.c, b.c), r2: Math.max(a.r, b.r), c2: Math.max(a.c, b.c) });
export const wholeRow = (r: number, cols: number): CellRange => ({ r1: r, r2: r, c1: 0, c2: cols - 1 });
export const wholeCol = (c: number, rows: number): CellRange => ({ r1: 0, r2: rows - 1, c1: c, c2: c });
export const inRange = (range: CellRange | null, r: number, c: number): boolean => !!range && r >= range.r1 && r <= range.r2 && c >= range.c1 && c <= range.c2;
/** The range kept inside a table that has changed (a cell may be gone); null when nothing is left of it. */
export function clampRange(range: CellRange | null, rows: number, cols: number): CellRange | null {
  if (!range || rows === 0 || cols === 0 || range.r1 >= rows || range.c1 >= cols) return null;
  return { r1: range.r1, c1: range.c1, r2: Math.min(range.r2, rows - 1), c2: Math.min(range.c2, cols - 1) };
}
export const rowsIn = (range: CellRange): number => range.r2 - range.r1 + 1;
export const colsIn = (range: CellRange): number => range.c2 - range.c1 + 1;

/** The table without the rows of `range`; null when that is every row (a table with no rows is no table, as in Word: the table goes). */
export function removeRows(table: TableData, range: CellRange): TableData | null {
  if (rowsIn(range) >= table.rows.length) return null;
  let marks = table.marks;
  for (let r = range.r2; r >= range.r1; r--) marks = marksRemoveRow(marks, r);
  return { rows: table.rows.filter((_, i) => i < range.r1 || i > range.r2), widths: table.widths, marks };
}
/** The table without the columns of `range`; null when that is every column. */
export function removeCols(table: TableData, range: CellRange): TableData | null {
  const cols = table.rows[0]?.length ?? 0;
  if (colsIn(range) >= cols) return null;
  let marks = table.marks;
  let widths = table.widths;
  for (let c = range.c2; c >= range.c1; c--) {
    marks = marksRemoveCol(marks, c);
    widths = widthsRemoveCol(widths, c);
  }
  return { rows: table.rows.map((row) => row.filter((_, i) => i < range.c1 || i > range.c2)), widths, marks };
}
/** The table with the text and the formatting of the cells in `range` taken out (the Delete key on chosen cells); the rows and columns stay. */
export function clearCells(table: TableData, range: CellRange): TableData {
  let marks = table.marks;
  const rows = table.rows.map((row, r) => row.map((cell, c) => (inRange(range, r, c) ? "" : cell)));
  for (let r = range.r1; r <= range.r2; r++) for (let c = range.c1; c <= range.c2; c++) marks = marksSetCell(marks, rows, r, c, []);
  return { rows, widths: table.widths, marks };
}
