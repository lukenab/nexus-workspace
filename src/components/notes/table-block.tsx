"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "@/components/icon";
import { RichText } from "@/components/notes/rich-text";
import { NOTE_ICONS, TOOLBAR_COPY } from "@/config/notes";
import { useFocusField } from "@/hooks/use-focus-field";
import {
  COL_MAX,
  COL_MIN,
  TABLE_CELL_MAX,
  TABLE_COLS_MAX,
  TABLE_ROWS_MAX,
  cellMarks,
  clampWidth,
  COL_NEW,
  marksAddCol,
  marksFit,
  marksAddRow,
  marksRemoveCol,
  marksRemoveRow,
  marksSetCell,
  tableAddCol,
  tableAddRow,
  tableRemoveCol,
  tableRemoveRow,
  tableSetCell,
  widthsAddCol,
  widthsRemoveCol,
  widthsSet,
  type CellMarks,
} from "@/lib/note-blocks";
import { clampRange, clearCells, colsIn, inRange, rangeBetween, removeCols, removeRows, rowsIn, wholeCol, wholeRow, type CellRange } from "@/lib/table-select";
import { parseTableText, fillGrid } from "@/lib/table-text";
import { cn } from "@/lib/utils";

/** Seen while the pointer is over the table or a cell of it has the caret (a phone has no pointer: only the second). */
const SHOWN = "opacity-0 transition-opacity group-hover/tbl:opacity-100 group-focus-within/tbl:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100";
/** The strips along the bottom and the right edge that add a row or a column. */
const ADD = cn("flex cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted hover:bg-track hover:text-ink disabled:invisible", SHOWN);
/** The handle of a row (left edge) or a column (top edge): a small bar that opens the menu of that row or column. */
const GRIP = cn("absolute z-[2] cursor-pointer rounded-full border-0 bg-muted/50 p-0 outline-none hover:bg-accent focus-visible:bg-accent data-[on=true]:bg-accent data-[on=true]:opacity-100", SHOWN);
/** A button of the bar above chosen cells (it never takes the focus, so the text highlighted in a cell stays highlighted). */
const BAR_BTN = "min-h-8 cursor-pointer rounded-lg border-0 bg-transparent px-2.5 text-[13px] font-semibold whitespace-nowrap text-ink outline-none hover:bg-track focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent";
/** Pressing the arrow keys on a column's edge changes its width by this much. */
const KEY_STEP = 16;

/** What a table is: the text of the cells, the widths of the columns once one was dragged, and the formatting of the text in the cells. */
export type TableValue = { rows: string[][]; widths?: number[]; marks?: CellMarks };

type Props = {
  value: TableValue;
  onChange: (next: TableValue) => void;
  onRemove: () => void;
  /** The cell the caret is in now (the toolbar formats the text in it). */
  onCellFocus: (r: number, c: number) => void;
  /** Ctrl+B, Ctrl+I, Ctrl+U in a cell. */
  onToggle: (key: "b" | "i" | "u") => void;
};

