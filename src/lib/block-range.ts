import { CHECK_ITEMS_MAX, CHECK_ITEM_MAX, blockText, convertBlock, frameOf, isFormattable, withFormat, type BlockKind } from "@/lib/note-blocks";
import { applyStyle, joinBlocks, spliceText, splitMarks, styleOfRange, withMarks, type StyleKey, type TextBlock } from "@/lib/note-marks";
import type { BlockFormat, FrameColor, NoteBlock } from "@/types/nexus";

/**
 * A selection that goes over several blocks of a note (each paragraph is a box of its own in the page, so the browser keeps a selection inside one
 * of them; components/notes/block-editor.tsx extends it across blocks and reads it back as this). `from` and `to` are in text blocks (a paragraph,
 * heading or quote), at a character offset; everything between them is inside the selection, whatever it is. Pure: these are the rules, the page only reads and shows.
 */
export type Pos = { i: number; off: number };
export type BlockRange = { from: Pos; to: Pos };

/** True when the selection goes over more than one block. */
export const isCross = (r: BlockRange) => r.from.i !== r.to.i;

const textAt = (blocks: NoteBlock[], i: number): TextBlock | null => {
  const b = blocks[i];
  return isFormattable(b) ? b : null;
};

/** What remains of the note when the selection is deleted: the text before it and the text after it become one block (with the format of the first), the blocks between go. */
export function deleteRange(blocks: NoteBlock[], r: BlockRange): { blocks: NoteBlock[]; caret: Pos } | null {
  const first = textAt(blocks, r.from.i);
  const last = textAt(blocks, r.to.i);
  if (!first || !last) return null;
  const merged = isCross(r) ? joinBlocks(spliceText(first, r.from.off, first.text.length, ""), spliceText(last, 0, r.to.off, "")) : spliceText(first, r.from.off, r.to.off, "");
  return { blocks: [...blocks.slice(0, r.from.i), merged, ...blocks.slice(r.to.i + 1)], caret: { i: r.from.i, off: r.from.off } };
}

/** The selection replaced by text (typing over it, a paste): the caret ends after the new text. */
export function replaceRange(blocks: NoteBlock[], r: BlockRange, text: string): { blocks: NoteBlock[]; caret: Pos } | null {
  const deleted = deleteRange(blocks, r);
  if (!deleted) return null;
  const block = textAt(deleted.blocks, deleted.caret.i);
  if (!block) return null;
  const next = spliceText(block, deleted.caret.off, deleted.caret.off, text);
  return { blocks: deleted.blocks.map((b, i) => (i === deleted.caret.i ? next : b)), caret: { i: deleted.caret.i, off: deleted.caret.off + text.length } };
}

/** A paragraph cut at the caret into two (Enter): what is after the caret goes to a new paragraph below, which keeps the format of a paragraph. Null for a block that is not text. */
export function splitAt(blocks: NoteBlock[], i: number, off: number): NoteBlock[] | null {
  const block = textAt(blocks, i);
  if (!block) return null;
  const [before, after] = splitMarks(block, off);
  const { b, i: it, u, c, a, f } = block;
  const keep: BlockFormat = block.k === "p" ? Object.fromEntries(Object.entries({ b, i: it, u, c, a, f }).filter(([, v]) => v !== undefined)) : f ? { f } : {}; // a new paragraph stays in the frame
  const left = withMarks<TextBlock>({ ...block, text: block.text.slice(0, off) }, before);
  const right = withMarks<TextBlock>({ k: "p", text: block.text.slice(off), ...keep }, after);
  return [...blocks.slice(0, i), left, right, ...blocks.slice(i + 1)];
}

/** The text blocks the selection touches, each with the part of it that is selected (the first from the start of the selection, the last to its end, the ones between whole). */
export function partsOf(blocks: NoteBlock[], r: BlockRange): { i: number; s: number; e: number; block: TextBlock }[] {
  const out: { i: number; s: number; e: number; block: TextBlock }[] = [];
  for (let i = r.from.i; i <= r.to.i; i++) {
    const block = textAt(blocks, i);
    if (!block) continue;
    out.push({ i, s: i === r.from.i ? r.from.off : 0, e: i === r.to.i ? r.to.off : block.text.length, block });
  }
  return out;
}

