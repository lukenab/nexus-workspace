import { TABLE_CELL_MAX, TABLE_COLS_MAX, TABLE_ROWS_MAX } from "@/lib/note-blocks";

/**
 * Turning text into the cells of a table, for the two quick ways to make one: selecting text and choosing "Chuyển thành bảng", and pasting
 * what was copied from a spreadsheet or a web table into a cell. The columns are told apart by what the text uses: Tab (what a spreadsheet
 * copies), a vertical bar (Markdown), two or more spaces, a semicolon, or a comma, the first of them that most lines have.
 */

const SEPARATORS: { name: "tab" | "pipe" | "spaces" | "semicolon" | "comma"; split: (line: string) => string[] }[] = [
  { name: "tab", split: (line) => line.split("\t") },
  { name: "pipe", split: (line) => line.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|") },
  { name: "spaces", split: (line) => line.trim().split(/\s{2,}/) },
  { name: "semicolon", split: (line) => line.split(";") },
  { name: "comma", split: (line) => line.split(",") },
];

export type ParsedTable = { rows: string[][]; separator: (typeof SEPARATORS)[number]["name"] | "lines" };

const isRuler = (cells: string[]) => cells.length > 0 && cells.every((c) => /^\s*:?-{2,}:?\s*$/.test(c));

/**
 * The cells of the text, or null when it is a single line with no separator (nothing to make a table of). Empty lines are skipped, cells are
 * trimmed and cut to the length of a cell, the rows are made as wide as the widest, and a table never gets more than its limits: what is
 * past the last column joins that column. Text with several lines and no separator becomes one column.
 */
export function parseTableText(text: string, limits: { rows?: number; cols?: number } = {}): ParsedTable | null {
  const maxRows = limits.rows ?? TABLE_ROWS_MAX;
  const maxCols = limits.cols ?? TABLE_COLS_MAX;
  const lines = text.replace(/\r\n?/g, "\n").split("\n").filter((line) => line.trim() !== "");
  if (lines.length === 0) return null;

  let separator: ParsedTable["separator"] = "lines";
  let rows: string[][] = lines.map((line) => [line.trim()]);
  for (const { name, split } of SEPARATORS) {
    const cells = lines.map(split);
    const withMany = cells.filter((c) => c.length > 1).length;
    if (withMany === 0 || withMany * 2 < lines.length) continue;
    separator = name;
    rows = cells.filter((c) => !(name === "pipe" && isRuler(c)));
    break;
  }
  if (separator === "lines" && lines.length < 2) return null;

  rows = rows.slice(0, maxRows).map((cells) => {
    const kept = cells.length > maxCols ? [...cells.slice(0, maxCols - 1), cells.slice(maxCols - 1).join(" ")] : cells;
    return kept.map((c) => c.trim().slice(0, TABLE_CELL_MAX));
  });
  const width = Math.max(...rows.map((r) => r.length));
  return { rows: rows.map((r) => [...r, ...Array.from({ length: width - r.length }, () => "")]), separator };
}

/**
 * The table with `grid` written into it from the cell (r, c) on (a paste from a spreadsheet): rows and columns are added when the data runs
 * past the end, up to the limits, and what does not fit is left out. Widths and marks of the cells keep their place.
 */
export function fillGrid(rows: string[][], r: number, c: number, grid: string[][]): string[][] {
  const wantRows = Math.min(TABLE_ROWS_MAX, Math.max(rows.length, r + grid.length));
  const wantCols = Math.min(TABLE_COLS_MAX, Math.max(rows[0]?.length ?? 0, c + Math.max(...grid.map((g) => g.length))));
  const out = Array.from({ length: wantRows }, (_, ri) => Array.from({ length: wantCols }, (_, ci) => rows[ri]?.[ci] ?? ""));
  grid.forEach((line, gi) =>
    line.forEach((cell, gj) => {
      if (r + gi < wantRows && c + gj < wantCols) out[r + gi][c + gj] = cell.slice(0, TABLE_CELL_MAX);
    }),
  );
  return out;
}