/** The bar of a row (left edge) or a column (top edge): a click chooses the whole row or column, and the bar above the choice says what to do with it. */
function Grip({ row, index, on, onPick }: { row?: boolean; index: number; on: boolean; onPick: () => void }) {
  const label = row ? TOOLBAR_COPY.selectRow(index + 1) : TOOLBAR_COPY.selectCol(index + 1);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      data-on={on}
      data-grip={`${row ? "row" : "col"}${index}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPick}
      className={cn(GRIP, row ? "top-1/2 left-[1px] h-9 w-[7px] -translate-y-1/2 [@media(hover:none)]:w-[10px]" : "top-[1px] left-1/2 h-[7px] w-9 -translate-x-1/2 [@media(hover:none)]:h-[10px]")}
    />
  );
}

/**
 * A table: every cell is a text with no frame (the lines are the table's) that can be bold, italic, underlined, colored and
 * highlighted in part, the first row is the header. Cells are chosen the way Word does: drag across them, Shift+click, click the small bar on
 * the left of a row or on top of a column (it shows while the pointer is over the table or a cell has the caret), or highlight text in a cell.
 * A bar then shows above the choice: put a row or column in before or after it, take out the chosen rows, the chosen columns or the whole table
 * (Ctrl+Z brings it back); Delete clears the chosen cells and Esc lets go of them. A strip along the bottom and the right edge adds a row or column at the end. Tab in the last cell and Enter in the
 * last row add a row; Enter elsewhere goes to the cell below (Shift+Enter breaks the line inside the cell). Backspace in an empty
 * cell removes its row when the whole row is empty, its column when the whole column is empty, and the table itself when every
 * cell is empty. The right edge of a column is a handle: drag it (or use the arrow keys when it has the
 * focus) to change that column's width, double-click to give the columns back the room they shared before. Until a column is dragged
 * the table has no widths and fills the note.
 */
export function TableBlock({ value, onChange, onRemove, onCellFocus, onToggle }: Props) {
  const { rows, widths, marks } = value;
  const cols = rows[0]?.length ?? 0;
  const box = useRef<HTMLDivElement>(null);
  const focusField = useFocusField(box);
  /** The widths while a handle is being dragged (they are saved when it is let go, not on every move). */
  const [drag, setDrag] = useState<number[] | null>(null);
  const shown = drag ?? (widths && widths.length === cols ? widths : undefined);

  /** The cells chosen by dragging, Shift+click or a bar; `text` is the cell that has text highlighted in it (the bar then works on that cell's row and column). */
  const [sel, setSel] = useState<CellRange | null>(null);
  const [text, setText] = useState<{ r: number; c: number } | null>(null);
  const [selecting, setSelecting] = useState(false);
  const lastCell = useRef<{ r: number; c: number } | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [barAt, setBarAt] = useState<{ left: number; top: number } | null>(null);
  const live = clampRange(sel, rows.length, cols);
  const range: CellRange | null = live ?? (text && text.r < rows.length && text.c < cols ? { r1: text.r, r2: text.r, c1: text.c, c2: text.c } : null);
  const rangeKey = range ? `${range.r1},${range.c1},${range.r2},${range.c2}` : "";
  const letGo = () => {
    setSel(null);
    setText(null);
  };

  // Text highlighted inside one cell of this table shows the bar for that cell.
  useEffect(() => {
    const read = () => {
      const s = document.getSelection();
      const cellOf = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>("td[data-rc]") ?? null;
      const td = s && !s.isCollapsed && s.rangeCount > 0 ? cellOf(s.anchorNode) : null;
      if (td && td === cellOf(s?.focusNode ?? null) && box.current?.contains(td)) {
        const [r, c] = td.dataset.rc!.split(",").map(Number);
        setText((prev) => (prev && prev.r === r && prev.c === c ? prev : { r, c }));
      } else setText(null);
    };
    document.addEventListener("selectionchange", read);
    return () => document.removeEventListener("selectionchange", read);
  }, []);

  // A click anywhere outside the table lets go of the chosen cells.
  useEffect(() => {
    if (!sel) return;
    const away = (e: globalThis.PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setSel(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [sel]);

  // The bar sits above the first chosen cell, kept inside the width of the table.
  useLayoutEffect(() => {
    const place = () => {
      const host = box.current;
      const bar = barRef.current;
      if (!host || !bar || !rangeKey) return setBarAt(null);
      const [r1, c1, r2, c2] = rangeKey.split(",").map(Number);
      const first = host.querySelector<HTMLElement>(`td[data-rc="${r1},${c1}"]`)?.getBoundingClientRect();
      const last = host.querySelector<HTMLElement>(`td[data-rc="${r2},${c2}"]`)?.getBoundingClientRect();
      if (!first || !last) return setBarAt(null);
      const at = host.getBoundingClientRect();
      setBarAt({ left: Math.max(0, Math.min(Math.min(first.left, last.left) - at.left, at.width - bar.offsetWidth)), top: Math.min(first.top, last.top) - at.top - bar.offsetHeight - 6 });
    };
    place();
    window.addEventListener("resize", place);
    const scroller = box.current?.querySelector(".nx-scroll");
    scroller?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      scroller?.removeEventListener("scroll", place);
    };
  }, [rangeKey, rows.length, cols, shown]);

  /** Chooses a whole row or column from its bar; the table takes the focus so Delete and Esc reach it. */
  const choose = (next: CellRange) => () => {
    setText(null);
    setSel(next);
    window.getSelection()?.removeAllRanges();
    box.current?.focus({ preventScroll: true });
  };
  /** Pressing in a cell: Shift+click chooses from the cell with the caret to this one; dragging into another cell chooses the block between them (a mouse or a pen; on a touch screen use the bars). */
  const startChoose = (r: number, c: number) => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("[data-col-handle],[data-grip]")) return;
    if (e.shiftKey && lastCell.current) {
      e.preventDefault();
      choose(rangeBetween(lastCell.current, { r, c }))();
      return;
    }
    if (e.pointerType === "touch") return;
    let started = false;
    const cellAt = (ev: globalThis.PointerEvent) => {
      const td = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("td[data-rc]");
      if (!td || !box.current?.contains(td)) return null;
      const [rr, cc] = td.dataset.rc!.split(",").map(Number);
      return { r: rr, c: cc };
    };
    const move = (ev: globalThis.PointerEvent) => {
      const cell = cellAt(ev);
      if (!cell) return;
      if (!started) {
        if (cell.r === r && cell.c === c) return;
        started = true;
        setSelecting(true);
        setText(null);
        window.getSelection()?.removeAllRanges();
        box.current?.focus({ preventScroll: true });
      }
      setSel(rangeBetween({ r, c }, cell));
    };
    const up = () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      if (started) setSelecting(false);
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
  };
  /** Delete clears the text of the chosen cells, Esc lets go of them (only when the table itself has the focus, not a cell). */
  const onBoxKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || !live) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setSel(null);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onChange(clearCells({ rows, widths, marks }, live));
    }
  };

  /** The row after `at` (a row's number from 0; -1 puts it first) and the caret in the same column of the new row. */
  const insertRow = (at: number, c: number) => {
    if (rows.length >= TABLE_ROWS_MAX) return;
    onChange({ rows: tableAddRow(rows, at), widths, marks: marksAddRow(marks, at) });
    focusField((at + 1) * cols + c);
  };
  const insertCol = (at: number, r: number) => {
    if (cols >= TABLE_COLS_MAX) return;
    onChange({ rows: tableAddCol(rows, at), widths: widthsAddCol(widths, at), marks: marksAddCol(marks, at) });
    focusField(r * (cols + 1) + at + 1);
  };
  /** What the bar does with the chosen rows and columns. Taking out every row (or every column) takes the table out, as in Word. */
  const barDeleteRows = () => {
    if (!range) return;
    const out = removeRows({ rows, widths, marks }, range);
    if (!out) return onRemove();
    letGo();
    onChange(out);
    focusField(Math.min(range.r1, out.rows.length - 1) * cols + range.c1);
  };
  const barDeleteCols = () => {
    if (!range) return;
    const out = removeCols({ rows, widths, marks }, range);
    if (!out) return onRemove();
    letGo();
    onChange(out);
    const left = out.rows[0]?.length ?? 1;
    focusField(range.r1 * left + Math.min(range.c1, left - 1));
  };
  const barInsert = (kind: "rowAbove" | "rowBelow" | "colLeft" | "colRight") => () => {
    if (!range) return;
    letGo();
    if (kind === "rowAbove") insertRow(range.r1 - 1, range.c1);
    else if (kind === "rowBelow") insertRow(range.r2, range.c1);
    else if (kind === "colLeft") insertCol(range.c1 - 1, range.r1);
    else insertCol(range.c2, range.r1);
  };
  const allRows = !!range && rowsIn(range) >= rows.length;
  const allCols = !!range && colsIn(range) >= cols;

  /** Enter: the cell below, and in the last row a new row (as in a spreadsheet). */
  const enter = (r: number, c: number) => {
    if (r + 1 < rows.length) focusField((r + 1) * cols + c);
    else insertRow(r, c);
  };

  const onKey = (r: number, c: number) => (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      enter(r, c);
      return;
    }
    const letter = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (letter === "b" || letter === "i" || letter === "u")) {
      e.preventDefault();
      onToggle(letter);
      return;
    }
    if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Tab goes to the next cell (Shift+Tab to the one before); Tab in the last cell adds a row, so a table can be filled without the mouse
      const at = r * cols + c;
      if (e.shiftKey) {
        if (at === 0) return;
        e.preventDefault();
        focusField(at - 1, true);
      } else if (at + 1 < rows.length * cols) {
        e.preventDefault();
        focusField(at + 1);
      } else if (rows.length < TABLE_ROWS_MAX) {
        e.preventDefault();
        onChange({ rows: tableAddRow(rows), widths, marks: marksAddRow(marks, rows.length - 1) });
        focusField(at + 1);
      }
      return;
    }
    if (e.key !== "Backspace" || rows[r][c] !== "") return;
    if (rows.every((row) => row.every((cell) => cell === ""))) {
      e.preventDefault();
      onRemove();
    } else if (rows.length > 1 && rows[r].every((cell) => cell === "")) {
      e.preventDefault();
      onChange({ rows: tableRemoveRow(rows, r), widths, marks: marksRemoveRow(marks, r) });
      focusField(Math.max(0, r - 1) * cols + c, true);
    } else if (cols > 1 && rows.every((row) => row[c] === "")) {
      e.preventDefault();
      onChange({ rows: tableRemoveCol(rows, c), widths: widthsRemoveCol(widths, c), marks: marksRemoveCol(marks, c) });
      focusField(r * (cols - 1) + Math.max(0, c - 1), true);
    }
  };

  /** Text copied from a spreadsheet or a web table, pasted in a cell, fills the cells from there on (more rows and columns are added); other text is pasted as it is. */
  const pasteGrid = (r: number, c: number) => (text: string) => {
    const grid = parseTableText(text);
    if (!grid || grid.separator === "lines") return false;
    const next = fillGrid(rows, r, c, grid.rows);
    const wider = (next[0]?.length ?? 0) - cols;
    let grid2 = marksFit(marks, next);
    grid.rows.forEach((line, gi) => line.forEach((_, gj) => (grid2 = marksSetCell(grid2, next, r + gi, c + gj, []))));
    onChange({ rows: next, widths: widths && wider > 0 ? [...widths, ...Array.from({ length: wider }, () => COL_NEW)] : widths, marks: grid2 });
    return true;
  };

  /** The widths every column has now, measured from the page when the table has none of its own yet. */
  const current = (): number[] => {
    if (shown) return shown;
    const first = box.current?.querySelectorAll<HTMLElement>("tbody tr:first-child td");
    return Array.from({ length: cols }, (_, c) => clampWidth(first?.[c]?.offsetWidth ?? 160));
  };

  const startDrag = (c: number) => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const start = current();
    const x0 = e.clientX;
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    let last = start;
    const move = (ev: globalThis.PointerEvent) => {
      last = widthsSet(start, c, start[c] + ev.clientX - x0);
      setDrag(last);
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      setDrag(null);
      if (last !== start) onChange({ rows, widths: last, marks });
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  };

  const onHandleKey = (c: number) => (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const now = current();
    onChange({ rows, widths: widthsSet(now, c, now[c] + (e.key === "ArrowRight" ? KEY_STEP : -KEY_STEP)), marks });
  };

  return (
    <div ref={box} tabIndex={-1} onKeyDown={onBoxKey} className={cn("group/tbl relative flex items-stretch outline-none", selecting && "select-none")}>
      {range && (
        <div
          ref={barRef}
          role="toolbar"
          aria-label={TOOLBAR_COPY.tableBar}
          title={TOOLBAR_COPY.tableHint}
          onMouseDown={(e) => e.preventDefault()}
          style={barAt ? { left: barAt.left, top: barAt.top } : { left: 0, top: 0, visibility: "hidden" }}
          className="absolute z-30 flex w-max max-w-full flex-wrap items-center gap-x-0.5 gap-y-0.5 rounded-xl border border-card-line bg-menu p-1 shadow-[0_2px_8px_rgba(0,0,0,.1)]"
        >
          <span className="px-1.5 text-xs font-bold text-muted">{TOOLBAR_COPY.barInsert}</span>
          <button type="button" aria-label={TOOLBAR_COPY.rowAbove} disabled={rows.length >= TABLE_ROWS_MAX} onClick={barInsert("rowAbove")} className={BAR_BTN}>
            {TOOLBAR_COPY.barRowAbove}
          </button>
          <button type="button" aria-label={TOOLBAR_COPY.rowBelow} disabled={rows.length >= TABLE_ROWS_MAX} onClick={barInsert("rowBelow")} className={BAR_BTN}>
            {TOOLBAR_COPY.barRowBelow}
          </button>
          <button type="button" aria-label={TOOLBAR_COPY.colLeft} disabled={cols >= TABLE_COLS_MAX} onClick={barInsert("colLeft")} className={BAR_BTN}>
            {TOOLBAR_COPY.barColLeft}
          </button>
          <button type="button" aria-label={TOOLBAR_COPY.colRight} disabled={cols >= TABLE_COLS_MAX} onClick={barInsert("colRight")} className={BAR_BTN}>
            {TOOLBAR_COPY.barColRight}
          </button>
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-card-line" />
          <span className="px-1.5 text-xs font-bold text-muted">{TOOLBAR_COPY.barDelete}</span>
          <button type="button" aria-label={`Xóa ${TOOLBAR_COPY.barRows(rowsIn(range), allRows).toLowerCase()}`} title={allRows ? TOOLBAR_COPY.deleteAllNote : undefined} disabled={rows.length <= 1} onClick={barDeleteRows} className={cn(BAR_BTN, "text-danger")}>
            {TOOLBAR_COPY.barRows(rowsIn(range), allRows)}
          </button>
          <button type="button" aria-label={`Xóa ${TOOLBAR_COPY.barCols(colsIn(range), allCols).toLowerCase()}`} title={allCols ? TOOLBAR_COPY.deleteAllNote : undefined} disabled={cols <= 1} onClick={barDeleteCols} className={cn(BAR_BTN, "text-danger")}>
            {TOOLBAR_COPY.barCols(colsIn(range), allCols)}
          </button>
          <button type="button" aria-label={TOOLBAR_COPY.deleteTable} onClick={onRemove} className={cn(BAR_BTN, "text-danger")}>
            {TOOLBAR_COPY.barTable}
          </button>
        </div>
      )}
      <div className={cn("flex min-w-0 flex-col", !shown && "flex-1")}>
        <div className="nx-scroll overflow-x-auto">
          <table className={cn("border-collapse text-sm", shown ? "table-fixed" : "w-full min-w-[320px]")} style={shown ? { width: shown.reduce((a, b) => a + b, 0) } : undefined}>
            {shown && (
              <colgroup>
                {shown.map((w, c) => (
                  <col key={c} style={{ width: w }} />
                ))}
              </colgroup>
            )}
            <thead className="sr-only">
              <tr>
                {Array.from({ length: cols }, (_, c) => (
                  <th key={c}>{`${TOOLBAR_COPY.table} ${c + 1}`}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td
                      key={c}
                      data-rc={`${r},${c}`}
                      data-selected={inRange(live, r, c) || undefined}
                      className={cn("relative border border-card-line align-top", shown ? "min-w-0" : "min-w-[96px]", r === 0 && "bg-track font-bold", inRange(live, r, c) && "bg-[color-mix(in_srgb,var(--accent)_22%,transparent)]")}
                      onPointerDown={startChoose(r, c)}
                      onFocusCapture={() => {
                        lastCell.current = { r, c };
                        setSel(null);
                        onCellFocus(r, c);
                      }}
                    >
                      <RichText
                        block={{ k: "p", text: cell, ...(cellMarks(marks, r, c).length > 0 ? { marks: cellMarks(marks, r, c) } : {}) }}
                        maxLength={TABLE_CELL_MAX}
                        label={TOOLBAR_COPY.cell(r + 1, c + 1)}
                        cell={`${r},${c}`}
                        onEnter={() => enter(r, c)}
                        onPasteText={pasteGrid(r, c)}
                        onChange={(next, caret) => {
                          onChange({ rows: tableSetCell(rows, r, c, next.text), widths, marks: marksSetCell(marks, rows, r, c, next.marks ?? []) });
                          if (caret !== undefined) focusField(r * cols + c, false, caret);
                        }}
                        onKeyDown={onKey(r, c)}
                        className="px-2.5 py-1.5 leading-snug"
                      />
                      {c === 0 && <Grip row index={r} on={!!live && live.r1 === r && live.r2 === r && live.c1 === 0 && live.c2 === cols - 1} onPick={choose(wholeRow(r, cols))} />}
                      {r === 0 && <Grip index={c} on={!!live && live.c1 === c && live.c2 === c && live.r1 === 0 && live.r2 === rows.length - 1} onPick={choose(wholeCol(c, rows.length))} />}
                      <span
                        {...(r === 0 ? { role: "separator", "aria-orientation": "vertical", "aria-label": TOOLBAR_COPY.resizeCol(c + 1), "aria-valuemin": COL_MIN, "aria-valuemax": COL_MAX, "aria-valuenow": shown?.[c], tabIndex: 0, title: TOOLBAR_COPY.resizeHint, onKeyDown: onHandleKey(c) } : { "aria-hidden": true })}
                        onPointerDown={startDrag(c)}
                        onDoubleClick={() => widths && onChange({ rows, marks })}
                        data-col-handle={c}
                        className={cn(
                          "absolute top-0 -right-[4px] bottom-0 z-[1] w-2 cursor-col-resize touch-none bg-accent opacity-0 outline-none hover:opacity-40 focus-visible:opacity-60 [@media(hover:none)]:-right-1.5 [@media(hover:none)]:w-3 [@media(hover:none)]:opacity-15",
                          drag && "opacity-50",
                        )}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" aria-label={TOOLBAR_COPY.addRow} title={TOOLBAR_COPY.addRow} disabled={rows.length >= TABLE_ROWS_MAX} onClick={() => insertRow(rows.length - 1, 0)} className={cn(ADD, "mt-0.5 h-4 w-full")}>
          <Icon d={NOTE_ICONS.plus} size={13} strokeWidth={2.2} />
        </button>
      </div>
      <button type="button" aria-label={TOOLBAR_COPY.addCol} title={TOOLBAR_COPY.addCol} disabled={cols >= TABLE_COLS_MAX} onClick={() => insertCol(cols - 1, 0)} className={cn(ADD, "mb-[18px] ml-0.5 w-4 self-stretch")}>
        <Icon d={NOTE_ICONS.plus} size={13} strokeWidth={2.2} />
      </button>
    </div>
  );
}
