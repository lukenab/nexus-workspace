"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent } from "react";
import { AutoText } from "@/components/notes/auto-text";
import { RichText } from "@/components/notes/rich-text";
import { Icon } from "@/components/icon";
import { TableBlock } from "@/components/notes/table-block";
import { EDITOR_COPY } from "@/config/notes";
import { ICONS } from "@/config/icons";
import { useFocusField } from "@/hooks/use-focus-field";
import { BLOCKS_MAX, BLOCK_TEXT_MAX, FRAME_HEX, cellMarks, emptyTable, marksSetCell, CHECK_ITEM_MAX, CHECK_ITEMS_MAX, blockFromText, convertBlock, defaultStyleOf, emptyBlock, formatOf, frameOf, insertBlock, isBulletStyle, isEmptyBlock, isFormattable, listBlock, markerOf, removeBlock, replaceBlock, toggledKind, unmarkItem, withFormat, withListStyle, type BlockKind } from "@/lib/note-blocks";
import { convertRange, deleteRange, formatRange, frameRange, isCross, replaceRange, sharedFrame, splitAt, styleOfBlocks, textOfRange, partsOf, type BlockRange } from "@/lib/block-range";
import { applyStyle, joinBlocks, marksOf, shownStyles, spliceText, splitMarks, styleOfRange, withMarks, type StyleKey, type TextBlock } from "@/lib/note-marks";
import { caretLine, isArea, placeCaret, type Field } from "@/lib/caret-lines";
import { caretAtPoint, extendSelection, getOffsets, rangeOffsets, readBlockRange, readDom, richOf, selectBlockRange, setOffsets } from "@/lib/rich-dom";
import { parseTableText } from "@/lib/table-text";
import { convertCaseRange, type CaseMode } from "@/lib/text-case";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";
import type { BlockFormat, FrameColor, ListStyle, Note, NoteBlock } from "@/types/nexus";

/** The look of a block of text that was formatted (the whole block: bold, italic, underline, color, alignment). */
const formatStyle = (b: BlockFormat): CSSProperties => ({
  fontWeight: b.b ? 700 : undefined,
  fontStyle: b.i ? "italic" : undefined,
  textDecoration: b.u ? "underline" : undefined,
  color: b.c,
  textAlign: b.a,
});

/** `focusAt(DRAFT)` is the empty line at the end of the note. */
const DRAFT = -1;
type FocusRequest = { i: number; end: boolean; pos?: number; to?: number; cell?: string; /** Select over blocks: from `pos` in block `i` to this place in a later block. */ rangeTo?: { i: number; off: number }; n: number };
/** The editor on the page (where the selection over several blocks is read from). */
const editorRoot = () => document.querySelector<HTMLElement>("[data-block-editor]");
/** The selection over more than one block of the note, if there is one. */
const crossRange = (): BlockRange | null => {
  const root = editorRoot();
  const r = root && readBlockRange(root);
  return r && isCross(r) ? r : null;
};
/** What the toolbar shows for the block being written: nothing is on. */
const NO_STYLE = { b: false, i: false, u: false, c: undefined as string | undefined, h: undefined as string | undefined, z: undefined as number | undefined, zMixed: false };
type CheckItems = Extract<NoteBlock, { k: "check" }>["items"];

/**
 * What the person is doing in the text of a note: the block being written (the toolbar changes its kind or its format), what Enter and
 * Backspace do (Enter splits a block, Backspace in an empty one removes it and goes to the one before), and where the focus goes next.
 * The toolbar sits under the whole editor (note-editor.tsx), the blocks above it (BlockEditor), so the two share this.
 */
