"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { AutoText } from "@/components/notes/auto-text";
import { RichText } from "@/components/notes/rich-text";
import { Icon } from "@/components/icon";
import { TableBlock } from "@/components/notes/table-block";
import { EDITOR_COPY } from "@/config/notes";
import { ICONS } from "@/config/icons";
import { useFocusField } from "@/hooks/use-focus-field";
import { BLOCKS_MAX, BLOCK_TEXT_MAX, cellMarks, emptyTable, marksSetCell, CHECK_ITEM_MAX, CHECK_ITEMS_MAX, blockFromText, convertBlock, emptyBlock, formatOf, insertBlock, isEmptyBlock, isFormattable, removeBlock, replaceBlock, toggledKind, withFormat, type BlockKind } from "@/lib/note-blocks";
import { applyStyle, joinBlocks, marksOf, shownStyles, spliceText, splitMarks, styleOfRange, withMarks, type StyleKey, type TextBlock } from "@/lib/note-marks";
import { caretLine, isArea, placeCaret, type Field } from "@/lib/caret-lines";
import { getOffsets, rangeOffsets, readDom, setOffsets } from "@/lib/rich-dom";
import { parseTableText } from "@/lib/table-text";
import { convertCaseRange, type CaseMode } from "@/lib/text-case";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import type { BlockFormat, Note, NoteBlock } from "@/types/nexus";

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
type FocusRequest = { i: number; end: boolean; pos?: number; to?: number; cell?: string; n: number };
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
  const focusAt = (i: number, end = false, pos?: number, to?: number, cell?: string) => setRequest((r) => ({ i, end, pos, to, cell, n: (r?.n ?? 0) + 1 }));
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
  const canFormat = active === null || isFormattable(current) || cellText !== null;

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
    if (active !== null && current && current.k !== "table") {
      save(replaceBlock(blocks, active, toggledKind(current, kind)));
      focusAt(active, true);
      return;
    }
    const fromDraft = active === null && draft.trim() !== "";
    const block = convertBlock({ k: "p", text: fromDraft ? draft.replace(/\s+$/, "") : "" }, kind);
    insert(block, active === null ? blocks.length : Math.min(active + 1, blocks.length), fromDraft);
  };

  /** What the toolbar shows: for the selection (every character has it), or the whole block when nothing is selected. */
  const textNow: TextBlock | null = active !== null && isFormattable(current) ? current : cellText;
  const here = sel && sel.i === active && sel.cell === (current?.k === "table" ? cellKey : undefined) ? sel : null;
  const style = textNow ? styleOfRange(textNow, here ? here.s : 0, here ? here.e : 0) : NO_STYLE;

  /**
   * A format from the toolbar or a key: on the selected characters, or on the whole text when nothing is selected. Alignment is always
   * the whole block. On the "Viết tiếp" line it makes a block of what is typed there.
   */
  const format = (key: keyof BlockFormat | "h" | "z", value: BlockFormat[keyof BlockFormat] | number | undefined) => {
    const range = (block: TextBlock, i: number): [number, number] | null => (key === "a" || block.text.length === 0 ? null : rangeOf(i));
    const apply = (block: TextBlock, r: [number, number] | null): NoteBlock => {
      if (key === "h" || key === "z") return r ? applyStyle(block, r[0], r[1], key, value as never) : applyStyle(block, 0, block.text.length, key, value as never);
      if (key === "a" || block.text.length === 0) return withFormat(block, key, value as never);
      return applyStyle(block, r ? r[0] : 0, r ? r[1] : block.text.length, key as StyleKey, value as never);
    };
    if (active !== null && current?.k === "table") {
      // the text of a cell: bold, italic, underline, color, highlight on the selection or the whole cell (alignment is not for cells)
      if (!cell || !cellText || key === "a" || cellText.text.length === 0) return;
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
    const right = withMarks<TextBlock>({ k: "p", text: cut.text.slice(s), ...(block.k === "p" ? formatOf(block) : {}) }, after);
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

  /**
   * "- " (or "* ") typed at the start of a paragraph: the paragraph becomes a list with bullets, whose first item keeps what was written after the dash (`rest`), with the
   * caret at its start. The marks of the paragraph are not kept (the items of a list are plain text).
   */
  /** "- " typed on the empty line at the end of the note: a list with bullets starts there, and the dash typed so far is cleared with the line. */
  const startBullet = () => insert(emptyBlock("bullet"), blocks.length, true);

  const toBullet = (i: number, rest: string) => {
    if (!isFormattable(blocks[i]) || blocks[i].k !== "p") return;
    save(replaceBlock(blocks, i, { k: "check", bullet: true, items: [{ t: rest.slice(0, CHECK_ITEM_MAX), done: false }] }));
    focusAt(i, false, 0);
  };

  return { active, setActive, setCell, current, canFormat, style, request, focusAt, choose, insertTable, selectionAsTable, format, changeCase, toggle, onSelect, removeAt, split, joinPrevious, exitList, toBullet, startBullet };
}

/** The text of a note, block by block, each one editable in place, and an empty line at the end to keep writing. There is no frame and no button on a block. */
export function BlockEditor({ note, editing }: { note: Note; editing: ReturnType<typeof useNoteBlocks> }) {
  const updateNote = useNotes((s) => s.updateNote);
  const { blocks, draft } = note;
  const { request, setActive, setCell, removeAt, split, joinPrevious, exitList, toBullet, startBullet, focusAt, toggle, onSelect } = editing;
  const root = useRef<HTMLDivElement>(null);

  // where the selection is inside the text of a block (the toolbar and the keys Ctrl+B, Ctrl+I, Ctrl+U act on it)
  useEffect(() => {
    const track = () => {
      const anchor = window.getSelection()?.anchorNode;
      const el = (anchor && (anchor.nodeType === 1 ? (anchor as Element) : anchor.parentElement))?.closest<HTMLElement>("[data-rich]");
      if (!el || !root.current?.contains(el)) return;
      const at = getOffsets(el);
      const i = Number(el.closest("[data-block]")?.getAttribute("data-block"));
      if (at && Number.isInteger(i)) onSelect(i, at.s, at.e, el.dataset.cell);
    };
    document.addEventListener("selectionchange", track);
    return () => document.removeEventListener("selectionchange", track);
  }, [onSelect]);

  useEffect(() => {
    if (!request) return;
    const box = root.current;
    if (!box) return;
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
    // "- " or "* " at the start of a paragraph makes a list with bullets (what comes after the dash stays as the first item)
    if (e.key === " " && !e.shiftKey && block.k === "p" && at.s === 1 && at.e === 1 && (block.text[0] === "-" || block.text[0] === "*")) {
      e.preventDefault();
      toBullet(i, block.text.slice(1).replace(/^\s+/, ""));
      return;
    }
    if (e.key === "Backspace" && block.text === "") {
      e.preventDefault();
      removeAt(i);
    } else if (e.key === "Backspace" && at.s === 0 && at.e === 0) {
      if (joinPrevious(i)) e.preventDefault();
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      split(i, at.s, at.e);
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
    <div ref={root} onKeyDown={onArrow} className="flex flex-1 flex-col text-[16px] leading-[1.65]">
      {blocks.map((block, i) => (
        <div
          key={i}
          data-block={i}
          className={cn("py-0.5", block.k !== "table" && "max-w-[1100px]")}
          onFocusCapture={() => {
            setActive(i);
            setCell(null);
          }}
        >
          {block.k === "check" ? (
            <CheckBlock block={block} onChange={(next) => setBlocks(replaceBlock(blocks, i, next))} onRemove={() => removeAt(i)} onExit={(items) => exitList(i, items)} />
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
              <AutoText
                value={block.text}
                maxLength={BLOCK_TEXT_MAX}
                aria-label={EDITOR_COPY.blockLabel[block.k]}
                onChange={(e) => setBlocks(replaceBlock(blocks, i, { ...block, text: e.target.value }))}
                onKeyDown={onCodeKey(i)}
                onBlur={(e) => isEmptyBlock(block) && !e.relatedTarget && setBlocks(removeBlock(blocks, i))}
                className="rounded-xl bg-code-bg px-4 py-3.5 font-mono text-[13.5px] leading-[1.55]"
              />
            ) : (
              <RichText
                block={block}
                maxLength={BLOCK_TEXT_MAX}
                label={EDITOR_COPY.blockLabel[block.k]}
                onChange={(next, caret) => {
                  setBlocks(replaceBlock(blocks, i, next));
                  if (caret !== undefined) focusAt(i, false, caret);
                }}
                onEnter={(at) => split(i, at.s, at.e)}
                onKeyDown={onTextKey(i, block)}
                onBlur={(e) => isEmptyBlock(block) && !e.relatedTarget && setBlocks(removeBlock(blocks, i))}
                style={formatStyle(block)}
                className={cn(block.k === "h" && "mt-1.5 text-[21px] leading-snug font-extrabold", block.k === "quote" && "border-l-[3px] border-accent py-1 pl-4 text-muted")}
              />
            )
          )}
        </div>
      ))}

      <div className="flex max-w-[1100px] flex-1 flex-col py-0.5" onFocusCapture={() => setActive(null)}>
        <label htmlFor="nx-ed-draft" className="sr-only">
          {EDITOR_COPY.draftLabel}
        </label>
        <AutoText
          id="nx-ed-draft"
          value={draft}
          maxLength={BLOCK_TEXT_MAX}
          onChange={(e) => {
            // "- " or "* " typed on the empty line at the end starts a list with bullets
            if (e.target.value === "- " || e.target.value === "* ") return startBullet();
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

type CheckProps = { block: Extract<NoteBlock, { k: "check" }>; onChange: (next: NoteBlock) => void; onRemove: () => void; onExit: (items: CheckItems) => void };

/**
 * A checklist: items are ticked with the box, written in place, added with Enter and removed with Backspace on an empty one (the last one takes the list with it).
 * With `bullet` it is a list with a round bullet in place of each box, and nothing to tick.
 */
function CheckBlock({ block, onChange, onRemove, onExit }: CheckProps) {
  const { items } = block;
  const list = useRef<HTMLUListElement>(null);
  const focusField = useFocusField(list);
  const set = (next: CheckItems) => onChange({ ...block, items: next });
  const bullet = block.bullet === true;

  const onKey = (i: number, text: string) => (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (text.trim() === "" && i === items.length - 1) return items.length === 1 ? onRemove() : onExit(items.filter((_, j) => j !== i));
      if (items.length >= CHECK_ITEMS_MAX) return;
      set([...items.slice(0, i + 1), { t: "", done: false }, ...items.slice(i + 1)]);
      focusField(i + 1);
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
          {bullet ? (
            <span aria-hidden="true" data-bullet className="mt-[7px] grid size-[18px] shrink-0 place-items-center">
              <span className="size-[7px] rounded-full bg-ink" />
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
            aria-label={bullet ? EDITOR_COPY.bulletItemLabel : EDITOR_COPY.itemLabel}
            onChange={(e) => set(items.map((it, j) => (j === i ? { ...it, t: e.target.value } : it)))}
            onKeyDown={onKey(i, item.t)}
            className={cn("py-1", !bullet && item.done && "line-through opacity-60")}
          />
        </li>
      ))}
    </ul>
  );
}
