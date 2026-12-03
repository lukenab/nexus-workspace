import type { BlockFormat, NoteBlock, TextMark } from "@/types/nexus";

/** The kinds of block a person can add to a note. A list with bullets is stored as a checklist with `bullet` on (so older versions still show it), but it is a kind of its own for the person. */
export type BlockKind = NoteBlock["k"] | "bullet";

/** The kind a block is for the person: a checklist with `bullet` is a list with bullets. */
export const kindOf = (b: NoteBlock): BlockKind => (b.k === "check" && b.bullet ? "bullet" : b.k);

/** A new table starts with this many rows and columns. */
export const TABLE_START_ROWS = 3;
export const TABLE_START_COLS = 3;
export const TABLE_ROWS_MAX = 30;
export const TABLE_COLS_MAX = 8;
export const TABLE_CELL_MAX = 500;

/** A table with this many rows and columns of empty cells (within the limits of a table). */
export const emptyTable = (rows: number, cols: number): NoteBlock => ({
  k: "table",
  rows: Array.from({ length: Math.max(1, Math.min(TABLE_ROWS_MAX, rows)) }, () => Array.from({ length: Math.max(1, Math.min(TABLE_COLS_MAX, cols)) }, () => "")),
});

/** An empty block of a kind (a checklist or a list with bullets starts with one empty item, a table with empty cells). */
export function emptyBlock(kind: BlockKind): NoteBlock {
  if (kind === "check") return { k: "check", items: [{ t: "", done: false }] };
  if (kind === "bullet") return { k: "check", bullet: true, items: [{ t: "", done: false }] };
  if (kind === "table") return { k: "table", rows: Array.from({ length: TABLE_START_ROWS }, () => Array.from({ length: TABLE_START_COLS }, () => "")) };
  return { k: kind, text: "" };
}

/** A block is empty when it has no text (a checklist: no item with text, a table: no cell with text). */
export function isEmptyBlock(b: NoteBlock): boolean {
  if (b.k === "check") return b.items.every((i) => i.t.trim() === "");
  if (b.k === "table") return b.rows.every((row) => row.every((cell) => cell.trim() === ""));
  return b.text.trim() === "";
}

/** The kinds of block whose whole text can be made bold, italic, underlined, colored and aligned. */
export const isFormattable = (b: NoteBlock | undefined): b is Extract<NoteBlock, { k: "h" | "p" | "quote" }> => b?.k === "h" || b?.k === "p" || b?.k === "quote";

/** The format (bold, italic, underline, color, alignment) a block carries, and nothing else. */
export function formatOf(block: NoteBlock): BlockFormat {
  if (!isFormattable(block)) return {};
  const { b, i, u, c, a } = block;
  return Object.fromEntries(Object.entries({ b, i, u, c, a }).filter(([, value]) => value !== undefined)) as BlockFormat;
}

/** What a block says as plain text (a checklist: one line per item; a table has none here). */
export function blockText(block: NoteBlock): string {
  if (block.k === "check") return block.items.map((item) => item.t).join("\n");
  if (block.k === "table") return "";
  return block.text;
}

/**
 * The same text as another kind of block: a paragraph, heading or quote keeps its format, code keeps the text only, and a checklist
 * has one item for each line. A table is never converted.
 */
export function convertBlock(block: NoteBlock, kind: BlockKind): NoteBlock {
  if (kindOf(block) === kind || block.k === "table" || kind === "table") return block;
  const text = blockText(block);
  if (kind === "check" || kind === "bullet") {
    // between a checklist and a list with bullets the items stay (a ticked item is no longer ticked in a list that has no boxes)
    if (block.k === "check") {
      return kind === "bullet" ? { k: "check", bullet: true, items: block.items.map((it) => ({ t: it.t, done: false })) } : { k: "check", items: block.items };
    }
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, CHECK_ITEMS_MAX);
    const items = (lines.length > 0 ? lines : [""]).map((t) => ({ t: t.slice(0, CHECK_ITEM_MAX), done: false }));
    return kind === "bullet" ? { k: "check", bullet: true, items } : { k: "check", items };
  }
  if (kind === "code") return { k: "code", text };
  return { ...formatOf(block), ...(isFormattable(block) && block.marks ? { marks: block.marks } : {}), k: kind, text };
}

/** What a button of the toolbar does to the block being written: turns it into that kind, or back into a paragraph when it already is. */
export const toggledKind = (block: NoteBlock, kind: BlockKind): NoteBlock => convertBlock(block, kindOf(block) === kind ? "p" : kind);