export function useNoteBlocks(note: Note) {
  const updateNote = useNotes((s) => s.updateNote);
  const { blocks, draft } = note;
  const [active, setActive] = useState<number | null>(null);
  const [request, setRequest] = useState<FocusRequest | null>(null);
  const focusAt = (i: number, end = false, pos?: number, to?: number, cell?: string, rangeTo?: { i: number; off: number }) => setRequest((r) => ({ i, end, pos, to, cell, rangeTo, n: (r?.n ?? 0) + 1 }));
  /** The selection over several blocks, kept for what the toolbar shows (the actions read it again from the page). */
  const [range, setRange] = useState<BlockRange | null>(null);
  const onRange = useCallback((next: BlockRange | null) => setRange((p) => (p === next || (p && next && p.from.i === next.from.i && p.from.off === next.from.off && p.to.i === next.to.i && p.to.off === next.to.off) ? p : next)), []);
  /** Selects the same text again after a change (the blocks are drawn again, which drops the selection). */
  const reselect = (r: BlockRange) => focusAt(r.from.i, false, r.from.off, undefined, undefined, r.to);
  /** The cell of a table the caret is in (the toolbar formats the text in it). */
  const [cell, setCell] = useState<{ r: number; c: number } | null>(null);
  /** The selection in the text being written (a block, or DRAFT for the "Viết tiếp" line), as character offsets; the buttons act on it. */
  const [sel, setSel] = useState<{ i: number; s: number; e: number; cell?: string } | null>(null);
  const selRef = useRef(sel);
  const onSelect = useCallback((i: number, s: number, e: number, inCell?: string) => {
    const next = { i, s, e, cell: inCell };
    selRef.current = next;
    setSel((p) => (p && p.i === i && p.s === s && p.e === e && p.cell === inCell ? p : next));
  }, []);
  /** The selected range of the block (or of the draft line), null when only a caret is there. */
  const rangeOf = (i: number, inCell?: string): [number, number] | null => {
    // what the page says now (the event that keeps `sel` up to date may not have arrived yet), else the last place the selection was in the text
    let at: { s: number; e: number } | null = null;
    if (i === DRAFT) {
      const box = document.getElementById("nx-ed-draft") as HTMLTextAreaElement | null;
      if (box && document.activeElement === box) at = { s: box.selectionStart, e: box.selectionEnd };
    } else {
      const el = document.querySelector<HTMLElement>(`[data-block="${i}"] [data-rich]${inCell ? `[data-cell="${inCell}"]` : ""}`);
      at = el ? getOffsets(el) : null;
    }
    const r = selRef.current;
    if (!at && r && r.i === i && r.cell === inCell) at = r;
    return at && at.e > at.s ? [at.s, at.e] : null;
  };
  const full = blocks.length >= BLOCKS_MAX;
  const current = active !== null ? blocks[active] : undefined;
  /** The text of the cell of a table the caret is in, as a block of text (its own text and marks), when it is in one. */
  const cellText: TextBlock | null =
    current?.k === "table" && cell && current.rows[cell.r]?.[cell.c] !== undefined
      ? { k: "p", text: current.rows[cell.r][cell.c], ...(cellMarks(current.marks, cell.r, cell.c).length > 0 ? { marks: cellMarks(current.marks, cell.r, cell.c) } : {}) }
      : null;
  const cellKey = cell ? `${cell.r},${cell.c}` : undefined;
  /** Formatting works on a paragraph, a heading or a quote, on the text of a cell of a table, and on the line being typed at the end (it becomes a paragraph). */
  const canFormat = range !== null || active === null || isFormattable(current) || cellText !== null;

  const save = (next: NoteBlock[], clearDraft = false) => updateNote(note.id, clearDraft ? { blocks: next, draft: "" } : { blocks: next });
  const insert = (block: NoteBlock, at: number, clearDraft: boolean) => {
    if (full) return;
    save(insertBlock(blocks, at, block), clearDraft);
    setActive(at);
    focusAt(at, block.k !== "table");
  };

  /** A table of this size (the picker of the toolbar), after the block being written. */
  const insertTable = (rows: number, cols: number) => insert(emptyTable(rows, cols), active === null ? blocks.length : Math.min(active + 1, blocks.length), false);

  /**
   * The text selected in the note, made into a table when it has columns (lib/table-text.ts): `rows` x `cols` is what it would be, and
   * `apply` puts the table where the text was (the text of the paragraphs it covered goes, what was before and after it stays).
   * Null when nothing is selected, the selection goes over something that is not text, or it is not worth a table.
   */
  const selectionAsTable = (): { rows: number; cols: number; apply: () => void } | null => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
    const range = sel.getRangeAt(0);
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-block] > [data-rich]")).filter((el) => range.intersectsNode(el));
    const parts = els.map((el) => ({ i: Number(el.parentElement?.getAttribute("data-block")), ...rangeOffsets(el, range) })).filter((p) => p.e > p.s);
    if (parts.length === 0) return null;
    const first = parts[0];
    const last = parts[parts.length - 1];
    for (let i = first.i; i <= last.i; i++) if (!isFormattable(blocks[i])) return null;
    const text = parts.map((p) => (blocks[p.i] as TextBlock).text.slice(p.s, p.e)).join("\n");
    const table = parseTableText(text);
    if (!table) return null;
    return {
      rows: table.rows.length,
      cols: table.rows[0].length,
      apply: () => {
        const b1 = blocks[first.i] as TextBlock;
        const b2 = blocks[last.i] as TextBlock;
        const head = spliceText(b1, first.s, b1.text.length, "");
        const tail = spliceText(b2, 0, last.e, "");
        const before = head.text.trim() ? [head] : [];
        const after = tail.text.trim() ? [tail] : [];
        const next: NoteBlock[] = [...blocks.slice(0, first.i), ...before, { k: "table", rows: table.rows }, ...after, ...blocks.slice(last.i + 1)];
        if (next.length > BLOCKS_MAX) return;
        save(next);
        setActive(first.i + before.length);
        focusAt(first.i + before.length);
      },
    };
  };

  /** The buttons of the toolbar: heading, checklist, quote and code turn the block being written into that kind (again: back to a paragraph); a table goes after it. */
  const choose = (kind: BlockKind) => {
    if (kind === "table") return insert(emptyBlock("table"), active === null ? blocks.length : Math.min(active + 1, blocks.length), false);
    // text selected over several paragraphs (or, for code, part of one): the selection itself is what changes
    const root = editorRoot();
    const sel = root && readBlockRange(root);
    if (sel && (isCross(sel) || kind === "code" || (isListKind(kind) && partOfBlock(sel)))) return applyToRange(sel, kind);
    if (active !== null && current && current.k !== "table") {
      save(replaceBlock(blocks, active, toggledKind(current, kind)));
      focusAt(active, true);
      return;
    }
    const fromDraft = active === null && draft.trim() !== "";
    const block = convertBlock({ k: "p", text: fromDraft ? draft.replace(/\s+$/, "") : "" }, kind);
    insert(block, active === null ? blocks.length : Math.min(active + 1, blocks.length), fromDraft);
  };

  /** A selection inside one paragraph that does not cover all of it (the lines of a long paragraph: a list or a frame is made of what is selected, not of the whole paragraph). */
  const partOfBlock = (sel: BlockRange): boolean => {
    const block = blocks[sel.from.i];
    return !isCross(sel) && isFormattable(block) && (sel.from.off > 0 || sel.to.off < block.text.length);
  };
  const isListKind = (kind: BlockKind) => kind === "bullet" || kind === "number" || kind === "check";

  /**
   * The selected text made into another kind of block (lib/block-range.ts): lists take the paragraphs it touches, code takes the selected text, heading and quote change
   * the paragraphs (all of them already that kind: back to paragraphs). `style` is the look of a list from the gallery of the toolbar.
   */
  const applyToRange = (r: BlockRange, kind: BlockKind, style?: ListStyle) => {
    const same = kind === "h" || kind === "quote" ? partsOf(blocks, r).every((p) => p.block.k === kind) : false;
    const as: BlockKind = same ? "p" : kind;
    const make = (items: string[]): NoteBlock => (as === "check" ? { k: "check", items: items.map((t) => ({ t, done: false })) } : listBlock(items, style ?? defaultStyleOf(as === "number" ? "number" : "bullet")));
    const res = convertRange(blocks, r, as, make);
    if (res.blocks.length > BLOCKS_MAX) return;
    save(res.blocks);
    setActive(res.at);
    focusAt(res.at, true);
  };

  /** A style of the gallery of lists: the list being written changes how its items are marked; selected paragraphs, or the block being written, become a list in it. */
  const chooseList = (style: ListStyle) => {
    const kind: BlockKind = isBulletStyle(style) ? "bullet" : "number";
    const root = editorRoot();
    const sel = root && readBlockRange(root);
    if (sel && (isCross(sel) || partOfBlock(sel))) return applyToRange(sel, kind, style);
    if (active !== null && current && current.k !== "table") {
      save(replaceBlock(blocks, active, withListStyle(current, style)));
      focusAt(active, true);
      return;
    }
    const fromDraft = active === null && draft.trim() !== "";
    insert(withListStyle({ k: "p", text: fromDraft ? draft.replace(/\s+$/, "") : "" }, style), active === null ? blocks.length : Math.min(active + 1, blocks.length), fromDraft);
  };

  /** Ctrl+A: every block of text. False when there is only one box of text (the browser selects what is in it). */
  const selectAll = (): boolean => {
    const root = editorRoot();
    const texts = blocks.flatMap((b, i) => (isFormattable(b) ? [i] : []));
    if (!root || texts.length < 2) return false;
    const last = blocks[texts[texts.length - 1]] as TextBlock;
    return selectBlockRange(root, { i: texts[0], off: 0 }, { i: texts[texts.length - 1], off: last.text.length });
  };

  /** Deleting, or typing over, a selection that goes over several blocks: it is one block afterwards (the text before it and the text after it, joined). False when there is no such selection. */
  const overwrite = (text: string | null): boolean => {
    const r = crossRange();
    const res = r && (text === null ? deleteRange(blocks, r) : replaceRange(blocks, r, text));
    if (!res) return false;
    save(res.blocks);
    setActive(res.caret.i);
    focusAt(res.caret.i, false, res.caret.off);
    return true;
  };
  /** Enter over such a selection: it is deleted and the paragraph is cut where it was. */
  const enterOver = (): boolean => {
    const r = crossRange();
    const deleted = r && deleteRange(blocks, r);
    const cut = deleted && splitAt(deleted.blocks, deleted.caret.i, deleted.caret.off);
    if (!deleted || !cut || cut.length > BLOCKS_MAX) return false;
    save(cut);
    setActive(deleted.caret.i + 1);
    focusAt(deleted.caret.i + 1);
    return true;
  };
  /** The text of a selection over several blocks (for copy and cut), null when there is none. */
  const selectedText = (): string | null => {
    const r = crossRange();
    return r ? textOfRange(blocks, r) : null;
  };

  /** What the toolbar shows: for the selection (every character has it), or the whole block when nothing is selected. */
  const textNow: TextBlock | null = active !== null && isFormattable(current) ? current : cellText;
  const here = sel && sel.i === active && sel.cell === (current?.k === "table" ? cellKey : undefined) ? sel : null;
  /** The frame the block being written (or all the blocks selected) stands in. */
  const frame = range ? sharedFrame(blocks, range) : frameOf(current);
  const style = range ? styleOfBlocks(blocks, range) : textNow ? styleOfRange(textNow, here ? here.s : 0, here ? here.e : 0) : NO_STYLE;

  /**
   * A format from the toolbar or a key: on the selected characters, or on the whole text when nothing is selected. Alignment is always
   * the whole block. On the "Viết tiếp" line it makes a block of what is typed there.
   */
  const format = (key: keyof BlockFormat | "h" | "z", value: BlockFormat[keyof BlockFormat] | number | undefined) => {
    if (key === "f") {
      // a frame goes around what is selected, not around the whole paragraph it is in (a paragraph can be a long text with line breaks)
      const root = editorRoot();
      const sel = root && readBlockRange(root);
      if (sel) {
        const res = frameRange(blocks, sel, value as FrameColor | undefined);
        if (res.blocks.length <= BLOCKS_MAX) {
          save(res.blocks);
          reselect(res.range);
        }
        return;
      }
    }
    const over = crossRange();
    if (over) {
      save(formatRange(blocks, over, key, value));
      reselect(over);
      return;
    }
    const range = (block: TextBlock, i: number): [number, number] | null => (key === "a" || key === "f" || block.text.length === 0 ? null : rangeOf(i));
    const apply = (block: TextBlock, r: [number, number] | null): NoteBlock => {
      if (key === "h" || key === "z") return r ? applyStyle(block, r[0], r[1], key, value as never) : applyStyle(block, 0, block.text.length, key, value as never);
      if (key === "a" || key === "f" || block.text.length === 0) return withFormat(block, key, value as never);
      return applyStyle(block, r ? r[0] : 0, r ? r[1] : block.text.length, key as StyleKey, value as never);
    };
    if (active !== null && current?.k === "table") {
      // the text of a cell: bold, italic, underline, color, highlight on the selection or the whole cell (alignment is not for cells)
      if (!cell || !cellText || key === "a" || key === "f" || cellText.text.length === 0) return;
      const r = rangeOf(active, cellKey);
      const next = applyStyle(cellText, r ? r[0] : 0, r ? r[1] : cellText.text.length, key as StyleKey, value as never) as TextBlock;
      const grid = marksSetCell(current.marks, current.rows, cell.r, cell.c, marksOf(shownStyles(next)));
      const table = { ...current };
      if (grid) table.marks = grid;
      else delete table.marks;
      save(replaceBlock(blocks, active, table));
      if (r) focusAt(active, false, r[0], r[1], cellKey);
      return;
    }
    if (active !== null) {
      if (!current || !isFormattable(current) || (current.k === "h" && key === "b")) return;
      const r = range(current, active);
      save(replaceBlock(blocks, active, apply(current, r)));
      if (r) focusAt(active, false, r[0], r[1]);
      return;
    }
    const parsed = blockFromText(draft);
    const base: TextBlock = parsed && isFormattable(parsed) ? parsed : { k: "p", text: draft.replace(/\s+$/, "") };
    const keepRange = base.k === "p" && base.text === draft.replace(/\s+$/, "");
    const r = keepRange ? range(base, DRAFT) : null;
    insert(apply(base, r && r[1] <= base.text.length ? r : null), blocks.length, true);
  };

  /**
   * The "Aa" menu: capitals, small letters or a capital at the start of every word, on the selected text or on all of the text being
   * written (a paragraph, a cell, or the "Viết tiếp" line). The letters change, so the marks stay where they are.
   */
  const changeCase = (mode: CaseMode) => {
    const over = crossRange();
    if (over) {
      const next = [...blocks];
      for (const { i, s, e, block } of partsOf(blocks, over)) next[i] = { ...block, text: convertCaseRange(block.text, s, e, mode) };
      save(next);
      reselect(over);
      return;
    }
    if (active === null) {
      const r = rangeOf(DRAFT);
      if (draft === "") return;
      updateNote(note.id, { draft: convertCaseRange(draft, r ? r[0] : 0, r ? r[1] : 0, mode) });
      if (r) focusAt(DRAFT, false, r[0], r[1]);
      return;
    }
    if (current?.k === "table") {
      if (!cell || !cellText || cellText.text === "") return;
      const r = rangeOf(active, cellKey);
      const text = convertCaseRange(cellText.text, r ? r[0] : 0, r ? r[1] : 0, mode);
      save(replaceBlock(blocks, active, { ...current, rows: current.rows.map((row, ri) => (ri === cell.r ? row.map((c, ci) => (ci === cell.c ? text : c)) : row)) }));
      if (r) focusAt(active, false, r[0], r[1], cellKey);
      return;
    }
    if (!current || !isFormattable(current) || current.text === "") return;
    const r = rangeOf(active);
    save(replaceBlock(blocks, active, { ...current, text: convertCaseRange(current.text, r ? r[0] : 0, r ? r[1] : 0, mode) }));
    if (r) focusAt(active, false, r[0], r[1]);
  };

  /** Ctrl+B, Ctrl+I and Ctrl+U: on when it is not on for the selection, off when it is. */
  const toggle = (key: "b" | "i" | "u") => {
    const over = crossRange();
    if (over) {
      format(key, styleOfBlocks(blocks, over)[key] ? undefined : true);
      return;
    }
    const on = active !== null && textNow ? (() => { const r = rangeOf(active, current?.k === "table" ? cellKey : undefined); return styleOfRange(textNow, r ? r[0] : 0, r ? r[1] : 0)[key]; })() : false;
    format(key, on ? undefined : true);
  };

  const removeAt = (i: number) => {
    save(removeBlock(blocks, i));
    if (blocks.length <= 1) focusAt(DRAFT);
    else focusAt(Math.max(0, i - 1), i > 0);
  };

  /** Enter in a paragraph, heading or quote: what is after the caret goes to a new paragraph below (which keeps the format of a paragraph); a selection is replaced. */
  const split = (i: number, s: number, e: number) => {
    const block = blocks[i];
    if (full || !isFormattable(block)) return;
    const cut = spliceText(block, s, e, "");
    const [before, after] = splitMarks(cut, s);
    const left = withMarks({ ...cut, text: cut.text.slice(0, s) }, before);
    const right = withMarks<TextBlock>({ k: "p", text: cut.text.slice(s), ...(block.k === "p" ? formatOf(block) : block.f ? { f: block.f } : {}) }, after);
    save(insertBlock(replaceBlock(blocks, i, left), i + 1, right));
    focusAt(i + 1);
  };

  /** Backspace at the very start of a paragraph, heading or quote: its text joins the block before (when that is one of the three too). */
  const joinPrevious = (i: number) => {
    const before = blocks[i - 1];
    const block = blocks[i];
    if (i === 0 || !isFormattable(before) || !isFormattable(block)) return false;
    save(removeBlock(replaceBlock(blocks, i - 1, joinBlocks(before, block)), i));
    focusAt(i - 1, false, before.text.length);
    return true;
  };

  /** Enter on the empty last item of a checklist or a list with bullets: the item goes, and a paragraph starts below the list. */
  const exitList = (i: number, items: CheckItems) => {
    const block = blocks[i];
    if (full || block?.k !== "check") return;
    save(insertBlock(replaceBlock(blocks, i, { ...block, items }), i + 1, emptyBlock("p")));
    focusAt(i + 1);
  };

  /** "Đổi thành khung chữ" for a frame of code: each line becomes a paragraph in a gray frame (empty lines go), with the same text, so it can be formatted and read in the usual type. */
  const codeToFrame = (i: number, text: string) => {
    const lines = text.split("\n").filter((l) => l.trim() !== "");
    const paragraphs: NoteBlock[] = (lines.length > 0 ? lines : [""]).map((t) => ({ k: "p", text: t, f: "gray" }));
    const next = [...blocks.slice(0, i), ...paragraphs, ...blocks.slice(i + 1)];
    if (next.length > BLOCKS_MAX) return;
    save(next);
    setActive(i + paragraphs.length - 1);
    focusAt(i + paragraphs.length - 1, true);
  };

  /**
   * The button "Khung": one click puts the block being written (or every paragraph selected) in a gray frame, which is the default way to set text apart; again takes it out.
   * On a frame of code it turns the code into text in a frame. The other colors, and code, are in the menu beside the button.
   */
  const toggleFrame = () => {
    if (active !== null && current?.k === "code" && !crossRange()) return codeToFrame(active, current.text);
    format("f", frame ? undefined : "gray");
  };

  /** "- ", "* " or "1." and a space typed on the empty line at the end of the note: a list starts there (the numbers from `start`), and what was typed so far is cleared with the line. */
  const startList = (style: ListStyle, start = 1) => insert(listBlock([""], style, start), blocks.length, true);

  /**
   * "- ", "* ", "1." or "1)" and a space typed at the start of a paragraph: the paragraph becomes a list (of numbers starting at that number), whose first item keeps what was
   * written after the mark (`rest`), with the caret at its start. The marks of the paragraph are not kept (the items of a list are plain text).
   */
  const toList = (i: number, style: ListStyle, start: number, rest: string) => {
    if (blocks[i]?.k !== "p") return;
    save(replaceBlock(blocks, i, listBlock([rest.slice(0, CHECK_ITEM_MAX)], style, start)));
    focusAt(i, false, 0);
  };

  return { active, setActive, setCell, current, canFormat, style, request, focusAt, choose, insertTable, selectionAsTable, format, changeCase, toggle, onSelect, removeAt, split, joinPrevious, exitList, toList, startList, range, onRange, frame, toggleFrame, codeToFrame, chooseList, selectAll, overwrite, enterOver, selectedText };
}

