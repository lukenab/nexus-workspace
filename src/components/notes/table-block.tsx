"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "@/components/icon";
import { RichText } from "@/components/notes/rich-text";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ICONS } from "@/config/icons";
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
import { parseTableText, fillGrid } from "@/lib/table-text";
import { cn } from "@/lib/utils";

/** Seen while the pointer is over the table or a cell of it has the caret (a phone has no pointer: only the second). */
const SHOWN = "opacity-0 transition-opacity group-hover/tbl:opacity-100 group-focus-within/tbl:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100";
/** The strips along the bottom and the right edge that add a row or a column. */
const ADD = cn("flex cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted hover:bg-track hover:text-ink disabled:invisible", SHOWN);
/** The handle of a row (left edge) or a column (top edge): a small bar that opens the menu of that row or column. */
const GRIP = cn("absolute z-[2] cursor-pointer rounded-full border-0 bg-muted/50 p-0 outline-none hover:bg-accent focus-visible:bg-accent data-popup-open:bg-accent", SHOWN);
const ITEM = "flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-[10px] border-0 bg-transparent px-3 text-left text-sm font-semibold text-ink hover:bg-track disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent";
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

/** The bar of a row (left edge) or a column (top edge) and its menu: put one before or after it, or delete it. `other` is the column of a row's bar and the row of a column's, where the caret goes next. */
function Grip({ row, index, other, canAdd, canDelete, onInsert, onDelete }: { row?: boolean; index: number; other: number; canAdd: boolean; canDelete: boolean; onInsert: (at: number, other: number) => void; onDelete: (index: number, other: number) => void }) {
  const [open, setOpen] = useState(false);
  const label = row ? TOOLBAR_COPY.rowOptions(index + 1) : TOOLBAR_COPY.colOptions(index + 1);
  const pick = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={label}
        data-grip={`${row ? "row" : "col"}${index}`}
        onMouseDown={(e) => e.preventDefault()}
        className={cn(GRIP, row ? "top-1/2 left-[1px] h-9 w-[7px] -translate-y-1/2 [@media(hover:none)]:w-[10px]" : "top-[1px] left-1/2 h-[7px] w-9 -translate-x-1/2 [@media(hover:none)]:h-[10px]")}
      />
      <PopoverContent aria-label={label} finalFocus={false} className="w-[216px] gap-0.5 p-1.5">
        <button type="button" disabled={!canAdd} onClick={pick(() => onInsert(index - 1, other))} className={ITEM}>
          <Icon d={NOTE_ICONS.plus} size={15} strokeWidth={2.2} />
          {row ? TOOLBAR_COPY.rowAbove : TOOLBAR_COPY.colLeft}
        </button>
        <button type="button" disabled={!canAdd} onClick={pick(() => onInsert(index, other))} className={ITEM}>
          <Icon d={NOTE_ICONS.plus} size={15} strokeWidth={2.2} />
          {row ? TOOLBAR_COPY.rowBelow : TOOLBAR_COPY.colRight}
        </button>
        <button type="button" disabled={!canDelete} onClick={pick(() => onDelete(index, other))} className={cn(ITEM, "text-danger")}>
          <Icon d={ICONS.trash} size={15} strokeWidth={2} />
          {row ? TOOLBAR_COPY.rowDelete : TOOLBAR_COPY.colDelete}
        </button>
      </PopoverContent>
    </Popover>
  );
}

/**
 * A table: every cell is a text with no frame (the lines are the table's) that can be bold, italic, underlined, colored and
 * highlighted in part, the first row is the header. While the pointer is over the table (or a cell has the caret) a small bar shows
 * on the left of each row and on top of each column: it opens a menu to put a row or column before or after it, or to delete it
 * (Ctrl+Z brings it back), and a strip along the bottom and the right edge adds one at the end. Tab in the last cell and Enter in the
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
  const deleteRow = (r: number, c: number) => {
    if (rows.length <= 1) return;
    onChange({ rows: tableRemoveRow(rows, r), widths, marks: marksRemoveRow(marks, r) });
    focusField(Math.min(r, rows.length - 2) * cols + c);
  };
  const deleteCol = (c: number, r: number) => {
    if (cols <= 1) return;
    onChange({ rows: tableRemoveCol(rows, c), widths: widthsRemoveCol(widths, c), marks: marksRemoveCol(marks, c) });
    focusField(r * (cols - 1) + Math.min(c, cols - 2));
  };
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
    <div ref={box} className="group/tbl flex items-stretch">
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
                    <td key={c} className={cn("relative border border-card-line align-top", shown ? "min-w-0" : "min-w-[96px]", r === 0 && "bg-track font-bold")} onFocusCapture={() => onCellFocus(r, c)}>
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
                      {c === 0 && <Grip row index={r} other={c} canAdd={rows.length < TABLE_ROWS_MAX} canDelete={rows.length > 1} onInsert={insertRow} onDelete={deleteRow} />}
                      {r === 0 && <Grip index={c} other={r} canAdd={cols < TABLE_COLS_MAX} canDelete={cols > 1} onInsert={insertCol} onDelete={deleteCol} />}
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