/** The colors of the palette (the first is "no color": the text color of the theme). Stored as hex, so they read the same on every device. */
export const TEXT_COLORS = ["#c2453c", "#d9822b", "#3a8a5a", "#3a73b8", "#7a56c4", "#8a6a3c"] as const;

/** The colors of the highlighter, stored as hex and drawn as a see-through tint, so the text stays readable in the dark theme too. */
export const HIGHLIGHT_COLORS = ["#f2c94c", "#f2994a", "#6fcf97", "#56ccf2", "#bb6bd9", "#eb5757"] as const;
/** The font sizes of the size menu, in pixels (the text of a note is TEXT_SIZE, which is what "Mặc định" gives back). */
export const FONT_SIZES = [12, 14, 16, 18, 20, 24, 32] as const;
/** The size of the text of a note, of a heading, and of the text in the cell of a table (what the size menu calls "Mặc định" for each). */
export const TEXT_SIZE = 16;
export const HEADING_SIZE = 21;
export const CELL_SIZE = 14;
export const defaultSizeOf = (block: NoteBlock | undefined): number => (block?.k === "h" ? HEADING_SIZE : block?.k === "table" ? CELL_SIZE : TEXT_SIZE);
/** The sizes of the menu for a block: the usual ones and its own default, in order. */
export const sizesFor = (block: NoteBlock | undefined): number[] => [...new Set([...FONT_SIZES, defaultSizeOf(block)])].sort((a, b) => a - b);
export const highlightCss = (hex: string) => `color-mix(in srgb, ${hex} 38%, transparent)`;

export type FormatKey = keyof BlockFormat;

/** The same block with one format changed: `undefined` (or false) takes it off, so a block that is plain again is stored plain. */
export function withFormat<K extends FormatKey>(block: NoteBlock, key: K, value: BlockFormat[K] | undefined): NoteBlock {
  if (!isFormattable(block)) return block;
  const next = { ...block } as Extract<NoteBlock, { k: "h" | "p" | "quote" }> & BlockFormat;
  if (value === undefined || value === false || (key === "a" && value === "left")) delete next[key];
  else (next as BlockFormat)[key] = value as never;
  return next;
}

/** Turns a flag (bold, italic, underline) on when it is off and off when it is on. */
export const toggledFormat = (block: NoteBlock, key: "b" | "i" | "u"): NoteBlock => withFormat(block, key, isFormattable(block) && block[key] ? undefined : true);

/** The same table with a row or a column added after `index` (or at the end), or removed; the table keeps at least one row and one column and stays within the limits. */
export function tableAddRow(rows: string[][], after = rows.length - 1): string[][] {
  if (rows.length >= TABLE_ROWS_MAX) return rows;
  const width = rows[0]?.length ?? TABLE_START_COLS;
  return [...rows.slice(0, after + 1), Array.from({ length: width }, () => ""), ...rows.slice(after + 1)];
}
export function tableAddCol(rows: string[][], after = (rows[0]?.length ?? 1) - 1): string[][] {
  if ((rows[0]?.length ?? 0) >= TABLE_COLS_MAX) return rows;
  return rows.map((row) => [...row.slice(0, after + 1), "", ...row.slice(after + 1)]);
}
export const tableRemoveRow = (rows: string[][], index: number): string[][] => (rows.length <= 1 ? rows : rows.filter((_, i) => i !== index));
export const tableRemoveCol = (rows: string[][], index: number): string[][] => ((rows[0]?.length ?? 0) <= 1 ? rows : rows.map((row) => row.filter((_, i) => i !== index)));
/** Column widths in pixels (set once a column is dragged). A column added or removed takes its width with it; without widths the columns share the room. */
export const COL_MIN = 48;
export const COL_MAX = 1200;
export const COL_NEW = 160;
export const clampWidth = (w: number) => Math.max(COL_MIN, Math.min(COL_MAX, Math.round(w)));
export const widthsAddCol = (widths: number[] | undefined, after: number): number[] | undefined => (widths ? [...widths.slice(0, after + 1), COL_NEW, ...widths.slice(after + 1)] : undefined);
export const widthsRemoveCol = (widths: number[] | undefined, index: number): number[] | undefined => (widths ? widths.filter((_, i) => i !== index) : undefined);
/** The widths with one column set (the others as they were); the table keeps as many widths as it has columns. */
export function widthsSet(widths: number[], index: number, width: number): number[] {
  return widths.map((w, i) => (i === index ? clampWidth(width) : w));
}
/**
 * Formatting of the text inside the cells of a table: `marks[row][col]` is the marks (lib/note-marks.ts) of that cell, in a grid the
 * same size as the rows; a table with nothing formatted has none (`undefined`). Every change to the rows has its twin here.
 */