/** The text of a note, block by block, each one editable in place, and an empty line at the end to keep writing. There is no frame and no button on a block. */
export function BlockEditor({ note, editing }: { note: Note; editing: ReturnType<typeof useNoteBlocks> }) {
  const updateNote = useNotes((s) => s.updateNote);
  const { blocks, draft } = note;
  const { request, setActive, setCell, removeAt, split, joinPrevious, exitList, toList, startList, focusAt, toggle, onSelect, onRange, codeToFrame } = editing;
  /** The latest of everything the hook gives, for the listeners below that are added once. */
  const latest = useRef(editing);
  useEffect(() => {
    latest.current = editing;
  });
  const root = useRef<HTMLDivElement>(null);

  // where the selection is inside the text of a block (the toolbar and the keys Ctrl+B, Ctrl+I, Ctrl+U act on it)
  useEffect(() => {
    const track = () => {
      const whole = root.current && readBlockRange(root.current);
      onRange(whole && isCross(whole) ? whole : null);
      const anchor = window.getSelection()?.anchorNode;
      const el = (anchor && (anchor.nodeType === 1 ? (anchor as Element) : anchor.parentElement))?.closest<HTMLElement>("[data-rich]");
      if (!el || !root.current?.contains(el)) return;
      const at = getOffsets(el);
      const i = Number(el.closest("[data-block]")?.getAttribute("data-block"));
      if (at && Number.isInteger(i)) onSelect(i, at.s, at.e, el.dataset.cell);
    };
    document.addEventListener("selectionchange", track);
    return () => document.removeEventListener("selectionchange", track);
  }, [onSelect, onRange]);

  // A selection over several blocks. Each block is a box of its own, and the browser keeps a selection (a drag, Shift+click) inside the box it began in, so it is carried on
  // into the other blocks here; what is done with it afterwards (delete, type over, paste, cut, copy, format) is in the hook above, which reads it from the page.
  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const richOfNode = (n: Node | null) => (n && (n.nodeType === 1 ? (n as Element) : n.parentElement))?.closest("[data-block] > [data-rich]") ?? null;
    let drag: { anchor: { node: Node; offset: number } | null } | null = null;
    let last: { x: number; y: number } | null = null;
    let frame = 0;
    const anchorNow = () => {
      const sel = window.getSelection();
      return sel?.anchorNode ? { node: sel.anchorNode, offset: sel.anchorOffset } : null;
    };
    const carry = () => {
      frame = 0;
      if (!drag?.anchor || !last) return;
      const at = caretAtPoint(last.x, last.y);
      // inside the block it began in the browser does it; the next frame draws what is here after the browser has drawn its own
      if (!at || richOfNode(at.node) === richOfNode(drag.anchor.node)) return;
      window.getSelection()?.setBaseAndExtent(drag.anchor.node, drag.anchor.offset, at.node, at.offset);
    };
    const onDown = (e: MouseEvent) => {
      drag = null;
      // a double or triple click is the browser's own (a word, a paragraph)
      if (e.button !== 0 || e.detail > 1 || !richOfNode(e.target as Node)) return;
      drag = { anchor: e.shiftKey ? anchorNow() : null };
    };
    const onMove = (e: MouseEvent) => {
      if (!drag || !(e.buttons & 1)) return;
      if (!drag.anchor) drag.anchor = anchorNow();
      last = { x: e.clientX, y: e.clientY };
      if (!frame) frame = requestAnimationFrame(carry);
    };
    const onUp = (e: MouseEvent) => {
      if (!drag) return;
      last = { x: e.clientX, y: e.clientY };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        carry();
        drag = null;
      });
    };
    const text = (e: Event) => ((e as ClipboardEvent).clipboardData?.getData("text/plain") ?? "").replace(/\r\n?/g, "\n");
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.isComposing) return;
      const target = e.target as Element | null;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "a" && target?.closest("[data-rich]")) {
        if (latest.current.selectAll()) stop(e);
        return;
      }
      if (!crossRange() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Backspace" || e.key === "Delete") {
        if (latest.current.overwrite(null)) stop(e);
      } else if (e.key === "Enter") {
        if (e.shiftKey ? latest.current.overwrite("\n") : latest.current.enterOver()) stop(e);
      } else if (e.key.length === 1) {
        if (latest.current.overwrite(e.key)) stop(e);
      }
    };
    // a keyboard that does not send keys (a phone) sends what it did as an input event
    const onBeforeInput = (e: Event) => {
      const { inputType, data } = e as InputEvent;
      if (!crossRange()) return;
      if (inputType.startsWith("delete")) {
        if (latest.current.overwrite(null)) stop(e);
      } else if (inputType === "insertText" && data) {
        if (latest.current.overwrite(data)) stop(e);
      } else if (inputType === "insertParagraph") {
        if (latest.current.enterOver()) stop(e);
      } else if (inputType === "insertLineBreak") {
        if (latest.current.overwrite("\n")) stop(e);
      }
    };
    const onPaste = (e: Event) => {
      if (crossRange() && latest.current.overwrite(text(e))) stop(e);
    };
    const onCopy = (e: Event) => {
      const copied = latest.current.selectedText();
      if (copied === null) return;
      (e as ClipboardEvent).clipboardData?.setData("text/plain", copied);
      e.preventDefault();
    };
    const onCut = (e: Event) => {
      const copied = latest.current.selectedText();
      if (copied === null) return;
      (e as ClipboardEvent).clipboardData?.setData("text/plain", copied);
      stop(e);
      latest.current.overwrite(null);
    };
    box.addEventListener("mousedown", onDown);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    box.addEventListener("keydown", onKeyDown, true);
    box.addEventListener("beforeinput", onBeforeInput, true);
    box.addEventListener("paste", onPaste, true);
    box.addEventListener("copy", onCopy, true);
    box.addEventListener("cut", onCut, true);
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener("mousedown", onDown);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      box.removeEventListener("keydown", onKeyDown, true);
      box.removeEventListener("beforeinput", onBeforeInput, true);
      box.removeEventListener("paste", onPaste, true);
      box.removeEventListener("copy", onCopy, true);
      box.removeEventListener("cut", onCut, true);
    };
  }, []);

  useEffect(() => {
    if (!request) return;
    const box = root.current;
    if (!box) return;
    if (request.rangeTo) {
      // a selection over blocks: the text box where it ends keeps the focus, so the keys go on working
      richOf(box, request.rangeTo.i)?.focus();
      selectBlockRange(box, { i: request.i, off: request.pos ?? 0 }, request.rangeTo);
      return;
    }
    let field: HTMLElement | undefined | null;
    if (request.i === DRAFT) field = box.querySelector<HTMLElement>("#nx-ed-draft");
    else {
      const fields = box.querySelectorAll<HTMLElement>(request.cell ? `[data-block="${request.i}"] [data-rich][data-cell="${request.cell}"]` : `[data-block="${request.i}"] textarea, [data-block="${request.i}"] [data-rich]`);
      field = request.end ? fields[fields.length - 1] : fields[0];
    }
    if (!field) return;
    field.focus();
    if (field instanceof HTMLTextAreaElement) {
      const at = request.pos ?? (request.end ? field.value.length : 0);
      field.setSelectionRange(at, request.to ?? at);
    } else {
      const at = request.pos ?? (request.end ? readDom(field).text.length : 0);
      setOffsets(field, at, request.to ?? at);
    }
  }, [request]);

  const commitDraft = () => {
    const block = blockFromText(draft);
    if (!block) {
      if (draft) updateNote(note.id, { draft: "" });
      return;
    }
    if (blocks.length >= BLOCKS_MAX) return;
    updateNote(note.id, { blocks: [...blocks, block], draft: "" });
  };

  const setBlocks = (next: NoteBlock[]) => updateNote(note.id, { blocks: next });

  /**
   * Up and Down: inside a box the browser moves the caret from line to line; on the first line (Up) or the last (Down) it goes to the box
   * before or after, as far across as it was. In a table it goes to the cell above or below, and out of the table from its first or last row.
   */
  const onArrow = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing && (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      // Shift+arrow over several blocks, or at the edge of one: the browser would stop there or drop the selection, so the end of it is moved here
      if (root.current && extendSelection(root.current, e.key)) e.preventDefault();
      return;
    }
    if ((e.key !== "ArrowUp" && e.key !== "ArrowDown") || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
    const field = e.target as HTMLElement;
    if (!(isArea(field) || field.hasAttribute("data-rich"))) return;
    const at = caretLine(field);
    const up = e.key === "ArrowUp";
    if (!at || (up ? !at.first : !at.last)) return;
    const stops = Array.from(root.current?.querySelectorAll<Field>("textarea, [data-rich]") ?? []);
    const tableOf = (f: Element) => f.closest("table");
    const table = tableOf(field);
    let target: Field | undefined;
    if (table) {
      const cell = field.closest("td");
      const row = cell?.parentElement as HTMLTableRowElement | null;
      const next = row && (up ? row.previousElementSibling : row.nextElementSibling);
      if (cell && next) target = (next as HTMLTableRowElement).cells[cell.cellIndex]?.querySelector<Field>("[data-rich]") ?? undefined;
    }
    if (!target) {
      const mine = stops.filter((f) => (table ? tableOf(f) === table : f === field));
      const beyond = stops[stops.indexOf(up ? mine[0] : mine[mine.length - 1]) + (up ? -1 : 1)];
      if (beyond && tableOf(beyond)) {
        // entering another table: the cell of its last (going up) or first (going down) row that is nearest across
        const cells = stops.filter((f) => tableOf(f) === tableOf(beyond));
        const rowTop = (up ? cells[cells.length - 1] : cells[0]).closest("tr");
        const inRow = cells.filter((f) => f.closest("tr") === rowTop);
        target = inRow.reduce((best, f) => (Math.abs(f.getBoundingClientRect().left - at.x) < Math.abs(best.getBoundingClientRect().left - at.x) ? f : best), inRow[0]);
      } else target = beyond;
    }
    if (!target) {
      const title = up ? document.getElementById("nx-ed-title") : null;
      if (!(title instanceof HTMLInputElement)) return;
      e.preventDefault();
      title.focus();
      title.setSelectionRange(title.value.length, title.value.length);
      return;
    }
    e.preventDefault();
    placeCaret(target, at.x, up ? "last" : "first");
  };

  /** Backspace at the start of an item of a list with bullets or numbers: the item becomes a paragraph where it stands (lib/note-blocks.ts `unmarkItem`), with the caret at its start. */
  const unmark = (i: number, item: number) => {
    const made = unmarkItem(blocks[i], item);
    if (!made || blocks.length - 1 + made.blocks.length > BLOCKS_MAX) return;
    setBlocks([...blocks.slice(0, i), ...made.blocks, ...blocks.slice(i + 1)]);
    focusAt(i + made.paragraph, false, 0);
  };

  /** Enter: cuts the paragraph at the caret; on an empty paragraph that stands in a frame it leaves the frame instead (as Enter on an empty item leaves a list). */
  const enter = (i: number, s: number, e: number) => {
    const block = blocks[i];
    if (isFormattable(block) && block.f && block.text === "") {
      setBlocks(replaceBlock(blocks, i, withFormat(block, "f", undefined)));
      return;
    }
    split(i, s, e);
  };

  /** Keys in a paragraph, heading or quote: Ctrl+B / I / U, Backspace on an empty one or at its start, Enter (splits it at the caret). */
  const onTextKey = (i: number, block: TextBlock) => (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing) return;
    const mod = e.ctrlKey || e.metaKey;
    const letter = e.key.toLowerCase();
    if (mod && !e.altKey && !e.shiftKey && (letter === "b" || letter === "i" || letter === "u")) {
      e.preventDefault();
      if (!(letter === "b" && block.k === "h")) toggle(letter);
      return;
    }
    if (mod || e.altKey) return;
    const at = getOffsets(e.currentTarget) ?? { s: 0, e: 0 };
    // "- ", "* ", "1." or "1)" and a space at the start of a paragraph makes a list (what comes after it stays as the first item); letters ("a.", "A.") do not, they are often just a label
    if (e.key === " " && !e.shiftKey && block.k === "p" && at.s === at.e) {
      const before = block.text.slice(0, at.s);
      const rest = block.text.slice(at.s).replace(/^\s+/, "");
      const number = /^(\d{1,4})([.)])$/.exec(before);
      if (before === "-" || before === "*" || number) {
        e.preventDefault();
        if (number) toList(i, number[2] === ")" ? "paren" : "decimal", Number(number[1]), rest);
        else toList(i, "disc", 1, rest);
        return;
      }
    }
    if (e.key === "Backspace" && block.text === "") {
      e.preventDefault();
      removeAt(i);
    } else if (e.key === "Backspace" && at.s === 0 && at.e === 0) {
      if (joinPrevious(i)) e.preventDefault();
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      enter(i, at.s, at.e);
    }
  };
  /** Backspace in an empty code block removes it. */
  const onCodeKey = (i: number) => (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Backspace" && e.currentTarget.value === "") {
      e.preventDefault();
      removeAt(i);
    }
  };

  return (
    <div ref={root} data-block-editor="" onKeyDown={onArrow} className="flex flex-1 flex-col text-[16px] leading-[1.65]">
      {blocks.map((block, i) => {
        // blocks of text next to each other in the same frame are one frame: the tint and the bar run through them, the corners are round at its first and last
        const f = frameOf(block);
        const inFrame = f !== undefined;
        return (
        <div
          key={i}
          data-block={i}
          data-frame={f}
          style={f ? ({ "--fr": FRAME_HEX[f] } as CSSProperties) : undefined}
          className={cn("py-0.5", block.k !== "table" && "max-w-[1100px]", inFrame && "border-l-[3px] border-(--fr) bg-[color-mix(in_srgb,var(--fr)_14%,transparent)] px-4", inFrame && frameOf(blocks[i - 1]) !== f && "rounded-t-lg pt-2.5", inFrame && frameOf(blocks[i + 1]) !== f && "rounded-b-lg pb-2.5")}
          onFocusCapture={() => {
            setActive(i);
            setCell(null);
          }}
        >
          {block.k === "check" ? (
            <CheckBlock block={block} onChange={(next) => setBlocks(replaceBlock(blocks, i, next))} onRemove={() => removeAt(i)} onExit={(items) => exitList(i, items)} onUnmark={(item) => unmark(i, item)} />
          ) : block.k === "table" ? (
            <TableBlock
              value={{ rows: block.rows, widths: block.widths, marks: block.marks }}
              onChange={({ rows, widths, marks }) => setBlocks(replaceBlock(blocks, i, { k: "table", rows, ...(widths ? { widths } : {}), ...(marks ? { marks } : {}) }))}
              onRemove={() => removeAt(i)}
              onCellFocus={(r, c) => setCell({ r, c })}
              onToggle={toggle}
            />
          ) : (
            block.k === "code" ? (
              <CodeFrame block={block} onToText={() => codeToFrame(i, block.text)} onChange={(next) => setBlocks(replaceBlock(blocks, i, next))} onKeyDown={onCodeKey(i)} onBlur={(e) => isEmptyBlock(block) && !e.relatedTarget && setBlocks(removeBlock(blocks, i))} />
            ) : (
              <RichText
                block={block}
                maxLength={BLOCK_TEXT_MAX}
                label={EDITOR_COPY.blockLabel[block.k]}
                onChange={(next, caret) => {
                  setBlocks(replaceBlock(blocks, i, next));
                  if (caret !== undefined) focusAt(i, false, caret);
                }}
                onEnter={(at) => enter(i, at.s, at.e)}
                onKeyDown={onTextKey(i, block)}
                onBlur={(e) => isEmptyBlock(block) && !e.relatedTarget && setBlocks(removeBlock(blocks, i))}
                style={formatStyle(block)}
                className={cn(block.k === "h" && "mt-1.5 text-[21px] leading-snug font-extrabold", block.k === "quote" && "border-l-[3px] border-accent py-1 pl-4 text-muted")}
              />
            )
          )}
        </div>
        );
      })}

      <div className="flex max-w-[1100px] flex-1 flex-col py-0.5" onFocusCapture={() => setActive(null)}>
        <label htmlFor="nx-ed-draft" className="sr-only">
          {EDITOR_COPY.draftLabel}
        </label>
        <AutoText
          id="nx-ed-draft"
          value={draft}
          maxLength={BLOCK_TEXT_MAX}
          onChange={(e) => {
            // "- ", "* ", "1. " or "1) " typed on the line at the end starts a list there
            const v = e.target.value;
            const number = /^(\d{1,4})([.)]) $/.exec(v);
            if (v === "- " || v === "* ") return startList("disc");
            if (number) return startList(number[2] === ")" ? "paren" : "decimal", Number(number[1]));
            updateNote(note.id, { draft: e.target.value });
          }}
          onBlur={commitDraft}
          onSelect={(e) => onSelect(DRAFT, e.currentTarget.selectionStart, e.currentTarget.selectionEnd)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            const letter = e.key.toLowerCase();
            if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (letter === "b" || letter === "i" || letter === "u")) {
              e.preventDefault();
              toggle(letter);
            } else if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commitDraft();
            } else if (e.key === "Backspace" && draft === "" && blocks.length > 0) {
              e.preventDefault();
              focusAt(blocks.length - 1, true);
            }
          }}
          className="min-h-40 flex-1"
        />
      </div>
    </div>
  );
}

