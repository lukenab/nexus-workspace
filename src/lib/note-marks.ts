import type { NoteBlock, TextMark } from "@/types/nexus";

/**
 * Formatting of part of a text (bold, italic, underline, color of the characters between two places), as plain functions so the rules
 * can be tested. A paragraph, heading or quote keeps its text as a plain string and, next to it, `marks`: ranges over that string. The
 * format of the whole block (`b`, `i`, `u`, `c`, `a` on the block itself, from before marks existed) stays valid and is what a mark
 * that covers every character turns back into.
 */
export type TextBlock = Extract<NoteBlock, { k: "h" | "p" | "quote" }>;
export type Style = { b?: true; i?: true; u?: true; c?: string; h?: string; z?: number };
export type StyleKey = "b" | "i" | "u" | "c" | "h" | "z";
/** The styles a block can carry for its whole text (a highlight and a size never go to the block: they stay marks). */
const WHOLE_BLOCK: StyleKey[] = ["b", "i", "u", "c"];

/** The style of each character from the marks alone (a mark outside the text, or an empty one, is ignored; where two overlap the later one wins). */
export function stylesOf(length: number, marks: TextMark[] | undefined): Style[] {
  const styles: Style[] = Array.from({ length }, () => ({}));
  for (const m of marks ?? []) {
    for (let i = Math.max(0, m.s); i < Math.min(length, m.e); i++) {
      const st = styles[i];
      if (m.b) st.b = true;
      if (m.i) st.i = true;
      if (m.u) st.u = true;
      if (m.c) st.c = m.c;
      if (m.h) st.h = m.h;
      if (m.z) st.z = m.z;
    }
  }
  return styles;
}

const same = (a: Style, b: Style) => a.b === b.b && a.i === b.i && a.u === b.u && a.c === b.c && a.h === b.h && a.z === b.z;
const plain = (s: Style) => !s.b && !s.i && !s.u && !s.c && !s.h && !s.z;

/** Marks from the style of each character: neighbours with the same style are one mark, plain characters have none. */
export function marksOf(styles: Style[]): TextMark[] {
  const out: TextMark[] = [];
  let i = 0;
  while (i < styles.length) {
    const st = styles[i];
    let j = i + 1;
    while (j < styles.length && same(styles[j], st)) j++;
    if (!plain(st)) out.push({ s: i, e: j, ...(st.b ? { b: true as const } : {}), ...(st.i ? { i: true as const } : {}), ...(st.u ? { u: true as const } : {}), ...(st.c ? { c: st.c } : {}), ...(st.h ? { h: st.h } : {}), ...(st.z ? { z: st.z } : {}) });
    i = j;
  }
  return out;
}

/** The marks in their plain form: inside the text, in order, none overlapping, neighbours with the same style joined. */
export const normalizeMarks = (marks: TextMark[] | undefined, length: number): TextMark[] => marksOf(stylesOf(length, marks));

/** The style each character is shown with: the format of the whole block and the marks together. */
export function shownStyles(block: TextBlock): Style[] {
  const styles = stylesOf(block.text.length, block.marks);
  for (const st of styles) {
    if (block.b) st.b = true;
    if (block.i) st.i = true;
    if (block.u) st.u = true;
    if (block.c && !st.c) st.c = block.c;
  }
  return styles;
}

/** The block without its whole-block bold, italic, underline and color and without marks (alignment stays). */
function bare(block: TextBlock): TextBlock {
  const rest = { ...block } as Partial<TextBlock>;
  for (const key of ["b", "i", "u", "c", "marks"] as const) delete rest[key];
  return rest as TextBlock;
}

/** A block with this text and these styles for its characters: what every character has alike becomes the format of the whole block, the rest are marks. */
function fromStyles(base: TextBlock, text: string, styles: Style[]): TextBlock {
  const out: TextBlock = { ...bare(base), text };
  if (text.length > 0) {
    for (const key of WHOLE_BLOCK) {
      const first = styles[0]?.[key];
      if (first !== undefined && styles.every((st) => st[key] === first)) {
        (out as Record<string, unknown>)[key] = first;
        for (const st of styles) delete st[key];
      }
    }
  }
  const marks = marksOf(styles);
  if (marks.length > 0) out.marks = marks;
  return out;
}