/** A style (bold, italic, underline, color, highlight, size) set on the selected text of every block, or the alignment on every block it touches. `undefined` takes it off. */
export function formatRange(blocks: NoteBlock[], r: BlockRange, key: keyof BlockFormat | "h" | "z", value: BlockFormat[keyof BlockFormat] | number | undefined): NoteBlock[] {
  const next = [...blocks];
  for (const { i, s, e, block } of partsOf(blocks, r)) {
    if (key === "a" || key === "f" || block.text.length === 0) {
      next[i] = withFormat(block, key as keyof BlockFormat, value as never);
      continue;
    }
    if (block.k === "h" && key === "b") continue; // a heading is bold already
    next[i] = applyStyle(block, s, e, key as StyleKey, value as never);
  }
  return next;
}

/** The frame every text block of the selection stands in, none when they differ or have none. */
export function sharedFrame(blocks: NoteBlock[], r: BlockRange): FrameColor | undefined {
  const frames = partsOf(blocks, r).map((p) => frameOf(p.block));
  return frames.length > 0 && frames.every((f) => f === frames[0]) ? frames[0] : undefined;
}

/** What the toolbar shows for the selection: a flag is on when every selected character of every block has it, a color or size when they all share it. */
export function styleOfBlocks(blocks: NoteBlock[], r: BlockRange): { b: boolean; i: boolean; u: boolean; c: string | undefined; h: string | undefined; z: number | undefined; zMixed: boolean } {
  const each = partsOf(blocks, r).map(({ block, s, e }) => styleOfRange(block, s, Math.max(e, s + 1)));
  if (each.length === 0) return { b: false, i: false, u: false, c: undefined, h: undefined, z: undefined, zMixed: false };
  const same = <T,>(get: (x: (typeof each)[number]) => T) => (each.every((x) => get(x) === get(each[0])) ? get(each[0]) : undefined);
  return { b: each.every((x) => x.b), i: each.every((x) => x.i), u: each.every((x) => x.u), c: same((x) => x.c), h: same((x) => x.h), z: same((x) => x.z), zMixed: each.some((x) => x.zMixed) || each.some((x) => x.z !== each[0].z) };
}

/** The selected text as plain text, one line for each block (a list: a line for each item, code as it is). */
export function textOfRange(blocks: NoteBlock[], r: BlockRange): string {
  const lines: string[] = [];
  for (let i = r.from.i; i <= r.to.i; i++) {
    const block = blocks[i];
    if (!block) continue;
    if (isFormattable(block)) lines.push(block.text.slice(i === r.from.i ? r.from.off : 0, i === r.to.i ? r.to.off : block.text.length));
    else lines.push(blockText(block));
  }
  return lines.join("\n");
}

/**
 * Turns the selected text into another kind of block, the way Word does with paragraphs: a list (bullets or numbers) takes every paragraph the selection touches, whole,
 * a line (a break inside a paragraph) is one item too, empty lines are left out; heading, quote and paragraph change each block they touch. Code takes exactly the
 * selected text (the part of the first and last paragraph before and after it stays a paragraph). Blocks that are not text are left as they are and cut a run in two.
 * `at` is the index of the block to put the caret in at its end (the last one made).
 */