/**
 * A frame of code (or any text that must stay as typed): its own background, the text in a fixed-width font, a small label for what it is ("json") and a button that copies the
 * text, which shows when the pointer or the focus is in the frame (always on a phone).
 */
function CodeFrame({ block, onToText, onChange, onKeyDown, onBlur }: { block: Extract<NoteBlock, { k: "code" }>; onToText: () => void; onChange: (next: NoteBlock) => void; onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void; onBlur: (e: FocusEvent<HTMLTextAreaElement>) => void }) {
  const notify = useUi((s) => s.notify);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(block.text);
      notify(EDITOR_COPY.copiedCode);
    } catch {
      notify(EDITOR_COPY.copyFailed);
    }
  };
  return (
    <div className="group relative rounded-xl bg-code-bg">
      <div className="flex items-center justify-between gap-2 px-3 pt-2">
        <input
          value={block.lang ?? ""}
          maxLength={30}
          spellCheck={false}
          aria-label={EDITOR_COPY.codeLang}
          placeholder={EDITOR_COPY.codeLangPlaceholder}
          onChange={(e) => {
            const { lang: _old, ...rest } = block;
            void _old;
            onChange(e.target.value ? { ...rest, lang: e.target.value } : rest);
          }}
          className="h-6 w-36 min-w-0 rounded-md border-0 bg-transparent px-1 font-mono text-xs text-muted placeholder:opacity-0 focus:placeholder:opacity-60 group-hover:placeholder:opacity-60 focus-visible:outline-2 focus-visible:outline-focus"
        />
        <span className="flex items-center gap-1">
          <button type="button" onClick={onToText} className="h-6 cursor-pointer rounded-md border-0 bg-transparent px-2 text-xs font-semibold text-muted opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-hover hover:text-ink focus-visible:opacity-100 compact:opacity-100">
            {EDITOR_COPY.codeToText}
          </button>
          <button type="button" onClick={copy} className="h-6 cursor-pointer rounded-md border-0 bg-transparent px-2 text-xs font-semibold text-muted opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-hover hover:text-ink focus-visible:opacity-100 compact:opacity-100">
            {EDITOR_COPY.copyCode}
          </button>
        </span>
      </div>
      <AutoText
        value={block.text}
        maxLength={BLOCK_TEXT_MAX}
        aria-label={EDITOR_COPY.blockLabel.code}
        onChange={(e) => onChange({ ...block, text: e.target.value })}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
        className="px-4 pt-1 pb-3.5 font-mono text-[14.5px] leading-[1.6]"
      />
    </div>
  );
}