const clampRange = (length: number, s: number, e: number): [number, number] => [Math.max(0, Math.min(s, length)), Math.max(0, Math.min(e, length))];

/**
 * The block with one style set on the characters from `s` to `e` (`undefined` takes it off). Works on a copy of what is shown, so
 * taking bold off part of a bold block is possible, and a style every character ends up with goes back to the whole block.
 */
export function applyStyle(block: TextBlock, s: number, e: number, key: StyleKey, value: true | string | number | undefined): TextBlock {
  const [from, to] = clampRange(block.text.length, s, e);
  if (from >= to) return block;
  const styles = shownStyles(block);
  for (let i = from; i < to; i++) {
    if (value === undefined) delete styles[i][key];
    else (styles[i] as Record<string, unknown>)[key] = value;
  }
  return fromStyles(block, block.text, styles);
}

/**
 * What the toolbar shows for the characters from `s` to `e`: a flag is on when every one of them has it, the color is the one they all
 * share. With nothing selected (`s` = `e`) it is the whole block, because that is what a button then acts on.
 */
export function styleOfRange(block: TextBlock, s: number, e: number): { b: boolean; i: boolean; u: boolean; c: string | undefined; h: string | undefined; z: number | undefined; zMixed: boolean } {
  const styles = shownStyles(block);
  const [from, to] = s === e ? [0, styles.length] : clampRange(styles.length, s, e);
  const part = styles.slice(from, to);
  if (part.length === 0) return { b: !!block.b, i: !!block.i, u: !!block.u, c: block.c, h: undefined, z: undefined, zMixed: false };
  const color = part[0].c;
  const light = part[0].h;
  const size = part[0].z;
  return { b: part.every((st) => st.b), i: part.every((st) => st.i), u: part.every((st) => st.u), c: part.every((st) => st.c === color) ? color : undefined, h: part.every((st) => st.h === light) ? light : undefined, z: part.every((st) => st.z === size) ? size : undefined, zMixed: !part.every((st) => st.z === size) };
}

/**
 * The block after the text from `s` to `e` is replaced by `inserted` (a paste, a line break): the marks after it move, the ones inside
 * it go, and the new text has the style of the character before it (typing at the end of a bold word goes on in bold).
 */
export function spliceText(block: TextBlock, s: number, e: number, inserted: string): TextBlock {
  const [from, to] = clampRange(block.text.length, s, e);
  const styles = stylesOf(block.text.length, block.marks);
  const inherit: Style = from > 0 ? styles[from - 1] : to > from ? styles[from] : {};
  const next = [...styles.slice(0, from), ...Array.from({ length: inserted.length }, () => ({ ...inherit })), ...styles.slice(to)];
  const text = block.text.slice(0, from) + inserted + block.text.slice(to);
  const out: TextBlock = { ...block, text };
  if (next.some((st) => !plain(st))) out.marks = marksOf(next);
  else delete out.marks;
  return out;
}

/** The marks of the two halves of a block cut at `at` (Enter): the text before it, and the text after it. */
export function splitMarks(block: TextBlock, at: number): [TextMark[], TextMark[]] {
  const styles = stylesOf(block.text.length, block.marks);
  return [marksOf(styles.slice(0, at)), marksOf(styles.slice(at))];
}

/**
 * The two blocks as one (Backspace at the start of the second): its text follows the first, each character keeping how it was shown,
 * and the alignment of the first stays.
 */
export function joinBlocks(first: TextBlock, second: TextBlock): TextBlock {
  return fromStyles(first, first.text + second.text, [...shownStyles(first), ...shownStyles(second)]);
}

/** The text split into runs of characters shown the same way (for drawing it). */
export type Run = { text: string; style: Style };
export function runsOf(text: string, marks: TextMark[] | undefined): Run[] {
  const styles = stylesOf(text.length, marks);
  const runs: Run[] = [];
  let i = 0;
  while (i < text.length) {
    let j = i + 1;
    while (j < text.length && same(styles[j], styles[i])) j++;
    runs.push({ text: text.slice(i, j), style: styles[i] });
    i = j;
  }
  return runs;
}

/** The block with these marks (none: the block without a `marks` field). */
export function withMarks<T extends TextBlock>(block: T, marks: TextMark[]): T {
  const out = { ...block };
  if (marks.length > 0) out.marks = marks;
  else delete out.marks;
  return out;
}