export function convertRange(blocks: NoteBlock[], r: BlockRange, kind: BlockKind, make: (items: string[]) => NoteBlock): { blocks: NoteBlock[]; at: number } {
  const out: NoteBlock[] = blocks.slice(0, r.from.i);
  let at = Math.max(0, r.from.i);
  const flush = (run: { block: TextBlock; s: number; e: number }[]) => {
    if (run.length === 0) return;
    if (kind === "code") {
      const first = run[0];
      const last = run[run.length - 1];
      const head = first.block.text.slice(0, first.s);
      const tail = last.block.text.slice(last.e);
      const text = run.map((p) => p.block.text.slice(p.s, p.e)).join("\n");
      if (head.trim() !== "") out.push(spliceText(first.block, first.s, first.block.text.length, ""));
      out.push({ k: "code", text });
      at = out.length - 1;
      if (tail.trim() !== "") out.push(spliceText(last.block, 0, last.e, ""));
      return;
    }
    if (kind === "bullet" || kind === "number" || kind === "check") {
      // the lines the selection touches, whole (a paragraph can be a long text with line breaks): the lines of the first and last paragraph outside them stay a paragraph before and after the list
      const lineStart = (text: string, off: number) => text.lastIndexOf("\n", off - 1) + 1;
      const lineEnd = (text: string, off: number) => (text.indexOf("\n", off) < 0 ? text.length : text.indexOf("\n", off));
      const heads: TextBlock[] = [];
      const tails: TextBlock[] = [];
      const items = run.flatMap((part, k) => {
        const text = part.block.text;
        const a = k === 0 ? lineStart(text, part.s) : 0;
        const b = k === run.length - 1 ? lineEnd(text, part.e) : text.length;
        if (k === 0 && a > 0) heads.push(trimLines(cutAt(part.block, a)[0]));
        if (k === run.length - 1 && b < text.length) tails.push(trimLines(cutAt(part.block, b)[1]));
        return text.slice(a, b).split("\n").map((t) => t.trim()).filter(Boolean);
      }).slice(0, CHECK_ITEMS_MAX).map((t) => t.slice(0, CHECK_ITEM_MAX));
      if (items.length === 0) {
        for (const p of run) out.push(p.block);
        return;
      }
      for (const h of heads) if (h.text.trim() !== "") out.push(h);
      out.push(make(items));
      at = out.length - 1;
      for (const t of tails) if (t.text.trim() !== "") out.push(t);
      return;
    }
    for (const p of run) {
      out.push(convertBlock(p.block, kind));
      at = out.length - 1;
    }
  };
  let run: { block: TextBlock; s: number; e: number }[] = [];
  for (let i = r.from.i; i <= r.to.i && i < blocks.length; i++) {
    const block = blocks[i];
    if (isFormattable(block)) {
      run.push({ block, s: i === r.from.i ? r.from.off : 0, e: i === r.to.i ? r.to.off : block.text.length });
    } else {
      flush(run);
      run = [];
      out.push(block);
    }
  }
  flush(run);
  return { blocks: [...out, ...blocks.slice(r.to.i + 1)], at };
}

/** A text block cut in two at a character offset, each half keeping the format of the block and the marks of its characters. */
const cutAt = (block: TextBlock, at: number): [TextBlock, TextBlock] => {
  const [before, after] = splitMarks(block, at);
  return [withMarks<TextBlock>({ ...block, text: block.text.slice(0, at) }, before), withMarks<TextBlock>({ ...block, text: block.text.slice(at) }, after)];
};
/** The block without the line breaks at its start and its end (what is left of a selection that began or ended on a line break). */
const trimLines = (block: TextBlock): TextBlock => {
  const lead = /^\n*/.exec(block.text)?.[0].length ?? 0;
  const [, rest] = cutAt(block, lead);
  const tail = /\n*$/.exec(rest.text)?.[0].length ?? 0;
  return tail > 0 ? cutAt(rest, rest.text.length - tail)[0] : rest;
};

/**
 * Puts exactly the selected text in a frame (or takes it out of one: `color` undefined), the way a frame is drawn around what was selected and not around the whole paragraph. A paragraph
 * the selection covers only a part of is cut: the part before it and the part after it stay as they were (without the line breaks that separated them from the rest) and the selected part
 * gets the frame; a paragraph it covers whole just gets it. The blocks between the first and the last are whole. Returns the new blocks and the framed text as a selection, to select again.
 */
export function frameRange(blocks: NoteBlock[], r: BlockRange, color: FrameColor | undefined): { blocks: NoteBlock[]; range: BlockRange } {
  const out: NoteBlock[] = blocks.slice(0, r.from.i);
  let first = -1;
  let last = -1;
  const framed = (b: TextBlock) => {
    out.push(withFormat(b, "f", color) as TextBlock);
    last = out.length - 1;
    if (first < 0) first = last;
  };
  for (let i = r.from.i; i <= r.to.i && i < blocks.length; i++) {
    const block = blocks[i];
    if (!isFormattable(block)) {
      out.push(block);
      continue;
    }
    const s = i === r.from.i ? r.from.off : 0;
    const e = i === r.to.i ? r.to.off : block.text.length;
    if (s <= 0 && e >= block.text.length) {
      framed(block);
      continue;
    }
    const [head, rest] = cutAt(block, s);
    const [mid, tail] = cutAt(rest, e - s);
    const parts = { head: trimLines(head), mid: trimLines(mid), tail: trimLines(tail) };
    if (parts.mid.text.trim() === "") {
      out.push(block); // nothing but spaces selected: nothing to frame here
      continue;
    }
    if (parts.head.text.trim() !== "") out.push(parts.head);
    framed(parts.mid);
    if (parts.tail.text.trim() !== "") out.push(parts.tail);
  }
  out.push(...blocks.slice(r.to.i + 1));
  if (first < 0) return { blocks, range: r };
  return { blocks: out, range: { from: { i: first, off: 0 }, to: { i: last, off: (out[last] as TextBlock).text.length } } };
}