export type CellMarks = TextMark[][][] | undefined;
const noMarks = (marks: TextMark[][][]): CellMarks => (marks.some((row) => row.some((cell) => cell.length > 0)) ? marks : undefined);
export const cellMarks = (marks: CellMarks, r: number, c: number): TextMark[] => marks?.[r]?.[c] ?? [];
export const marksAddRow = (marks: CellMarks, after: number): CellMarks => (marks ? [...marks.slice(0, after + 1), (marks[0] ?? []).map(() => []), ...marks.slice(after + 1)] : undefined);
export const marksAddCol = (marks: CellMarks, after: number): CellMarks => marks?.map((row) => [...row.slice(0, after + 1), [], ...row.slice(after + 1)]);
export const marksRemoveRow = (marks: CellMarks, index: number): CellMarks => (marks ? noMarks(marks.filter((_, i) => i !== index)) : undefined);
export const marksRemoveCol = (marks: CellMarks, index: number): CellMarks => (marks ? noMarks(marks.map((row) => row.filter((_, i) => i !== index))) : undefined);
/** The grid with the marks of one cell replaced (the grid is made to the size of `rows`). */
export const marksSetCell = (marks: CellMarks, rows: string[][], r: number, c: number, cell: TextMark[]): CellMarks =>
  noMarks(rows.map((row, ri) => row.map((_, ci) => (ri === r && ci === c ? cell : (marks?.[ri]?.[ci] ?? [])))));
/** The grid of marks made the size of `rows` (after cells were added to the table). */
export const marksFit = (marks: CellMarks, rows: string[][]): CellMarks => noMarks(rows.map((row, ri) => row.map((_, ci) => marks?.[ri]?.[ci] ?? [])));
export const tableSetCell = (rows: string[][], r: number, c: number, text: string): string[][] => rows.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? text : cell)) : row));

const ITEM = /^\s*(?:-\s*)?\[( |x|X)?\]\s?(.*)$/;
/** A line that starts a bullet: `- `, `* ` or `• ` and then the text. */
const BULLET = /^\s*[-*•]\s+(.*)$/;

/**
 * Turns what was typed in "Viết tiếp…" into a block: `# ` a heading, `> ` a quote, a fenced ``` text a code block, lines that
 * start with `[] ` (or `- [ ] `, `[x] `) a checklist, lines that all start with `- `, `* ` or `• ` a list with bullets, anything else a paragraph.
 * null when there is nothing but spaces.
 */
export function blockFromText(raw: string): NoteBlock | null {
  const text = raw.replace(/\s+$/, "");
  if (!text.trim()) return null;
  const fence = /^```[^\n]*\n?([\s\S]*?)\n?```?$/.exec(text.trim());
  if (text.trim().startsWith("```") && fence) return { k: "code", text: fence[1] };
  const heading = /^#{1,6}\s+(.*)$/.exec(text);
  if (heading && !text.includes("\n")) return { k: "h", text: heading[1].trim() };
  const quote = /^>\s?(.*)$/.exec(text);
  if (quote && !text.includes("\n")) return { k: "quote", text: quote[1].trim() };
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  const items = lines.map((l) => ITEM.exec(l));
  if (lines.length > 0 && items.every((m) => m !== null)) return { k: "check", items: items.map((m) => ({ t: (m as RegExpExecArray)[2].trim(), done: (m as RegExpExecArray)[1]?.toLowerCase() === "x" })) };
  const bullets = lines.map((l) => BULLET.exec(l));
  if (lines.length > 0 && bullets.every((m) => m !== null)) return { k: "check", bullet: true, items: bullets.slice(0, CHECK_ITEMS_MAX).map((m) => ({ t: (m as RegExpExecArray)[1].trim().slice(0, CHECK_ITEM_MAX), done: false })) };
  return { k: "p", text };
}

export const replaceBlock = (blocks: NoteBlock[], index: number, block: NoteBlock): NoteBlock[] => blocks.map((b, i) => (i === index ? block : b));
export const removeBlock = (blocks: NoteBlock[], index: number): NoteBlock[] => blocks.filter((_, i) => i !== index);
export const insertBlock = (blocks: NoteBlock[], index: number, block: NoteBlock): NoteBlock[] => [...blocks.slice(0, index), block, ...blocks.slice(index)];

/** The limits the server keeps (lib/api/note-schemas.ts), so the editor never builds a note the server would refuse. */
export const BLOCK_TEXT_MAX = 20_000;
export const CHECK_ITEM_MAX = 300;
export const CHECK_ITEMS_MAX = 200;
export const BLOCKS_MAX = 500;
