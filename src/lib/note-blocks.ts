import type { BlockFormat, NoteBlock } from "@/types/nexus";

/** The kinds of block a person can add to a note. */
export type BlockKind = NoteBlock["k"];

/** A new table starts with this many rows and columns. */
export const TABLE_START_ROWS = 3;
export const TABLE_START_COLS = 3;
export const TABLE_ROWS_MAX = 30;
export const TABLE_COLS_MAX = 8;
export const TABLE_CELL_MAX = 500;

/** An empty block of a kind (a checklist starts with one empty item, a table with empty cells). */
export function emptyBlock(kind: BlockKind): NoteBlock {
  if (kind === "check") return { k: "check", items: [{ t: "", done: false }] };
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

/** The colors of the palette (the first is "no color": the text color of the theme). Stored as hex, so they read the same on every device. */
export const TEXT_COLORS = ["#c2453c", "#d9822b", "#3a8a5a", "#3a73b8", "#7a56c4", "#8a6a3c"] as const;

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
export const tableSetCell = (rows: string[][], r: number, c: number, text: string): string[][] => rows.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? text : cell)) : row));

const ITEM = /^\s*(?:-\s*)?\[( |x|X)?\]\s?(.*)$/;

/**
 * Turns what was typed in "Viết tiếp…" into a block: `# ` a heading, `> ` a quote, a fenced ``` text a code block, lines that
 * start with `[] ` (or `- [ ] `, `[x] `) a checklist, anything else a paragraph. null when there is nothing but spaces.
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
  return { k: "p", text };
}

export const replaceBlock = (blocks: NoteBlock[], index: number, block: NoteBlock): NoteBlock[] => blocks.map((b, i) => (i === index ? block : b));
export const removeBlock = (blocks: NoteBlock[], index: number): NoteBlock[] => blocks.filter((_, i) => i !== index);
export const insertBlock = (blocks: NoteBlock[], index: number, block: NoteBlock): NoteBlock[] => [...blocks.slice(0, index), block, ...blocks.slice(index)];

/** Moves a block one place up (-1) or down (1); the same list when it is already at that end. */
export function moveBlock(blocks: NoteBlock[], index: number, step: -1 | 1): NoteBlock[] {
  const to = index + step;
  if (index < 0 || index >= blocks.length || to < 0 || to >= blocks.length) return blocks;
  const next = [...blocks];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** The limits the server keeps (lib/api/note-schemas.ts), so the editor never builds a note the server would refuse. */
export const BLOCK_TEXT_MAX = 20_000;
export const CHECK_ITEM_MAX = 300;
export const CHECK_ITEMS_MAX = 200;
export const BLOCKS_MAX = 500;