type CheckProps = { block: Extract<NoteBlock, { k: "check" }>; onChange: (next: NoteBlock) => void; onRemove: () => void; onExit: (items: CheckItems) => void; onUnmark: (item: number) => void };

/**
 * A checklist: items are ticked with the box, written in place, added with Enter and removed with Backspace on an empty one (the last one takes the list with it).
 * With `list` it is a list with a bullet or a number (in the style of the list) in place of each box, and nothing to tick.
 */
function CheckBlock({ block, onChange, onRemove, onExit, onUnmark }: CheckProps) {
  const { items } = block;
  const list = useRef<HTMLUListElement>(null);
  const focusField = useFocusField(list);
  const set = (next: CheckItems) => onChange({ ...block, items: next });
  const style = block.list;
  const marked = style !== undefined;
  const first = block.start ?? 1;

  const onKey = (i: number, text: string) => (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      // Enter on an empty last item leaves the list; but a list that has only one empty item (just started with "1. ") goes on with the next number, as the person asked for one, and
      // Backspace is how the mark is taken off it
      const justStarted = block.list !== undefined && items.length === 1;
      if (text.trim() === "" && i === items.length - 1 && !justStarted) return items.length === 1 ? onRemove() : onExit(items.filter((_, j) => j !== i));
      if (items.length >= CHECK_ITEMS_MAX) return;
      set([...items.slice(0, i + 1), { t: "", done: false }, ...items.slice(i + 1)]);
      focusField(i + 1);
    } else if (e.key === "Backspace" && block.list && e.currentTarget.selectionStart === 0 && e.currentTarget.selectionEnd === 0) {
      // at the start of an item of a list with bullets or numbers (empty or not): the mark goes and the item is a paragraph where it is, not a jump to the line above
      e.preventDefault();
      onUnmark(i);
    } else if (e.key === "Backspace" && text === "") {
      e.preventDefault();
      if (items.length === 1) return onRemove();
      set(items.filter((_, j) => j !== i));
      focusField(Math.max(0, i - 1), true);
    }
  };

  return (
    <ul ref={list} className="m-0 flex list-none flex-col gap-0.5 p-0">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2.5">
          {style && isBulletStyle(style) ? (
            <span aria-hidden="true" data-bullet={style} className="mt-[7px] grid size-[18px] shrink-0 place-items-center">
              <span className={cn("bg-ink", style === "disc" && "size-[7px] rounded-full", style === "circle" && "size-[8px] rounded-full border-[1.5px] border-ink bg-transparent", style === "square" && "size-[7px]")} />
            </span>
          ) : style ? (
            <span aria-hidden="true" data-marker={markerOf(style, first + i)} className="min-w-7 shrink-0 py-1 text-right tabular-nums">
              {markerOf(style, first + i)}
            </span>
          ) : (
            <button
              type="button"
              role="checkbox"
              aria-checked={item.done}
              aria-label={item.t || EDITOR_COPY.itemLabel}
              data-checked={item.done}
              onClick={() => set(items.map((it, j) => (j === i ? { ...it, done: !it.done } : it)))}
              className="group mt-[7px] grid size-[18px] shrink-0 place-items-center rounded-[5px] border-2 border-soft bg-transparent p-0 data-[checked=true]:border-accent data-[checked=true]:bg-accent"
            >
              <Icon d={ICONS.check} size={11} strokeWidth={3.5} className="text-white opacity-0 group-data-[checked=true]:opacity-100" />
            </button>
          )}
          <AutoText
            value={item.t}
            maxLength={CHECK_ITEM_MAX}
            aria-label={marked ? EDITOR_COPY.bulletItemLabel : EDITOR_COPY.itemLabel}
            onChange={(e) => set(items.map((it, j) => (j === i ? { ...it, t: e.target.value } : it)))}
            onKeyDown={onKey(i, item.t)}
            className={cn("py-1", !marked && item.done && "line-through opacity-60")}
          />
        </li>
      ))}
    </ul>
  );
}
